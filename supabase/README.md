# Supabase setup

The database setup for both apps lives here, so it can be rebuilt if a project is paused, wiped or deleted.

| File | App | Project |
|---|---|---|
| `calculator-schema.sql` | `public/pos` | `oytgbzaukedyfifavvlq` |
| `planner-schema.sql` | `public/planner` | set in `public/planner/config.js` |
| `visits-schema.sql` | `public/track.js`, `public/visits` | `oytgbzaukedyfifavvlq` |
| `leads-schema.sql` | calculator guide email box, Leads section of `public/visits`, `public/unsubscribe` | `oytgbzaukedyfifavvlq` (run after `visits-schema.sql`) |
| `agent-leads-schema.sql` | WhatsApp agent leads in `public/visits` | `oytgbzaukedyfifavvlq` (run after `visits-schema.sql`) |
| `checkmyparlay-schema.sql` | checkmyparlay.com (`checkmyparlay-site/`) | `aqjvsajxowtsogyzmrlu`, the client's own org "Check My Parlay", **not** the POS project |
| `checkmyparlay-chat.sql` | Live chat on checkmyparlay.com | `aqjvsajxowtsogyzmrlu` (run after `checkmyparlay-schema.sql`) |
| `checkmyparlay-tiers.sql` | Standard / Pro plans and the payments log behind the sales counter | `aqjvsajxowtsogyzmrlu` (run after `checkmyparlay-schema.sql` and `checkmyparlay-sales.sql`; it replaces `sales_summary`) |

To use one, open the project in Supabase, go to **SQL Editor**, paste the file and click **Run**. Both files are safe to run more than once.

## Free-plan pausing

Supabase pauses free-plan projects after about 7 days with no activity. Login then fails, and the dashboard looks empty. Open the project and click **Restore project**: your tables and users come back. A project paused for about 90 days can no longer be restored from the dashboard, so download its backup.

## Check My Parlay plans (Standard and Pro)

Two one-time plans: **Standard ₱149** (quarter stats Q1–Q4, stat search, "Your players" news) and **Pro ₱249** (everything, Standard included). A Standard account can upgrade to Pro for **₱100**. Prices live in `checkmyparlay-functions/checkout` (server) and `PRICE` in the app's `index.html` (labels); keep them in step with `sikatpay-webhook` (`KINDS`) and the Terms page.

- `profiles.standard` / `profiles.pro` hold the plan. Pro always turns Standard on too (trigger). To grant a plan by hand, tick it in Table Editor.
- Order ids tell the webhook what was bought: `cmp-<user>` Pro, `cmps-<user>` Standard, `cmpu-<user>` upgrade.
- Every payment is logged in `cmp_payments`, and the visits dashboard's sales counter (`sales_summary`) counts from it, one sale per payment.
- Set up 19 Dec 2026: `checkmyparlay-tiers.sql` run, `checkout` and `sikatpay-webhook` redeployed.

## Check My Parlay Live Chat

The Live chat panel (it replaced Live games) is in the `checkmyparlay` repo's `index.html`. Anyone can read the chat; signed-in users can post. Stats bots (HoopsBot, LiveScoreBot, TipOffBot, ShotChartBot) post every 10 minutes with real numbers from ESPN's free scoreboard. They fill in message templates, so there's no AI and no token cost, and the app shows a **BOT** badge on each one. Until step 1 is done, the panel says "Live chat is getting set up".

Setup, in project `aqjvsajxowtsogyzmrlu`:
1. **Edge Functions:** create `chat-bot` from `checkmyparlay-functions/chat-bot/index.ts`, with **Verify JWT off**. It needs no secrets, and it never posts more than once every 9 minutes, however often it's called.
2. **SQL Editor:** run `checkmyparlay-chat.sql`. It creates the table and rules, turns on Realtime and schedules the bot (every 10 min) and a nightly cleanup (messages older than 3 days).
3. To test right away, open the function in the dashboard and click **Test** (or wait 10 minutes). A bot message should appear in the chat.

Rules the database enforces: 1–280 characters, no links, one message every 3 seconds per user, and names ending in "Bot" are reserved for the bots. To ban someone, set `profiles.chat_banned = true` in Table Editor. To remove a message, delete its row in `chat_messages`. To pause the bots, run `select cron.unschedule('cmp-chat-bot');`.

## Calculator payment: edge functions (SikatPay)

Source is in `supabase/functions/`. Paste each into **Edge Functions** in the dashboard with the same name.

