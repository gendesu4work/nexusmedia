// Supabase Edge Function named: sikatpay-webhook
// SikatPay calls this after a payment. We check it is really SikatPay, then switch the account on.
// Deploy it with "Verify JWT" turned OFF, because SikatPay does not send a Supabase token.
//
// Secrets (Supabase > Edge Functions > Secrets):
//   SIKATPAY_WEBHOOK_SECRET  whsec_... shown when you add this webhook in SikatPay
//   SIKATPAY_ALLOW_TEST      "true" only while testing with the mk_test_ key; delete it when live
import { createClient } from "npm:@supabase/supabase-js@2.117.2";

// Every price the signup function has charged: P399 (regular), P199 (sale
// until 28 Feb 2027) and P99 (the old price), so any checkout already started still unlocks.
const PRICES = [39900, 19900, 9900];

const enc = new TextEncoder();
async function hmac(secret: string, msg: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("method not allowed", { status: 405 });

  // X-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.rawbody">
  const raw = await req.text();
  const p: Record<string, string> = {};
  (req.headers.get("x-signature") || "").split(",").forEach((x) => {
    const i = x.indexOf("=");
    if (i > 0) p[x.slice(0, i).trim()] = x.slice(i + 1).trim();
  });
  if (!p.t || !p.v1) return new Response("no signature", { status: 401 });
  if (Math.abs(Date.now() / 1000 - Number(p.t)) > 300) return new Response("too old", { status: 401 });
  const expected = await hmac(Deno.env.get("SIKATPAY_WEBHOOK_SECRET")!, `${p.t}.${raw}`);
  if (!same(expected, p.v1)) return new Response("bad signature", { status: 401 });

  let event: any;
  try { event = JSON.parse(raw); } catch { return new Response("bad json", { status: 400 }); }

  // "ping" and any future event types: just say OK.
  if (event.type !== "payment.paid") return new Response("ok", { status: 200 });

  const allowTest = Deno.env.get("SIKATPAY_ALLOW_TEST") === "true";
  if (!event.livemode && !allowTest) return new Response("test event ignored", { status: 200 });

  const pay = event.data || {};
  const orderId = String(pay.order_id || "");
  // "calc-<user>" is the POS, "inv-<user>" the Inventory System, "loy-<user>" Loyalty Cards (see signup).
  const kind = orderId.startsWith("inv-") ? "inv" : orderId.startsWith("loy-") ? "loy" : orderId.startsWith("calc-") ? "calc" : "";
  if (!kind) return new Response("not ours", { status: 200 });
  const userId = orderId.slice(kind.length + 1);
  const pre = kind === "calc" ? "" : kind + "_";

  if (pay.status !== "paid" || !PRICES.includes(pay.amount) || pay.currency !== "PHP") {
    console.error("SikatPay payment does not match the price, not unlocking", orderId, pay.status, pay.amount);
    return new Response("amount mismatch", { status: 200 });
  }

  // Only flips unpaid -> paid, so a retried webhook changes nothing.
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: rows, error } = await admin.from("profiles")
    .update({ [pre + "paid"]: true, [pre + "paid_at"]: new Date().toISOString(), [pre + "checkout_id"]: pay.id })
    .eq("user_id", userId)
    .eq(pre + "paid", false)
    .select("user_id, terms_version:" + pre + "terms_version, meta_fbp, meta_fbc, meta_ip, meta_ua");
  if (error) {
    console.error("Could not mark paid", orderId, error.message);
    return new Response("db error", { status: 500 }); // SikatPay will retry
  }
  // Tell Meta about the sale once, only when this call is the one that unlocked it.
  // A failure here never blocks the unlock.
  // Loyalty Cards: only for cafes that agreed to the 2026-12-28 terms, the first that mention Meta.
  const mayShare = kind !== "loy" || (rows?.[0]?.terms_version || "") >= "loy-2026-12-28";
  if (mayShare && rows && rows.length === 1 && (event.livemode || Deno.env.get("META_TEST_EVENT_CODE"))) {
    try { await sendMetaPurchase(admin, rows[0], pay.amount, kind); }
    catch (e) { console.error("Meta Conversions API failed", orderId, String(e)); }
  }
  return new Response("ok", { status: 200 });
});

// ---------- Meta Conversions API: report the sale to Meta ----------
// Secrets: META_CAPI_TOKEN (from Events Manager > pixel > Settings > Conversions API > Generate access token).
// Optional: META_TEST_EVENT_CODE (e.g. TEST12345) to see events under Events Manager > Test events; delete it after testing.
// The event_id matches the browser pixel's Purchase eventID ("purchase-<user id>", "purchase-inv-<user id>" for the Inventory System,
// "purchase-loy-<user id>" for Loyalty Cards), so Meta counts the sale once.
const PIXEL_ID = "1068020629590907";
// Terms version from which the privacy policy says a hashed email is shared with Meta.
const EMAIL_SHARE_FROM = "2026-12-14";

async function sha256(s: string) {
  const d = await crypto.subtle.digest("SHA-256", enc.encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const APP_PATH: Record<string, string> = { calc: "pos/", inv: "inventory/", loy: "loyalty/" };
async function sendMetaPurchase(admin: any, row: any, amount: number, kind: string) {
  const token = Deno.env.get("META_CAPI_TOKEN");
  if (!token) return;
  const user_data: Record<string, unknown> = { external_id: [await sha256(row.user_id)] };
  if (row.meta_fbp) user_data.fbp = row.meta_fbp;
  if (row.meta_fbc) user_data.fbc = row.meta_fbc;
  if (row.meta_ip) user_data.client_ip_address = row.meta_ip;
  if (row.meta_ua) user_data.client_user_agent = row.meta_ua;
  if ((row.terms_version || "").replace(/^(inv|loy)-/, "") >= EMAIL_SHARE_FROM) {
    const u = await admin.auth.admin.getUserById(row.user_id);
    const email = u.data?.user?.email?.trim().toLowerCase();
    if (email) user_data.em = [await sha256(email)];
  }
  const body: Record<string, unknown> = {
    data: [{
      event_name: "Purchase",
      event_time: Math.floor(Date.now() / 1000),
      event_id: (kind === "calc" ? "purchase-" : "purchase-" + kind + "-") + row.user_id,
      action_source: "website",
      event_source_url: "https://nexusmediaph.com/" + APP_PATH[kind],
      user_data,
      custom_data: { value: amount / 100, currency: "PHP" },
    }],
  };
  const test = Deno.env.get("META_TEST_EVENT_CODE");
  if (test) body.test_event_code = test;
  const res = await fetch(`https://graph.facebook.com/v26.0/${PIXEL_ID}/events?access_token=${encodeURIComponent(token)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    console.error("Meta Conversions API error", res.status, (await res.text()).slice(0, 300));
    return;
  }
  // Sent: keep no more than we need. Erase the IP, browser and cookie details.
  await admin.from("profiles")
    .update({ meta_fbp: null, meta_fbc: null, meta_ip: null, meta_ua: null })
    .eq("user_id", row.user_id);
}
