// Check My Parlay (client project aqjvsajxowtsogyzmrlu). Supabase Edge Function named: sikatpay-webhook
// SikatPay calls this after a payment. We check it is really SikatPay, then switch Standard or Pro on for the account
// and log the payment in cmp_payments (see checkmyparlay-tiers.sql).
// Deploy with "Verify JWT" OFF: SikatPay does not send a Supabase token.
//
// Secrets (Supabase > Edge Functions > Secrets):
//   SIKATPAY_WEBHOOK_SECRET  whsec_... shown when you add this webhook in SikatPay
//   SIKATPAY_ALLOW_TEST      "true" only while testing with the mk_test_ key; delete it when live
import { createClient } from "npm:@supabase/supabase-js@2.117.2";

// Order id prefix (set by the checkout function) -> what was bought and every price it has been sold for, in centavos.
const KINDS: Record<string, { kind: "pro" | "standard" | "upgrade"; prices: number[] }> = {
  "cmp-":  { kind: "pro", prices: [24900] },
  "cmps-": { kind: "standard", prices: [14900] },
  "cmpu-": { kind: "upgrade", prices: [10000] },
};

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
  if (event.type !== "payment.paid") return new Response("ok", { status: 200 }); // ping and other events

  const allowTest = Deno.env.get("SIKATPAY_ALLOW_TEST") === "true";
  if (!event.livemode && !allowTest) return new Response("test event ignored", { status: 200 });

  const pay = event.data || {};
  const orderId = String(pay.order_id || "");
  const prefix = Object.keys(KINDS).find((k) => orderId.startsWith(k));
  if (!prefix) return new Response("not ours", { status: 200 });
  const { kind, prices } = KINDS[prefix];
  const userId = orderId.slice(prefix.length);
  if (pay.status !== "paid" || !prices.includes(pay.amount) || pay.currency !== "PHP") {
    console.error("Payment does not match the price, not unlocking", orderId, pay.status, pay.amount);
    return new Response("amount mismatch", { status: 200 });
  }

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // The payment log: its primary key is the SikatPay payment id, so a retried webhook is counted once.
  const log = await admin.from("cmp_payments").upsert(
    { id: String(pay.id), user_id: userId, kind, amount: pay.amount },
    { onConflict: "id", ignoreDuplicates: true });
  if (log.error) console.error("Could not log payment", orderId, log.error.message);

  // Only ever switches features on, so a retried webhook changes nothing. pro_since / standard_since are stamped by triggers.
  // paid_amount is the account's total paid (Standard + upgrade = P249, the same as Pro).
  const cur = await admin.from("profiles").select("pro,standard,paid_amount").eq("id", userId).maybeSingle();
  if (cur.error) {
    console.error("Could not read profile", orderId, cur.error.message);
    return new Response("db error", { status: 500 }); // SikatPay will retry
  }
  const acc = cur.data;
  if (!acc) return new Response("no such account", { status: 200 });
  const already = kind === "standard" ? acc.standard || acc.pro : acc.pro;
  if (!already) {
    const change = kind === "standard" ? { standard: true } : { pro: true, standard: true };
    const total = kind === "upgrade" ? (acc.paid_amount || 0) + pay.amount : pay.amount;
    const { error } = await admin.from("profiles")
      .update({ ...change, checkout_id: pay.id, paid_amount: total })
      .eq("id", userId);
    if (error) {
      console.error("Could not switch the plan on", orderId, error.message);
      return new Response("db error", { status: 500 }); // SikatPay will retry
    }
  }
  return new Response("ok", { status: 200 });
});
