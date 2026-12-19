-- Loyalty stamp cards for coffee shops (public/loyalty).
-- Project: oytgbzaukedyfifavvlq (same as /pos and /inventory). Safe to run more than once.
--
-- Shops are owned by a normal Supabase login (email + password).
-- Customers are NOT Supabase users: they register with name + mobile number + 4-digit PIN,
-- and every customer action goes through the security-definer functions below with a session token.
-- No table is readable from the app directly, except a shop owner's own loy_shops row.

create extension if not exists pgcrypto with schema extensions;

-- ---------- who has paid for a café account (profiles is shared with /pos and /inventory) ----------
-- The signup edge function (app "loyalty") creates the login and starts a SikatPay checkout with order id
-- loy-<user id>; sikatpay-webhook sets loy_paid. Until then the café dashboard refuses to work.
alter table public.profiles add column if not exists loy_paid boolean not null default false;
alter table public.profiles add column if not exists loy_paid_at timestamptz;
alter table public.profiles add column if not exists loy_checkout_id text;
alter table public.profiles add column if not exists loy_terms_version text;       -- e.g. 'loy-2026-12-20'
alter table public.profiles add column if not exists loy_terms_accepted_at timestamptz;

create or replace function public.loy_is_paid() returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce((select loy_paid from public.profiles where user_id = auth.uid()), false) $$;
revoke all on function public.loy_is_paid() from public, anon;
grant execute on function public.loy_is_paid() to authenticated;

