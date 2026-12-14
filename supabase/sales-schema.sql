-- Sales counters for the nexusmediaph.com/visits dashboard.
-- Project: oytgbzaukedyfifavvlq (the POS project). Run after visits-schema.sql and calculator-schema.sql.
-- Paste into SQL Editor and Run. Safe to run more than once.
--
--   pos_sales(p_days)    POS accounts that paid (profiles.paid, stamped by sikatpay-webhook).
--   parlay_sales(p_days) Check My Parlay Pro sales, fetched from the client project's sales_summary()
--                        (supabase/checkmyparlay-sales.sql) with a token kept in this project's Vault.
-- Both work only for accounts in visit_admins. Days are counted in Philippine time. Both return
--   { total, today, week, in_range, daily: [{day, sales}] }   (parlay adds revenue_total, revenue_range in centavos)

-- ---------- POS ----------
create or replace function public.pos_sales(p_days int)
returns jsonb
language plpgsql security definer set search_path = public as
$$
declare
  today_start timestamptz := date_trunc('day', now() at time zone 'Asia/Manila') at time zone 'Asia/Manila';
  since timestamptz;
  result jsonb;
begin
  if not exists (select 1 from public.visit_admins a where a.user_id = auth.uid()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  since := today_start - make_interval(days => greatest(1, least(coalesce(p_days, 30), 366)) - 1);

  -- Accounts marked paid before paid_at existed have no date: they count in the total only.
  with sales as (select p.paid_at as at from public.profiles p where p.paid)
  select jsonb_build_object(
    'total',    (select count(*) from sales),
    'today',    (select count(*) from sales where at >= today_start),
    'week',     (select count(*) from sales where at >= today_start - interval '6 days'),
    'in_range', (select count(*) from sales where at >= since),
    'daily', coalesce((
      select jsonb_agg(d order by d.day) from (
        select (at at time zone 'Asia/Manila')::date as day, count(*) as sales
        from sales where at >= since group by 1) d), '[]'::jsonb)
  ) into result;
  return result;
end
$$;
revoke all on function public.pos_sales(int) from public, anon;
grant execute on function public.pos_sales(int) to authenticated;

-- ---------- Check My Parlay ----------
create extension if not exists http with schema extensions;

-- Store the token once (the same one whose hash is in the Check My Parlay project's sales_api table):
-- select vault.create_secret('PASTE-TOKEN-HERE', 'cmp_sales_token');
-- To change it later: select vault.update_secret((select id from vault.secrets where name = 'cmp_sales_token'), 'NEW-TOKEN');

create or replace function public.parlay_sales(p_days int)
returns jsonb
language plpgsql security definer set search_path = public, extensions as
$$
declare
  tok text;
  res extensions.http_response;
begin
  if not exists (select 1 from public.visit_admins a where a.user_id = auth.uid()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select decrypted_secret into tok from vault.decrypted_secrets where name = 'cmp_sales_token' limit 1;
  if tok is null then
    raise exception 'cmp_sales_token is not in the Vault yet' using errcode = 'P0001';
  end if;

  res := extensions.http((
    'POST',
    'https://aqjvsajxowtsogyzmrlu.supabase.co/rest/v1/rpc/sales_summary',
    array[extensions.http_header('apikey', 'sb_publishable_qO1CsRoXaKlE83cJs6f_og_McapWtEC')],
    'application/json',
    jsonb_build_object('p_token', tok, 'p_days', p_days)::text
  )::extensions.http_request);

  if res.status <> 200 then
    raise exception 'Check My Parlay answered %: %', res.status, left(res.content, 200) using errcode = 'P0001';
  end if;
  return res.content::jsonb;
end
$$;
revoke all on function public.parlay_sales(int) from public, anon;
grant execute on function public.parlay_sales(int) to authenticated;
