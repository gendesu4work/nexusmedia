-- Check My Parlay Live Chat (replaces the Live games panel).
-- Client project aqjvsajxowtsogyzmrlu (NOT the POS project). Run AFTER checkmyparlay-schema.sql.
-- Paste into SQL Editor and Run. Safe to run more than once.
--
-- Who can do what:
--   * Anyone (even signed out) can read the chat.
--   * Signed-in users can post. Their name comes from profiles.display_name (set by the database, so nobody can fake a name).
--   * Bots (is_bot = true) can only be posted by the chat-bot edge function (service role).
--   * Rules enforced here: 1-280 characters, no links, one message every 3 seconds, banned users can't post.
--   * To ban someone: Table Editor > profiles > set chat_banned = true. To remove a message: delete its row in chat_messages.

create table if not exists public.chat_messages (
  id         bigint generated always as identity primary key,
  user_id    uuid references auth.users on delete cascade,     -- null for bots
  user_name  text not null,
  body       text not null,
  is_bot     boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_created on public.chat_messages (created_at desc);
create index if not exists chat_messages_user on public.chat_messages (user_id, created_at desc);

alter table public.profiles add column if not exists chat_banned boolean not null default false;

-- Fill in the name, block bad posts. Runs as the table owner so it can read profiles.
create or replace function public.chat_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p record; last_at timestamptz;
begin
  new.body := btrim(regexp_replace(new.body, '\s+', ' ', 'g'));
  new.created_at := now();
  if length(new.body) < 1 or length(new.body) > 280 then raise exception 'Messages are 1 to 280 characters.'; end if;

  -- Bot rows only come from the service role (the chat-bot function).
  if new.is_bot and (coalesce(auth.role(), '') = 'service_role' or current_setting('role', true) = 'service_role') then
    new.user_id := null;
    return new;
  end if;

  new.is_bot := false;
  new.user_id := auth.uid();
  if new.user_id is null then raise exception 'Sign in to chat.'; end if;
  if new.body ~* '(https?://|www\.|\.(com|net|org|io|gg|ph|xyz|bet)(/|\s|$))' then raise exception 'Links are not allowed in chat.'; end if;

  select display_name, email, chat_banned into p from public.profiles where id = new.user_id;
  if coalesce(p.chat_banned, false) then raise exception 'You can''t post in chat.'; end if;
  new.user_name := left(coalesce(nullif(btrim(p.display_name), ''), split_part(p.email, '@', 1), 'Fan'), 24);
  -- Names starting with the bot emoji or ending in "Bot" are kept for the real bots.
  if new.user_name ~* '^\s*🤖|bot$' then new.user_name := new.user_name || ' (fan)'; end if;

  select max(created_at) into last_at from public.chat_messages where user_id = new.user_id;
  if last_at is not null and last_at > now() - interval '3 seconds' then raise exception 'Slow down a little.'; end if;
  return new;
end $$;

drop trigger if exists chat_before_insert on public.chat_messages;
create trigger chat_before_insert before insert on public.chat_messages
  for each row execute function public.chat_before_insert();

alter table public.chat_messages enable row level security;

drop policy if exists "anyone reads chat" on public.chat_messages;
create policy "anyone reads chat" on public.chat_messages for select to anon, authenticated using (true);

drop policy if exists "signed in users post" on public.chat_messages;
create policy "signed in users post" on public.chat_messages for insert to authenticated
  with check (user_id = (select auth.uid()) and not is_bot);

revoke all on public.chat_messages from anon, authenticated;
grant select on public.chat_messages to anon, authenticated;
grant insert (body) on public.chat_messages to authenticated;
grant select, insert, delete on public.chat_messages to service_role;
grant select on public.profiles to service_role;

-- Realtime: new messages show up instantly for everyone with the chat open.
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_messages') then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end $$;

-- Schedules (free on every plan): the stats bot posts every 10 minutes, and chat older than 3 days is cleared nightly.
-- Needs the chat-bot edge function deployed first (see README "Live Chat").
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid) from cron.job where jobname in ('cmp-chat-bot', 'cmp-chat-cleanup');

select cron.schedule('cmp-chat-bot', '*/10 * * * *', $job$
  select net.http_post(
    url := 'https://aqjvsajxowtsogyzmrlu.supabase.co/functions/v1/chat-bot',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb)
$job$);

select cron.schedule('cmp-chat-cleanup', '17 3 * * *', $job$
  delete from public.chat_messages where created_at < now() - interval '3 days'
$job$);
