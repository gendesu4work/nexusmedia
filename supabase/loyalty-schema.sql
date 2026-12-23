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

-- ---------- café page (23 Dec 2026): branding, menu, Wi-Fi, links, points mode, feedback, page counts ----------
-- page: {on, type, about, logo, banner, accent, features:{menu,feedback,review,wifi,games,social,contact},
--        review_url, wifi:{ssid,pw}, social:{facebook,instagram,tiktok,x,youtube}, contact:{phone,email,website,address,map,hours}}
-- menu: [{id, name, price, desc, cat, img, popular, hidden}]
-- A café whose page is not switched on (page.on) keeps the plain "scan and get a card" screen.
alter table public.loy_shops add column if not exists page jsonb not null default '{}'::jsonb;
alter table public.loy_shops add column if not exists menu jsonb not null default '[]'::jsonb;
alter table public.loy_shops add column if not exists mode text not null default 'stamps' check (mode in ('stamps','points','off'));
alter table public.loy_shops add column if not exists points_needed int not null default 100 check (points_needed between 10 and 100000);
alter table public.loy_shops add column if not exists points_per_100 int not null default 10 check (points_per_100 between 1 and 1000);
alter table public.loy_cards add column if not exists points int not null default 0 check (points >= 0);
alter table public.loy_events drop constraint if exists loy_events_kind_check;
alter table public.loy_events add constraint loy_events_kind_check
  check (kind in ('join','stamp','redeem','undo','points','redeem_points'));