-- ---------- tables ----------
create table if not exists public.loy_shops (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null unique references auth.users (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  name text not null check (char_length(name) between 2 and 40),
  tagline text check (char_length(tagline) <= 60),
  stamps_needed int not null default 10 check (stamps_needed between 4 and 20),
  reward text not null default 'Free drink of your choice' check (char_length(reward) between 2 and 40),
  theme text not null default 'espresso' check (theme in ('espresso','matcha','berry','ocean','latte','noir')),
  created_at timestamptz not null default now()
);

create table if not exists public.loy_customers (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  name text not null,
  pin_hash text not null,
  fails int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.loy_sessions (
  token_hash text primary key,
  customer_id uuid not null references public.loy_customers (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_used timestamptz not null default now()
);
create index if not exists loy_sessions_customer on public.loy_sessions (customer_id);

create table if not exists public.loy_cards (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.loy_shops (id) on delete cascade,
  customer_id uuid not null references public.loy_customers (id) on delete cascade,
  code text not null unique,
  stamps int not null default 0 check (stamps >= 0),
  lifetime int not null default 0,
  rewards int not null default 0,
  created_at timestamptz not null default now(),
  last_visit timestamptz,
  unique (shop_id, customer_id)
);

create table if not exists public.loy_events (
  id bigint generated always as identity primary key,
  card_id uuid not null references public.loy_cards (id) on delete cascade,
  shop_id uuid not null references public.loy_shops (id) on delete cascade,
  kind text not null check (kind in ('join','stamp','redeem','undo')),
  qty int not null default 0,
  undone boolean not null default false,
  at timestamptz not null default now()
);
create index if not exists loy_events_card on public.loy_events (card_id, at desc);
create index if not exists loy_events_shop on public.loy_events (shop_id, at desc);

alter table public.loy_shops enable row level security;
alter table public.loy_customers enable row level security;
alter table public.loy_sessions enable row level security;
alter table public.loy_cards enable row level security;
alter table public.loy_events enable row level security;

drop policy if exists "loy_shops: owner reads" on public.loy_shops;
create policy "loy_shops: owner reads" on public.loy_shops
  for select to authenticated using (owner = auth.uid());

-- ---------- helpers (not callable from the app) ----------
create or replace function public.loy__phone(p text) returns text
language plpgsql immutable as $$
declare d text := regexp_replace(coalesce(p, ''), '\D', '', 'g');
begin
  if d ~ '^09\d{9}$' then d := '63' || substr(d, 2); end if;   -- 09171234567 -> 639171234567
  if d ~ '^9\d{9}$' then d := '63' || d; end if;               -- 9171234567  -> 639171234567
  if d !~ '^\d{10,13}$' then raise exception 'LOY:bad_phone'; end if;
  return d;
end $$;

create or replace function public.loy__code() returns text
language plpgsql volatile set search_path = public, extensions as $$
declare a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; c text; b bytea;
begin
  loop
    b := gen_random_bytes(8); c := '';
    for i in 0..7 loop c := c || substr(a, (get_byte(b, i) % 32) + 1, 1); end loop;
    exit when not exists (select 1 from loy_cards where code = c);
  end loop;
  return c;
end $$;

create or replace function public.loy__new_session(p_customer uuid) returns text
language plpgsql volatile set search_path = public, extensions as $$
declare t text := encode(gen_random_bytes(32), 'hex');
begin
  insert into loy_sessions (token_hash, customer_id) values (encode(digest(t, 'sha256'), 'hex'), p_customer);
  return t;
end $$;

create or replace function public.loy__who(p_token text) returns uuid
language plpgsql volatile set search_path = public, extensions as $$
declare c uuid;
begin
  update loy_sessions set last_used = now()
   where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex')
  returning customer_id into c;
  if c is null then raise exception 'LOY:signed_out'; end if;
  return c;
end $$;

create or replace function public.loy__join(p_customer uuid, p_slug text) returns void
language plpgsql volatile set search_path = public as $$
declare s uuid; k uuid;
begin
  select id into s from loy_shops where slug = lower(p_slug);
  if s is null then raise exception 'LOY:no_shop'; end if;
  insert into loy_cards (shop_id, customer_id, code) values (s, p_customer, loy__code())
  on conflict (shop_id, customer_id) do nothing returning id into k;
  if k is not null then insert into loy_events (card_id, shop_id, kind) values (k, s, 'join'); end if;
end $$;

create or replace function public.loy__my_shop() returns public.loy_shops
language plpgsql stable set search_path = public as $$
declare s loy_shops;
begin
  if not loy_is_paid() then raise exception 'LOY:not_paid'; end if;
  select * into s from loy_shops where owner = auth.uid();
  if s.id is null then raise exception 'LOY:no_shop'; end if;
  return s;
end $$;

create or replace function public.loy__card_json(p_card uuid) returns json
language sql stable set search_path = public as $$
  select json_build_object(
    'code', c.code, 'stamps', c.stamps, 'lifetime', c.lifetime, 'rewards', c.rewards,
    'since', c.created_at, 'last_visit', c.last_visit,
    'name', u.name, 'phone_end', right(u.phone, 4), 'needed', s.stamps_needed, 'reward', s.reward,
    'last_stamp_undoable', exists (select 1 from loy_events e where e.card_id = c.id and e.kind in ('stamp','redeem')
        and not e.undone and e.at > now() - interval '15 minutes'
        and e.id = (select max(id) from loy_events where card_id = c.id and kind in ('stamp','redeem','undo'))))
  from loy_cards c join loy_customers u on u.id = c.customer_id join loy_shops s on s.id = c.shop_id
  where c.id = p_card
$$;

revoke all on function public.loy__phone(text), public.loy__code(), public.loy__new_session(uuid),
  public.loy__who(text), public.loy__join(uuid, text), public.loy__my_shop(), public.loy__card_json(uuid)
  from public, anon, authenticated;

-- ---------- public: shop page ----------
create or replace function public.loy_shop_public(p_slug text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('slug', slug, 'name', name, 'tagline', tagline, 'needed', stamps_needed,
                           'reward', reward, 'theme', theme)
  from loy_shops where slug = lower(p_slug)
$$;

-- ---------- customers ----------
create or replace function public.loy_register(p_phone text, p_name text, p_pin text, p_slug text) returns json
language plpgsql volatile security definer set search_path = public, extensions as $$
declare ph text := loy__phone(p_phone); nm text := btrim(coalesce(p_name, '')); c uuid;
begin
  if char_length(nm) not between 1 and 40 then raise exception 'LOY:bad_name'; end if;
  if coalesce(p_pin, '') !~ '^\d{4}$' then raise exception 'LOY:bad_pin'; end if;
  if exists (select 1 from loy_customers where phone = ph) then raise exception 'LOY:phone_taken'; end if;
  insert into loy_customers (phone, name, pin_hash) values (ph, nm, crypt(p_pin, gen_salt('bf'))) returning id into c;
  if coalesce(p_slug, '') <> '' then perform loy__join(c, p_slug); end if;
  return json_build_object('token', loy__new_session(c));
end $$;

-- 5 wrong PINs lock the number for 15 minutes. Wrong PIN and locked are returned as {"error": ...}
-- instead of raised, because raising would roll back the counter update.
create or replace function public.loy_login(p_phone text, p_pin text, p_slug text) returns json
language plpgsql volatile security definer set search_path = public, extensions as $$
declare ph text := loy__phone(p_phone); u loy_customers;
begin
  select * into u from loy_customers where phone = ph;
  if u.id is null then raise exception 'LOY:no_account'; end if;
  if u.locked_until > now() then return json_build_object('error', 'locked'); end if;
  if u.pin_hash <> crypt(coalesce(p_pin, ''), u.pin_hash) then
    update loy_customers set fails = case when fails >= 4 then 0 else fails + 1 end,
      locked_until = case when fails >= 4 then now() + interval '15 minutes' else locked_until end
     where id = u.id;
    return json_build_object('error', case when u.fails >= 4 then 'locked' else 'wrong_pin' end);
  end if;
  update loy_customers set fails = 0, locked_until = null where id = u.id;
  if coalesce(p_slug, '') <> '' then perform loy__join(u.id, p_slug); end if;
  return json_build_object('token', loy__new_session(u.id));
end $$;

create or replace function public.loy_logout(p_token text) returns void
language sql volatile security definer set search_path = public, extensions as $$
  delete from loy_sessions where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex')
$$;

create or replace function public.loy_join(p_token text, p_slug text) returns void
language plpgsql volatile security definer set search_path = public, extensions as $$
begin perform loy__join(loy__who(p_token), p_slug); end $$;

create or replace function public.loy_me(p_token text) returns json
language plpgsql volatile security definer set search_path = public, extensions as $$
declare c uuid := loy__who(p_token);
begin
  return (select json_build_object(
    'name', u.name, 'phone_end', right(u.phone, 4),
    'cards', coalesce((select json_agg(json_build_object(
        'code', k.code, 'stamps', k.stamps, 'lifetime', k.lifetime, 'rewards', k.rewards,
        'since', k.created_at, 'last_visit', k.last_visit,
        'shop', json_build_object('slug', s.slug, 'name', s.name, 'tagline', s.tagline,
                                  'needed', s.stamps_needed, 'reward', s.reward, 'theme', s.theme),
        'history', coalesce((select json_agg(json_build_object('kind', e.kind, 'qty', e.qty, 'at', e.at) order by e.at desc)
            from (select * from loy_events where card_id = k.id and not undone and kind <> 'undo'
                  order by at desc limit 12) e), '[]'::json))
      order by k.last_visit desc nulls last, k.created_at desc)
      from loy_cards k join loy_shops s on s.id = k.shop_id where k.customer_id = u.id), '[]'::json))
    from loy_customers u where u.id = c);
end $$;

-- ---------- shop owners (signed in) ----------
create or replace function public.loy_save_shop(p_name text, p_tagline text, p_needed int, p_reward text, p_theme text) returns json
language plpgsql volatile security definer set search_path = public, extensions as $$
declare base text; sl text; s loy_shops;
begin
  if auth.uid() is null then raise exception 'LOY:signed_out'; end if;
  if not loy_is_paid() then raise exception 'LOY:not_paid'; end if;
  select * into s from loy_shops where owner = auth.uid();
  if s.id is null then
    base := trim(both '-' from regexp_replace(lower(coalesce(p_name, '')), '[^a-z0-9]+', '-', 'g'));
    base := left(case when char_length(base) < 3 then 'cafe-' || base else base end, 32);
    sl := base;
    while exists (select 1 from loy_shops where slug = sl) loop
      sl := base || '-' || lower(substr(encode(gen_random_bytes(3), 'hex'), 1, 4));
    end loop;
    insert into loy_shops (owner, slug, name, tagline, stamps_needed, reward, theme)
    values (auth.uid(), sl, btrim(p_name), nullif(btrim(p_tagline), ''), p_needed, btrim(p_reward), p_theme)
    returning * into s;
  else
    update loy_shops set name = btrim(p_name), tagline = nullif(btrim(p_tagline), ''), stamps_needed = p_needed,
      reward = btrim(p_reward), theme = p_theme where id = s.id returning * into s;
  end if;
  return row_to_json(s);
end $$;

create or replace function public.loy_staff_card(p_code text) returns json
language plpgsql stable security definer set search_path = public as $$
declare s loy_shops := loy__my_shop(); k uuid;
begin
  select id into k from loy_cards where code = upper(btrim(p_code)) and shop_id = s.id;
  if k is null then raise exception 'LOY:no_card'; end if;
  return loy__card_json(k);
end $$;

create or replace function public.loy_staff_stamp(p_code text, p_qty int) returns json
language plpgsql volatile security definer set search_path = public as $$
declare s loy_shops := loy__my_shop(); k loy_cards;
begin
  if p_qty not between 1 and 10 then raise exception 'LOY:bad_qty'; end if;
  select * into k from loy_cards where code = upper(btrim(p_code)) and shop_id = s.id for update;
  if k.id is null then raise exception 'LOY:no_card'; end if;
  if k.stamps + p_qty > s.stamps_needed * 3 then raise exception 'LOY:too_many'; end if;
  update loy_cards set stamps = stamps + p_qty, lifetime = lifetime + p_qty, last_visit = now() where id = k.id;
  insert into loy_events (card_id, shop_id, kind, qty) values (k.id, s.id, 'stamp', p_qty);
  return loy__card_json(k.id);
end $$;

create or replace function public.loy_staff_redeem(p_code text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare s loy_shops := loy__my_shop(); k loy_cards;
begin
  select * into k from loy_cards where code = upper(btrim(p_code)) and shop_id = s.id for update;
  if k.id is null then raise exception 'LOY:no_card'; end if;
  if k.stamps < s.stamps_needed then raise exception 'LOY:not_enough'; end if;
  update loy_cards set stamps = stamps - s.stamps_needed, rewards = rewards + 1, last_visit = now() where id = k.id;
  insert into loy_events (card_id, shop_id, kind, qty) values (k.id, s.id, 'redeem', s.stamps_needed);
  return loy__card_json(k.id);
end $$;

-- Undo the card's latest stamp or reward, within 15 minutes.
create or replace function public.loy_staff_undo(p_code text) returns json
language plpgsql volatile security definer set search_path = public as $$
declare s loy_shops := loy__my_shop(); k loy_cards; e loy_events;
begin
  select * into k from loy_cards where code = upper(btrim(p_code)) and shop_id = s.id for update;
  if k.id is null then raise exception 'LOY:no_card'; end if;
  select * into e from loy_events where card_id = k.id and kind in ('stamp','redeem','undo') order by id desc limit 1;
  if e.id is null or e.kind = 'undo' or e.undone or e.at < now() - interval '15 minutes' then raise exception 'LOY:cant_undo'; end if;
  if e.kind = 'stamp' then
    update loy_cards set stamps = greatest(stamps - e.qty, 0), lifetime = greatest(lifetime - e.qty, 0) where id = k.id;
  else
    update loy_cards set stamps = stamps + e.qty, rewards = greatest(rewards - 1, 0) where id = k.id;
  end if;
  update loy_events set undone = true where id = e.id;
  insert into loy_events (card_id, shop_id, kind, qty) values (k.id, s.id, 'undo', e.qty);
  return loy__card_json(k.id);
end $$;

create or replace function public.loy_staff_overview() returns json
language plpgsql stable security definer set search_path = public as $$
declare s loy_shops := loy__my_shop(); d0 timestamptz := date_trunc('day', now() at time zone 'Asia/Manila') at time zone 'Asia/Manila';
begin
  return json_build_object(
    'members', (select count(*) from loy_cards where shop_id = s.id),
    'new_7d', (select count(*) from loy_cards where shop_id = s.id and created_at > now() - interval '7 days'),
    'stamps_today', (select coalesce(sum(qty), 0) from loy_events where shop_id = s.id and kind = 'stamp' and not undone and at >= d0),
    'stamps_30d', (select coalesce(sum(qty), 0) from loy_events where shop_id = s.id and kind = 'stamp' and not undone and at > now() - interval '30 days'),
    'rewards_total', (select coalesce(sum(rewards), 0) from loy_cards where shop_id = s.id),
    'ready', (select count(*) from loy_cards where shop_id = s.id and stamps >= s.stamps_needed),
    'activity', coalesce((select json_agg(x order by x.at desc) from (
        select e.kind, e.qty, e.at, u.name, k.code from loy_events e
        join loy_cards k on k.id = e.card_id join loy_customers u on u.id = k.customer_id
        where e.shop_id = s.id and not e.undone and e.kind <> 'undo' order by e.at desc limit 30) x), '[]'::json),
    'members_list', coalesce((select json_agg(x order by x.last_visit desc nulls last) from (
        select u.name, right(u.phone, 4) phone_end, k.code, k.stamps, k.lifetime, k.rewards, k.last_visit, k.created_at
        from loy_cards k join loy_customers u on u.id = k.customer_id
        where k.shop_id = s.id order by k.last_visit desc nulls last limit 300) x), '[]'::json));
end $$;

grant execute on function public.loy_shop_public(text), public.loy_register(text, text, text, text),
  public.loy_login(text, text, text), public.loy_logout(text), public.loy_join(text, text), public.loy_me(text)
  to anon, authenticated;
revoke all on function public.loy_save_shop(text, text, int, text, text), public.loy_staff_card(text),
  public.loy_staff_stamp(text, int), public.loy_staff_redeem(text), public.loy_staff_undo(text),
  public.loy_staff_overview() from public, anon;
grant execute on function public.loy_save_shop(text, text, int, text, text), public.loy_staff_card(text),
  public.loy_staff_stamp(text, int), public.loy_staff_redeem(text), public.loy_staff_undo(text),
  public.loy_staff_overview() to authenticated;
