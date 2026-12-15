-- Check My Parlay sales counter, for the nexusmediaph.com/visits dashboard.
-- Client project: Supabase org "Check My Parlay", project aqjvsajxowtsogyzmrlu (NOT the POS project).
-- Paste into SQL Editor and Run. Safe to run more than once.
--
-- sales_summary() returns only totals (no names or emails). It needs a secret token, so only the
-- POS project's parlay_sales() function (supabase/sales-schema.sql) can call it. The token itself is
-- never stored here, only its SHA-256 hash.

create table if not exists public.sales_api (
  id         int primary key default 1 check (id = 1),
  token_hash text not null
);
alter table public.sales_api enable row level security;
revoke all on public.sales_api from anon, authenticated;

-- Set or change the token (replace the text and run this one line; keep the same token in the POS project's vault):
-- insert into public.sales_api (id, token_hash) values (1, encode(extensions.digest('PASTE-TOKEN-HERE', 'sha256'), 'hex'))
--   on conflict (id) do update set token_hash = excluded.token_hash;

-- A sale = an account that turned Pro through a SikatPay payment (manually granted Pro is not counted).
-- Only the payment webhook sets paid_amount; checkout_id alone is set as soon as a checkout starts,
-- so an unpaid checkout plus a manual Pro grant must not count.
-- Days are counted in Philippine time. Returns
--   { total, today, week, in_range, revenue_total, revenue_range, daily: [{day, sales}] }   (revenue in centavos)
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
    select p.pro_since as at, coalesce(p.paid_amount, 0) as amount
    from public.profiles p
    where p.pro and p.paid_amount > 0
  )
  select jsonb_build_object(
    'total',         (select count(*) from sales),
    'today',         (select count(*) from sales where at >= today_start),
    'week',          (select count(*) from sales where at >= today_start - interval '6 days'),
    'in_range',      (select count(*) from sales where at >= since),
    'revenue_total', (select coalesce(sum(amount), 0) from sales),
    'revenue_range', (select coalesce(sum(amount), 0) from sales where at >= since),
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