| Function | Verify JWT | What it does |
|---|---|---|
| `signup` | on | Creates the account (`paid = false`), starts a SikatPay payment (₱199 year-end sale until 31 Dec 2026 PH time, ₱399 after; switches by date) with `order_id = calc-<user id>`, replies `{ "url": "<checkout page>" }` or `{ "error": "..." }`. After paying, SikatPay sends the user to `/pos/?paid=1`. |
| `sikatpay-webhook` | **off** | SikatPay posts `payment.paid` here. It checks the `X-Signature`, checks the amount is ₱399, ₱199 (year-end sale) or ₱99 (checkouts started before earlier price changes), then sets `profiles.paid = true`. Until then, login is refused. |

Secrets (**Edge Functions → Secrets**): `SIKATPAY_API_KEY`, `SIKATPAY_WEBHOOK_SECRET`, `SITE_URL`, and `SIKATPAY_ALLOW_TEST=true` only while testing.

**Meta Conversions API.** When a payment unlocks an account, `sikatpay-webhook` also sends a `Purchase` to Meta (pixel `1068020629590907`) with the buyer's `_fbp`/`_fbc` cookies, IP address and browser, which `signup` saved in `profiles.meta_*`. For buyers who agreed to terms `2026-12-14` or later, it adds their email, hashed. The event ID is `purchase-<user id>`, the same one the browser pixel uses on `/pos/?paid=1`, so Meta counts each sale once. Once Meta accepts the event, the `meta_*` columns are erased. Secret: `META_CAPI_TOKEN` (Events Manager → the pixel → Settings → Conversions API → Generate access token). Without it, nothing is sent. To test, add `META_TEST_EVENT_CODE` with the code from Events Manager → Test events (it also sends for SikatPay test payments), then delete it.

In SikatPay (**Developers → Add webhook**), the URL is `https://pay.nexusmediaph.com/sikatpay-webhook`. SikatPay only accepts nexusmediaph.com addresses, so `pay.nexusmediaph.com` is a Netlify site (`webhook-forwarder/`, deployed by dragging the folder onto Netlify) that passes requests through to `https://oytgbzaukedyfifavvlq.supabase.co/functions/v1/sikatpay-webhook`. GoDaddy DNS has a CNAME `pay` → the Netlify site.

To test: use the `mk_test_` key and `SIKATPAY_ALLOW_TEST=true`, sign up with a new email, press "Simulate successful payment", then log in. To go live: switch to the live key, delete `SIKATPAY_ALLOW_TEST`, and set the webhook to "Live only".

The old PayMongo functions were replaced. Copies are in `Downloads/2-function-signup.ts` and `3-function-paymongo-webhook.ts` on the original PC.

## Calculator leads: follow-up emails (Resend)

Guests can leave their email at the end of the costing guide. They land in `calc_leads` (see `leads-schema.sql`) and show in the **Leads** section of nexusmediaph.com/visits, with a follow-up due every 3 days.

