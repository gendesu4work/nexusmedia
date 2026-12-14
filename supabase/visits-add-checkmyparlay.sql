-- Add checkmyparlay.com to the visits tracker (project oytgbzaukedyfifavvlq, the POS project).
-- Run once in Supabase > SQL Editor. Safe to run again.
-- visits-schema.sql already has the new list for fresh setups; this updates the live tables and functions.

alter table public.page_visits drop constraint if exists page_visits_site_check;
alter table public.page_visits add constraint page_visits_site_check
  check (site in ('home', 'calculator', 'blueprints', 'checkmyparlay'));

alter table public.active_pings drop constraint if exists active_pings_site_check;
alter table public.active_pings add constraint active_pings_site_check
  check (site in ('home', 'calculator', 'blueprints', 'checkmyparlay'));

create or replace function public.log_visit(p_site text, p_path text, p_visitor text, p_referrer text)
returns void
language sql security definer set search_path = public as
$$
  insert into public.page_visits (site, path, visitor, referrer)
  select p_site, left(p_path, 300), left(p_visitor, 64), left(p_referrer, 300)
  where p_site in ('home', 'calculator', 'blueprints', 'checkmyparlay');
$$;

create or replace function public.ping_active(p_site text, p_visitor text, p_state text)
returns void
language plpgsql security definer set search_path = public as
$$
begin
  if p_site not in ('home', 'calculator', 'blueprints', 'checkmyparlay') or coalesce(p_visitor, '') = '' then return; end if;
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
