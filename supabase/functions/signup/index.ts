// Supabase Edge Function named: signup
// Used by three apps that share logins: the POS (/pos), the Inventory System (/inventory, sends app: "inventory")
// and Loyalty Cards for cafés (/loyalty, sends app: "loyalty").
// Each app is paid for separately. Run supabase/inventory-schema.sql and loyalty-schema.sql before deploying this version.
// Creates the account (not usable until paid) and starts a SikatPay checkout
// (P199 sale until 28 Feb 2027, Philippine time; P399 after).
//
// Secrets (Supabase > Edge Functions > Secrets):
//   SIKATPAY_API_KEY  mk_test_... while testing, mk_... (live) when going live
//   SITE_URL          e.g. https://nexusmediaph.com  (no trailing slash needed)
import { createClient } from "npm:@supabase/supabase-js@2.117.2";

// The price lives here on the server. The browser never sends it.
// Year-end sale, then New Year Sale: P199 until 28 Feb 2027 23:59 Philippine time, then back to P399
// automatically. Keep SALE_ENDS in sync with /pos, /inventory, /loyalty and send-leads.
const SALE_ENDS = Date.parse("2027-03-01T00:00:00+08:00");
const price = () => (Date.now() < SALE_ENDS ? 19900 : 39900); // centavos

// Must match POLICY_VERSION in public/pos/index.html. When the terms change,
// update both so new sign-ups are recorded against the new version.
const TERMS_VERSION = "2026-12-14";
// Older versions still accepted, so a page opened before an update can still sign up.
// The version actually agreed to is saved, and sikatpay-webhook only shares the hashed
// email with Meta for 2026-12-14 or later.
const ACCEPTED = [TERMS_VERSION, "2026-11-19"];

// What differs per app. col(x) is the profiles column; "prefix" starts the order id and tells
// sikatpay-webhook which app to unlock. ACCEPTED for inventory must match public/inventory/app.js.
const APPS = {
  pos: {
    prefix: "calc-", path: "/pos/", description: "Product Calculator - online saving",
    accepted: ACCEPTED, col: (x: string) => x, eid: "purchase-",
  },
  inventory: {
    prefix: "inv-", path: "/inventory/", description: "Inventory System - online saving",
    accepted: ["inv-2026-12-19"], col: (x: string) => "inv_" + x, eid: "purchase-inv-",
  },
  // ACCEPTED for loyalty must match POLICY_VERSION in public/loyalty/app.js.
  loyalty: {
    prefix: "loy-", path: "/loyalty/", description: "Loyalty Cards - cafe account",
    accepted: ["loy-2026-12-28", "loy-2026-12-20"], col: (x: string) => "loy_" + x, eid: "purchase-loy-",
  },
};

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Please enter a valid email." }, 400);
  if (password.length < 8) return json({ error: "Password must be at least 8 characters." }, 400);
  const app = body.app === "inventory" ? APPS.inventory : body.app === "loyalty" ? APPS.loyalty : APPS.pos;
  if (!app.accepted.includes(body.agreed)) {
    return json({ error: "Please tick the box to agree to the Terms of Use and Privacy Policy. If it is already ticked, refresh the page and try again." }, 400);
  }

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const site = (Deno.env.get("SITE_URL") || "").replace(/\/$/, "");

  let userId: string | null = null;
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.data?.user) {
    userId = created.data.user.id;
  } else {
    // Email already exists: allowed only if that account has not paid for this app yet.
    const found = await admin.rpc("get_user_by_email", { p: email });
    const id = found.data as string | null;
    if (!id) return json({ error: created.error?.message || "Could not create the account." }, 400);
    const prof = await admin.from("profiles").select("paid, inv_paid, loy_paid").eq("user_id", id).maybeSingle();
    // Stop here if we cannot tell what was paid. Going on could reset a paying customer's password.
    if (prof.error) {
      console.error("Could not read profile", prof.error.message);
      return json({ error: "Could not check your account. Please try again." }, 500);
    }
    if ((prof.data as any)?.[app.col("paid")]) return json({ error: "This email already has an account. Please log in." }, 409);
    if (prof.data?.paid || prof.data?.inv_paid || prof.data?.loy_paid) {
      // They already paid for our other app. Never change that password: ask for it instead.
      const anon = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false } });
      const check = await anon.auth.signInWithPassword({ email, password });
      if (check.error) {
        return json({ error: "This email already has a NEXUSMEDIA account. Use the password of that account, or reset it with Forgot password." }, 401);
      }
      await anon.auth.signOut({ scope: "local" });
    } else {
      await admin.auth.admin.updateUserById(id, { password, email_confirm: true });
    }
    userId = id;
  }

  // One order per account. SikatPay returns the same pending link for the same order_id,
  // so pressing Sign up twice can never charge twice. After 1 hour a fresh link is made.
  const orderId = app.prefix + userId;
  const res = await fetch("https://payment.sikatpinoy.net/api/v1/payments", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + Deno.env.get("SIKATPAY_API_KEY")!,
    },
    body: JSON.stringify({
      amount: price(),
      order_id: orderId,
      description: app.description,
      success_url: site + app.path + "?paid=1",
      cancel_url: site + app.path,
    }),
  });
  const j = await res.json().catch(() => ({}));

  if (res.status === 409 && j?.error?.code === "order_already_paid") {
    return json({ error: "This account is already paid. Please wait a minute, then log in." }, 409);
  }
  const url = j?.checkout_url;
  const pid = j?.id;
  if (!url || !pid) {
    console.error("SikatPay create payment failed", res.status, j?.error);
    return json({ error: "Could not start the payment. Please try again." }, 502);
  }

  // Proof of agreement: which version of the terms, and when. Saved on every sign-up attempt,
  // so it always shows the version agreed to just before paying.
  const saved = await admin.from("profiles").upsert({
    user_id: userId,
    [app.col("checkout_id")]: pid,
    [app.col("terms_version")]: body.agreed,
    [app.col("terms_accepted_at")]: new Date().toISOString(),
    // For Meta Conversions API (sikatpay-webhook sends these with the Purchase so Meta can match the ad click).
    // Loyalty Cards: only from the 2026-12-28 terms, the first that mention Meta. Before that nothing is saved or sent.
    ...(app === APPS.loyalty && body.agreed < "loy-2026-12-28" ? {} : {
      meta_fbp: String(body.fbp || "").slice(0, 200) || null,
      meta_fbc: String(body.fbc || "").slice(0, 300) || null,
      meta_ip: (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || null,
      meta_ua: (req.headers.get("user-agent") || "").slice(0, 500) || null,
    }),
  });
  if (saved.error) {
    console.error("Could not save profile", saved.error.message);
    return json({ error: "Could not start the payment. Please try again." }, 500);
  }
  // eid: the browser pixel uses it as the Purchase eventID so Meta does not count the sale twice.
  return json({ url, eid: app.eid + userId });
});