The **Email your leads** box there calls the `send-leads` edge function (Verify JWT **on**, source in `supabase/functions/send-leads/`). It only works for accounts in `visit_admins`, sends at most 100 emails per run (Resend's free daily limit), fills in `{{business}}` and `{{product}}`, and adds an unsubscribe link to `nexusmediaph.com/unsubscribe/?t=<token>`.

Secrets: `RESEND_API_KEY`, `RESEND_FROM` (e.g. `NEXUSMEDIA <hello@nexusmediaph.com>`), `REPLY_TO`. The sending domain must be verified in Resend (its DNS records go in GoDaddy).

## WhatsApp agent leads (ElevenLabs)

Every chat with the Nexus Media Assistant on WhatsApp ends with ElevenLabs sending a post-call webhook. The `whatsapp-lead` edge function (Verify JWT **off**, source in `supabase/functions/whatsapp-lead/`) checks the `ElevenLabs-Signature`, reads the data-collection fields (`client_name`, `email`, `company_country`, `service`, `project_details`, `budget`, `timeline`) and saves one row per conversation to `agent_leads`. They show in **Leads from WhatsApp** on nexusmediaph.com/visits. Chats where nothing was collected are skipped.

Setup:
1. Run `agent-leads-schema.sql` in the SQL Editor.
2. Create the edge function `whatsapp-lead` with the source above and **Verify JWT off**.
3. In ElevenLabs: **Agents → Settings (workspace) → Webhooks → Post-call webhook → Create**, URL `https://oytgbzaukedyfifavvlq.supabase.co/functions/v1/whatsapp-lead`, type transcription (no audio). Copy the secret it shows.
4. Supabase **Edge Functions → Secrets**: add `ELEVENLABS_WEBHOOK_SECRET` with that secret.
5. Make sure the agent uses the workspace post-call webhook (agent **Advanced/Webhooks** setting) and has the data-collection fields from `marketing/whatsapp-agent/agent-settings.md`.

## Inventory System (`/inventory`): turning on online accounts

`public/inventory` uses the same project and logins as the POS, but it is paid for separately (`profiles.inv_paid`) and saves to its own tables (`inv_data`, `inv_archive`). Until these steps are done it runs in guest mode only. Do them in this order:

1. **SQL Editor:** run `inventory-schema.sql`. It also adds `/inventory` to the visits tracker.
2. **Edge Functions:** redeploy `signup` and `sikatpay-webhook` from this repo. Keep "Verify JWT" as it is now (off for the webhook). Deploying them before step 1 breaks POS sign-ups.
3. **Authentication > URL Configuration > Redirect URLs:** add `https://nexusmediaph.com/inventory/`, so password reset links come back to the right page.
4. **Two devices on one account:** the POS code expects the live database to merge records when two devices save to `app_data`, but that rule is not in this repo. Run the query below. If it returns a trigger, add the same one to `inv_data` (its list of records must also include `moves`, `cust` and `led`) and save it here. Without it, the last device to save wins and can erase the other one's sales.

   ```sql
   select tgname, pg_get_triggerdef(t.oid), pg_get_functiondef(t.tgfoid)
   from pg_trigger t where tgrelid = 'public.app_data'::regclass and not tgisinternal;
   ```

5. Set `ONLINE=true` at the top of `public/inventory/app.js`, change the cache name in `public/inventory/sw.js`, and push.
6. Test one sign-up, then a POS login, and check that each opens its own data.

To raise the price or change the terms, keep `public/inventory/index.html`, `public/inventory/app.js` (`POLICY_VERSION`) and `functions/signup` in sync.

## Backups

The free plan has no backups. `.github/workflows/db-backup.yml` dumps the calculator database every night at 2:00am Philippine time. It saves the `profiles` and `app_data` tables and your clients' login accounts. Each dump is encrypted, because this repo is public, and kept for 30 days under **Actions → Nightly database backup**. The workflow file explains the two secrets it needs and how to restore from a backup. Scheduled runs only start once the workflow is on `main`.

## Check My Parlay accounts (client project)

checkmyparlay.com uses its own Supabase project, `aqjvsajxowtsogyzmrlu`, in the client's "Check My Parlay" organization (a different Supabase login from the POS). The address and publishable key are in `checkmyparlay-site/auth.js`.

- `checkmyparlay-schema.sql` makes `profiles` (one row per account, created by a trigger on sign-up). Users can only read their own row; nobody can change it from the app.
- **Who paid:** `profiles.pro` (plus `checkout_id`, `paid_amount` in centavos, `pro_since`). SikatPay switches it on automatically (below). To give someone Pro by hand, open **Table Editor → profiles**, find their email and set `pro` to `true`.
- **Auth → URL Configuration:** Site URL `https://checkmyparlay.com`, redirect URL `https://checkmyparlay.com/**` (email confirm and password reset links open `/login/`).

### Check My Parlay payments (SikatPay, client's own merchant account)

Source in `supabase/checkmyparlay-functions/`, deployed in the client project with the same names. Both have **Verify JWT off**.

| Function | What it does |
|---|---|
| `checkout` | Called by "Unlock Pro · ₱249" in the app with the user's session token. Starts a ₱249 SikatPay payment, `order_id = cmp-<user id>`, returns to `https://checkmyparlay.com/?paid=1` (the app then checks for Pro every 3 s for a minute). |
| `sikatpay-webhook` | SikatPay posts `payment.paid` here. Checks the `X-Signature`, the amount (₱249, PHP) and `cmp-` order, then sets `profiles.pro = true`. |

Secrets (client project → **Edge Functions → Secrets**): `SIKATPAY_API_KEY`, `SIKATPAY_WEBHOOK_SECRET`, and `SIKATPAY_ALLOW_TEST=true` only while testing with the `mk_test_` key.
SikatPay webhook (on the owner's SikatPay account, label CHECK MY PARLAY): `https://pay.nexusmediaph.com/checkmyparlay-webhook`. SikatPay only accepts nexusmediaph.com addresses, so the `webhook-forwarder/` Netlify site (GENDESU team, project classy-brioche-6167af) passes it to `https://aqjvsajxowtsogyzmrlu.supabase.co/functions/v1/sikatpay-webhook`. The webhook's own `whsec_` goes in the client project as `SIKATPAY_WEBHOOK_SECRET`.
