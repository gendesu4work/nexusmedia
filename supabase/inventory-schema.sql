-- Inventory System (public/inventory) database setup.
-- Project: oytgbzaukedyfifavvlq (the same project and the same logins as the POS).
-- Run this once in Supabase > SQL Editor, after calculator-schema.sql. It is safe to run again.
-- It only adds things. Nothing that belongs to /pos is changed.
--
-- The Inventory System is bought separately: profiles.paid is the POS, profiles.inv_paid is this app.

-- ---------- profiles: who has paid for the Inventory System ----------
alter table public.profiles add column if not exists inv_paid boolean not null default false;
alter table public.profiles add column if not exists inv_paid_at timestamptz;
alter table public.profiles add column if not exists inv_checkout_id text;
alter table public.profiles add column if not exists inv_terms_version text;       -- e.g. 'inv-2026-12-19'
alter table public.profiles add column if not exists inv_terms_accepted_at timestamptz;

-- True when the logged-in user has paid. Used by the save rules below.
create or replace function public.inv_is_paid() returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce((select inv_paid from public.profiles where user_id = auth.uid()), false) $$;
revoke all on function public.inv_is_paid() from public, anon;
grant execute on function public.inv_is_paid() to authenticated;

-- ---------- inv_data: each user's saved app state (one row per user) ----------
create table if not exists public.inv_data (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.inv_data enable row level security;

drop policy if exists "inv_data: read own" on public.inv_data;
create policy "inv_data: read own" on public.inv_data
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "inv_data: insert own" on public.inv_data;
create policy "inv_data: insert own" on public.inv_data
  for insert to authenticated with check (auth.uid() = user_id and public.inv_is_paid());
drop policy if exists "inv_data: update own" on public.inv_data;
create policy "inv_data: update own" on public.inv_data
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id and public.inv_is_paid());

-- ---------- inv_archive: history older than 3 months, one row per user per month ----------
create table if not exists public.inv_archive (
  user_id    uuid not null references auth.users (id) on delete cascade,
  month      text not null check (month ~ '^[0-9]{4}-[0-9]{2}$'),
  data       jsonb not null default '{}'::jsonb,              -- { sales:[], refunds:[], rcpt:[], moves:[] }
  updated_at timestamptz not null default now(),
  primary key (user_id, month)
);
alter table public.inv_archive enable row level security;

drop policy if exists "inv_archive: read own" on public.inv_archive;
create policy "inv_archive: read own" on public.inv_archive
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "inv_archive: insert own" on public.inv_archive;
create policy "inv_archive: insert own" on public.inv_archive
  for insert to authenticated with check (auth.uid() = user_id and public.inv_is_paid());
drop policy if exists "inv_archive: update own" on public.inv_archive;
create policy "inv_archive: update own" on public.inv_archive
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id and public.inv_is_paid());

-- Give one person access by hand (they must already have a login):
--   insert into public.profiles (user_id, inv_paid)
--   select id, true from auth.users where email = 'someone@example.com'
--   on conflict (user_id) do update set inv_paid = true;

-- ---------- visits tracker: count /inventory too ----------
alter table public.page_visits drop constraint if exists page_visits_site_check;
alter table public.page_visits add constraint page_visits_site_check
  check (site in ('home', 'calculator', 'blueprints', 'checkmyparlay', 'inventory'));

alter table public.active_pings drop constraint if exists active_pings_site_check;
alter table public.active_pings add constraint active_pings_site_check
  check (site in ('home', 'calculator', 'blueprints', 'checkmyparlay', 'inventory'));

create or replace function public.log_visit(p_site text, p_path text, p_visitor text, p_referrer text)
returns void
language sql security definer set search_path = public as
$$
  insert into public.page_visits (site, path, visitor, referrer)
  select p_site, left(p_path, 300), left(p_visitor, 64), left(p_referrer, 300)
  where p_site in ('home', 'calculator', 'blueprints', 'checkmyparlay', 'inventory');
$$;

create or replace function public.ping_active(p_site text, p_visitor text, p_state text)
returns void
language plpgsql security definer set search_path = public as
$$
begin
  if p_site not in ('home', 'calculator', 'blueprints', 'checkmyparlay', 'inventory') or coalesce(p_visitor, '') = '' then return; end if;
  insert into public.active_pings (visitor, site, state, last_seen)
  values (left(p_visitor, 64), p_site,
          case when p_state in ('member', 'guest', 'login') then p_state end, now())
  on conflict (visitor) do update
    set site = excluded.site, state = excluded.state, last_seen = excluded.last_seen;
  if random() < 0.02 then
    delete from public.active_pings where last_seen < now() - interval '1 day';
  end if;
end
$$;
