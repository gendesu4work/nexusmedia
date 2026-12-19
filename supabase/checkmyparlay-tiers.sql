-- Check My Parlay tiers: Standard (P149) and Pro (P249, includes Standard). Standard -> Pro upgrade is P100.
-- Client project aqjvsajxowtsogyzmrlu (NOT the POS project). Run AFTER checkmyparlay-schema.sql and checkmyparlay-sales.sql.
-- Paste into SQL Editor and Run. Safe to run more than once.
--
--   Standard: quarter stats (Q1-Q4), "Your players" news, stat search.
--   Pro: everything (combo props, steals, blocks, double/triple-double, picks, halves, unlimited bets, ...).
-- profiles.pro = true means Pro. profiles.standard = true means Standard (Pro accounts get it too).
-- To give someone Standard by hand: Table Editor > profiles > standard = true.

alter table public.profiles add column if not exists standard boolean not null default false;
alter table public.profiles add column if not exists standard_since timestamptz;

-- Pro always includes Standard.
update public.profiles set standard = true where pro and not standard;

create or replace function public.stamp_standard_since() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.pro then new.standard := true; end if;
  if new.standard and not coalesce(old.standard, false) then new.standard_since := coalesce(new.standard_since, now());
  elsif not new.standard then new.standard_since := null;
  end if;
  return new;
end $$;

drop trigger if exists profiles_standard_since on public.profiles;
create trigger profiles_standard_since before update of standard, pro on public.profiles
  for each row execute function public.stamp_standard_since();

-- One row per SikatPay payment (Standard, Pro or upgrade). Written by the sikatpay-webhook function.
create table if not exists public.cmp_payments (
  id       text primary key,                          -- SikatPay payment id
  user_id  uuid references auth.users on delete set null,
  kind     text not null check (kind in ('standard', 'pro', 'upgrade')),
  amount   integer not null,                          -- centavos
  paid_at  timestamptz not null default now()
);
alter table public.cmp_payments enable row level security;
revoke all on public.cmp_payments from anon, authenticated;
grant select, insert on public.cmp_payments to service_role;
grant select, update on public.profiles to service_role;

-- Pro sales from before this table existed.
insert into public.cmp_payments (id, user_id, kind, amount, paid_at)
select coalesce(p.checkout_id, 'legacy-' || p.id), p.id, 'pro', p.paid_amount, coalesce(p.pro_since, p.created_at)
from public.profiles p
where p.pro and p.paid_amount > 0
on conflict (id) do nothing;

-- Sales counter for the nexusmediaph.com/visits dashboard: now one sale per payment (Standard, Pro or upgrade),
-- plus how many accounts are on each plan (plans) and payments of each kind (kinds).
create or replace function public.sales_summary(p_token text, p_days int)
returns jsonb
language plpgsql security definer set search_path = '' as
$$
declare
  since timestamptz;
  today_start timestamptz := date_trunc('day', now() at time zone 'Asia/Manila') at time zone 'Asia/Manila';
  result jsonb;
begin
  if p_token is null or not exists (
    select 1 from public.sales_api s
    where s.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  since := today_start - make_interval(days => greatest(1, least(coalesce(p_days, 30), 366)) - 1);

  with sales as (
    select c.paid_at as at, c.amount from public.cmp_payments c
  )
  select jsonb_build_object(
    'total',         (select count(*) from sales),
    'today',         (select count(*) from sales where at >= today_start),
    'week',          (select count(*) from sales where at >= today_start - interval '6 days'),
    'in_range',      (select count(*) from sales where at >= since),
    'revenue_total', (select coalesce(sum(amount), 0) from sales),
    'revenue_range', (select coalesce(sum(amount), 0) from sales where at >= since),
    -- Accounts on each plan right now (Pro includes hand-granted ones), and payments of each kind.
    'plans', jsonb_build_object(
      'pro',      (select count(*) from public.profiles where pro),
      'standard', (select count(*) from public.profiles where standard and not pro),
      'upgraded', (select count(distinct user_id) from public.cmp_payments where kind = 'upgrade')),
    'kinds', jsonb_build_object(
      'standard', (select count(*) from public.cmp_payments where kind = 'standard'),
      'pro',      (select count(*) from public.cmp_payments where kind = 'pro'),
      'upgrade',  (select count(*) from public.cmp_payments where kind = 'upgrade')),
    'daily', coalesce((
      select jsonb_agg(d order by d.day) from (
        select (at at time zone 'Asia/Manila')::date as day, count(*) as sales
        from sales where at >= since group by 1) d), '[]'::jsonb)
  ) into result;
  return result;
end
$$;
revoke all on function public.sales_summary(text, int) from public, authenticated;
grant execute on function public.sales_summary(text, int) to anon;