create table if not exists public.loy_feedback (
  id bigint generated always as identity primary key,
  shop_id uuid not null references public.loy_shops (id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  message text check (char_length(message) <= 1000),
  contact text check (char_length(contact) <= 120),
  seen boolean not null default false,
  at timestamptz not null default now()
);
create index if not exists loy_feedback_shop on public.loy_feedback (shop_id, at desc);

-- Daily totals only: nothing about who opened the page.
create table if not exists public.loy_page_stats (
  shop_id uuid not null references public.loy_shops (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('open','menu','wifi','review','game')),
  n int not null default 0,
  primary key (shop_id, day, kind)
);
alter table public.loy_feedback enable row level security;
alter table public.loy_page_stats enable row level security;

-- Logo, banner and menu photos. Public to read; a paid café writes only in its own folder (<user id>/...).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('loy', 'loy', true, 512000, array['image/jpeg','image/webp','image/png'])
on conflict (id) do update set public = true, file_size_limit = 512000, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "loy photos: café adds" on storage.objects;
create policy "loy photos: café adds" on storage.objects for insert to authenticated
  with check (bucket_id = 'loy' and (storage.foldername(name))[1] = auth.uid()::text and public.loy_is_paid());
drop policy if exists "loy photos: café sees own" on storage.objects;
create policy "loy photos: café sees own" on storage.objects for select to authenticated
  using (bucket_id = 'loy' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "loy photos: café deletes own" on storage.objects;
create policy "loy photos: café deletes own" on storage.objects for delete to authenticated
  using (bucket_id = 'loy' and (storage.foldername(name))[1] = auth.uid()::text);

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
    'code', c.code, 'mode', s.mode, 'stamps', case when s.mode = 'points' then c.points else c.stamps end,
    'lifetime', c.lifetime, 'rewards', c.rewards, 'since', c.created_at, 'last_visit', c.last_visit,
    'name', u.name, 'phone_end', right(u.phone, 4),
    'needed', case when s.mode = 'points' then s.points_needed else s.stamps_needed end, 'reward', s.reward,
    'last_stamp_undoable', exists (select 1 from loy_events e where e.card_id = c.id and e.kind in ('stamp','redeem','points','redeem_points')
        and not e.undone and e.at > now() - interval '15 minutes'
        and e.id = (select max(id) from loy_events where card_id = c.id and kind in ('stamp','redeem','undo','points','redeem_points'))))
  from loy_cards c join loy_customers u on u.id = c.customer_id join loy_shops s on s.id = c.shop_id
  where c.id = p_card
$$;

revoke all on function public.loy__phone(text), public.loy__code(), public.loy__new_session(uuid),
  public.loy__who(text), public.loy__join(uuid, text), public.loy__my_shop(), public.loy__card_json(uuid)
  from public, anon, authenticated;

-- ---------- public: shop page ----------
create or replace function public.loy_shop_public(p_slug text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('slug', slug, 'name', name, 'tagline', tagline, 'mode', mode,
    'needed', case when mode = 'points' then points_needed else stamps_needed end, 'per100', points_per_100,
    'reward', reward, 'theme', theme,
    -- switched-off parts (above all the Wi-Fi password) and hidden dishes never leave the database
    'page', case when coalesce(page->>'on', '') <> 'true' then json_build_object('accent', page->'accent', 'logo', page->'logo')::jsonb else page
        - case when coalesce(page#>>'{features,wifi}', '') = 'true' then '' else 'wifi' end
        - case when coalesce(page#>>'{features,review}', '') = 'true' then '' else 'review_url' end
        - case when coalesce(page#>>'{features,social}', '') = 'true' then '' else 'social' end
        - case when coalesce(page#>>'{features,contact}', '') = 'true' then '' else 'contact' end end,
    'menu', case when page->>'on' = 'true' and page#>>'{features,menu}' = 'true' then
        coalesce((select jsonb_agg(m order by o) from jsonb_array_elements(menu) with ordinality t(m, o)
          where coalesce(m->>'hidden', '') <> 'true'), '[]'::jsonb) else '[]'::jsonb end)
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
        'code', k.code, 'stamps', case when s.mode = 'points' then k.points else k.stamps end, 'lifetime', k.lifetime, 'rewards', k.rewards,
        'since', k.created_at, 'last_visit', k.last_visit,
        'shop', json_build_object('slug', s.slug, 'name', s.name, 'tagline', s.tagline,
                                  'needed', case when s.mode = 'points' then s.points_needed else s.stamps_needed end,
                                  'mode', s.mode, 'reward', s.reward, 'theme', s.theme,
                                  'page', json_build_object('on', s.page->'on', 'accent', s.page->'accent', 'logo', s.page->'logo')),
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
  if s.mode <> 'stamps' then raise exception 'LOY:wrong_mode'; end if;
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
  if s.mode = 'points' then
    if k.points < s.points_needed then raise exception 'LOY:not_enough'; end if;
    update loy_cards set points = points - s.points_needed, rewards = rewards + 1, last_visit = now() where id = k.id;
    insert into loy_events (card_id, shop_id, kind, qty) values (k.id, s.id, 'redeem_points', s.points_needed);
    return loy__card_json(k.id);
  end if;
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
  select * into e from loy_events where card_id = k.id and kind in ('stamp','redeem','undo','points','redeem_points') order by id desc limit 1;
  if e.id is null or e.kind = 'undo' or e.undone or e.at < now() - interval '15 minutes' then raise exception 'LOY:cant_undo'; end if;
  if e.kind = 'stamp' then
    update loy_cards set stamps = greatest(stamps - e.qty, 0), lifetime = greatest(lifetime - e.qty, 0) where id = k.id;
  elsif e.kind = 'points' then
    update loy_cards set points = greatest(points - e.qty, 0) where id = k.id;
  elsif e.kind = 'redeem_points' then
    update loy_cards set points = points + e.qty, rewards = greatest(rewards - 1, 0) where id = k.id;
  else
    update loy_cards set stamps = stamps + e.qty, rewards = greatest(rewards - 1, 0) where id = k.id;
  end if;
  update loy_events set undone = true where id = e.id;
  insert into loy_events (card_id, shop_id, kind, qty) values (k.id, s.id, 'undo', e.qty);
  return loy__card_json(k.id);
end $$;

-- Points mode: the barista types the bill, the café's rule turns it into points.
create or replace function public.loy_staff_points(p_code text, p_amount numeric) returns json
language plpgsql volatile security definer set search_path = public as $$
declare s loy_shops := loy__my_shop(); k loy_cards; pts int;
begin
  if s.mode <> 'points' then raise exception 'LOY:wrong_mode'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000 then raise exception 'LOY:bad_amount'; end if;
  pts := floor(p_amount * s.points_per_100 / 100);
  if pts < 1 then raise exception 'LOY:small_amount'; end if;
  select * into k from loy_cards where code = upper(btrim(p_code)) and shop_id = s.id for update;
  if k.id is null then raise exception 'LOY:no_card'; end if;
  update loy_cards set points = points + pts, last_visit = now() where id = k.id;
  insert into loy_events (card_id, shop_id, kind, qty) values (k.id, s.id, 'points', pts);
  return loy__card_json(k.id);
end $$;

create or replace function public.loy_save_mode(p_mode text, p_points_needed int, p_points_per_100 int) returns json
language plpgsql volatile security definer set search_path = public as $$
declare s loy_shops := loy__my_shop();
begin
  update loy_shops set mode = p_mode, points_needed = p_points_needed, points_per_100 = p_points_per_100
   where id = s.id returning * into s;
  return row_to_json(s);
end $$;

create or replace function public.loy_save_page(p_page jsonb) returns json
language plpgsql volatile security definer set search_path = public as $$
declare s loy_shops := loy__my_shop(); u text;
begin
  if jsonb_typeof(p_page) is distinct from 'object' or char_length(p_page::text) > 8000 then raise exception 'LOY:too_long'; end if;
  if coalesce(p_page->>'accent', '') !~ '^(#[0-9a-fA-F]{6})?$' then raise exception 'LOY:bad_link'; end if;
  for u in select x from unnest(array[p_page->>'logo', p_page->>'banner', p_page->>'review_url',
      p_page#>>'{contact,website}', p_page#>>'{contact,map}']) x
    union all select value from jsonb_each_text(case when jsonb_typeof(p_page->'social') = 'object' then p_page->'social' else '{}'::jsonb end)
  loop
    if coalesce(u, '') <> '' and u !~ '^https://[^\s"<>]+$' then raise exception 'LOY:bad_link'; end if;
  end loop;
  update loy_shops set page = p_page where id = s.id returning * into s;
  return row_to_json(s);
end $$;

create or replace function public.loy_save_menu(p_menu jsonb) returns json
language plpgsql volatile security definer set search_path = public as $$
declare s loy_shops := loy__my_shop();
begin
  if jsonb_typeof(p_menu) is distinct from 'array' then raise exception 'LOY:too_long'; end if;
  if jsonb_array_length(p_menu) > 150 or char_length(p_menu::text) > 120000 then raise exception 'LOY:too_long'; end if;
  if exists (select 1 from jsonb_array_elements(p_menu) m where jsonb_typeof(m) <> 'object'
      or char_length(btrim(coalesce(m->>'name', ''))) not between 1 and 60
      or (coalesce(m->>'img', '') <> '' and m->>'img' !~ '^https://[^\s"<>]+$')) then raise exception 'LOY:bad_item'; end if;
  update loy_shops set menu = p_menu where id = s.id returning * into s;
  return row_to_json(s);
end $$;

-- Newest 100 messages. Opening the inbox marks them as seen.
create or replace function public.loy_staff_feedback() returns json
language plpgsql volatile security definer set search_path = public as $$
declare s loy_shops := loy__my_shop(); r json;
begin
  select json_build_object(
    'count', (select count(*) from loy_feedback where shop_id = s.id),
    'avg', (select round(avg(rating), 1) from loy_feedback where shop_id = s.id),
    'list', coalesce((select json_agg(x order by x.at desc) from (select id, rating, message, contact, seen, at
        from loy_feedback where shop_id = s.id order by at desc limit 100) x), '[]'::json)) into r;
  update loy_feedback set seen = true where shop_id = s.id and not seen;
  return r;
end $$;

create or replace function public.loy_delete_feedback(p_id bigint) returns void
language plpgsql volatile security definer set search_path = public as $$
declare s loy_shops := loy__my_shop();
begin delete from loy_feedback where id = p_id and shop_id = s.id; end $$;

-- ---------- café page visitors (no sign-in) ----------
create or replace function public.loy_send_feedback(p_slug text, p_rating int, p_message text, p_contact text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare s loy_shops;
begin
  select * into s from loy_shops where slug = lower(p_slug);
  if s.id is null or coalesce(s.page->>'on', '') <> 'true' or coalesce(s.page#>>'{features,feedback}', '') <> 'true' then raise exception 'LOY:no_shop'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'LOY:bad_rating'; end if;
  if char_length(p_message) > 1000 or char_length(p_contact) > 120 then raise exception 'LOY:too_long'; end if;
  if (select count(*) from loy_feedback where shop_id = s.id and at > now() - interval '1 hour') >= 60 then raise exception 'LOY:busy'; end if;
  insert into loy_feedback (shop_id, rating, message, contact)
  values (s.id, p_rating, nullif(btrim(p_message), ''), nullif(btrim(p_contact), ''));
end $$;

create or replace function public.loy_track(p_slug text, p_kind text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if p_kind is null or p_kind not in ('open','menu','wifi','review','game') then return; end if;
  insert into loy_page_stats (shop_id, day, kind, n)
  select id, (now() at time zone 'Asia/Manila')::date, p_kind, 1 from loy_shops where slug = lower(p_slug)
  on conflict (shop_id, day, kind) do update set n = loy_page_stats.n + 1;
end $$;

create or replace function public.loy_staff_overview() returns json
language plpgsql stable security definer set search_path = public as $$
declare s loy_shops := loy__my_shop(); d0 timestamptz := date_trunc('day', now() at time zone 'Asia/Manila') at time zone 'Asia/Manila';
begin
  return json_build_object(
    'members', (select count(*) from loy_cards where shop_id = s.id),
    'new_7d', (select count(*) from loy_cards where shop_id = s.id and created_at > now() - interval '7 days'),
    'stamps_today', (select coalesce(sum(qty), 0) from loy_events where shop_id = s.id and kind = case when s.mode = 'points' then 'points' else 'stamp' end and not undone and at >= d0),
    'stamps_30d', (select coalesce(sum(qty), 0) from loy_events where shop_id = s.id and kind = case when s.mode = 'points' then 'points' else 'stamp' end and not undone and at > now() - interval '30 days'),
    'rewards_total', (select coalesce(sum(rewards), 0) from loy_cards where shop_id = s.id),
    'ready', (select count(*) from loy_cards where shop_id = s.id and case when s.mode = 'points' then points >= s.points_needed else stamps >= s.stamps_needed end),
    'feedback_new', (select count(*) from loy_feedback where shop_id = s.id and not seen),
    'page_7d', coalesce((select json_object_agg(kind, n) from (select kind, sum(n) n from loy_page_stats
        where shop_id = s.id and day > (now() at time zone 'Asia/Manila')::date - 7 group by kind) x), '{}'::json),
    'activity', coalesce((select json_agg(x order by x.at desc) from (
        select e.kind, e.qty, e.at, u.name, k.code from loy_events e
        join loy_cards k on k.id = e.card_id join loy_customers u on u.id = k.customer_id
        where e.shop_id = s.id and not e.undone and e.kind <> 'undo' order by e.at desc limit 30) x), '[]'::json),
    'members_list', coalesce((select json_agg(x order by x.last_visit desc nulls last) from (
        select u.name, right(u.phone, 4) phone_end, k.code, case when s.mode = 'points' then k.points else k.stamps end stamps, k.lifetime, k.rewards, k.last_visit, k.created_at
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
revoke all on function public.loy_staff_points(text, numeric), public.loy_save_mode(text, int, int), public.loy_save_page(jsonb),
  public.loy_save_menu(jsonb), public.loy_staff_feedback(), public.loy_delete_feedback(bigint) from public, anon;
grant execute on function public.loy_staff_points(text, numeric), public.loy_save_mode(text, int, int), public.loy_save_page(jsonb),
  public.loy_save_menu(jsonb), public.loy_staff_feedback(), public.loy_delete_feedback(bigint) to authenticated;
grant execute on function public.loy_send_feedback(text, int, text, text), public.loy_track(text, text) to anon, authenticated;
