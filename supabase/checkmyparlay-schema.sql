-- Check My Parlay (checkmyparlay.com) accounts and Pro status.
-- Client project: Supabase org "Check My Parlay", project aqjvsajxowtsogyzmrlu (NOT the POS project).
-- Paste into SQL Editor and Run. Safe to run more than once.

-- One row per account. Created automatically when someone signs up.
create table if not exists public.profiles (
  id           uuid primary key references auth.users on delete cascade,
  email        text,
  display_name text,
  pro          boolean not null default false,   -- true = paid for Pro
  pro_since    timestamptz,                       -- filled in automatically when pro turns on
  created_at   timestamptz not null default now()
);

-- Payment details (filled in by the checkout and sikatpay-webhook edge functions).
alter table public.profiles add column if not exists checkout_id text;   -- SikatPay payment id
alter table public.profiles add column if not exists paid_amount integer; -- centavos, e.g. 24900 = P249

alter table public.profiles enable row level security;

-- Signed-in users can read only their own row. Nobody can change it from the app:
-- Pro is turned on by you in Table Editor (or later by a payment webhook using the service role).
drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
-- New projects give no table rights to service_role by default; the checkout and sikatpay-webhook functions need these.
grant select, update on public.profiles to service_role;

-- Make the profile row when an account is created.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email,
          left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), split_part(new.email, '@', 1)), 24))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep the profile's email in step if a user changes it.
create or replace function public.handle_user_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end $$;

drop trigger if exists on_auth_user_email on auth.users;
create trigger on_auth_user_email after update of email on auth.users
  for each row execute function public.handle_user_email();

-- Stamp pro_since when Pro is switched on, clear it when switched off.
create or replace function public.stamp_pro_since() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.pro and not coalesce(old.pro, false) then new.pro_since := coalesce(new.pro_since, now());
  elsif not new.pro then new.pro_since := null;
  end if;
  return new;
end $$;

drop trigger if exists profiles_pro_since on public.profiles;
create trigger profiles_pro_since before update of pro on public.profiles
  for each row execute function public.stamp_pro_since();
