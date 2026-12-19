// Check My Parlay (client project aqjvsajxowtsogyzmrlu). Supabase Edge Function named: checkout
// Starts a SikatPay payment for the signed-in user. Body: {"plan": "standard" | "pro"} (no body = pro).
//   Standard P149, Pro P249, and Pro for someone who already has Standard is a P100 upgrade.
// Deploy with "Verify JWT" OFF (the new-key projects reject user tokens there); the code checks the session token itself.
//
// Secrets (Supabase > Edge Functions > Secrets):
//   SIKATPAY_API_KEY  mk_test_... while testing, mk_... (live) when going live
import { createClient } from "npm:@supabase/supabase-js@2.117.2";

// Prices in centavos. They live here on the server; the browser only says which plan.
// Each kind has its own order id prefix, which sikatpay-webhook reads back: cmp- (Pro), cmps- (Standard), cmpu- (upgrade).
const PLANS = {
  pro:      { price: 24900, prefix: "cmp-",  name: "Check My Parlay Pro - one-time" },
  standard: { price: 14900, prefix: "cmps-", name: "Check My Parlay Standard - one-time" },
  upgrade:  { price: 10000, prefix: "cmpu-", name: "Check My Parlay Standard to Pro upgrade - one-time" },
} as const;
const SITE = "https://checkmyparlay.com";

const cors = {
  "Access-Control-Allow-Origin": SITE,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u } = await admin.auth.getUser(token);
  const user = u?.user;
  if (!user) return json({ error: "Please sign in again." }, 401);

  const body = await req.json().catch(() => ({}));
  const want = body?.plan === "standard" ? "standard" : "pro";
  const prof = await admin.from("profiles").select("pro,standard").eq("id", user.id).maybeSingle();
  if (prof.data?.pro) return json({ error: "Pro is already on for this account." }, 409);
  if (want === "standard" && prof.data?.standard) return json({ error: "Standard is already on for this account." }, 409);
  const kind = want === "pro" && prof.data?.standard ? "upgrade" : want;
  const plan = PLANS[kind];

  // One order per account: SikatPay returns the same pending link for the same order_id,
  // so tapping the button twice can never charge twice.
  const res = await fetch("https://payment.sikatpinoy.net/api/v1/payments", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + Deno.env.get("SIKATPAY_API_KEY")! },
    body: JSON.stringify({
      amount: plan.price,
      order_id: plan.prefix + user.id,
      description: plan.name,
      success_url: SITE + "/?paid=" + (kind === "standard" ? "standard" : "pro"),
      cancel_url: SITE + "/",
    }),
  });
  const j = await res.json().catch(() => ({}));
  if (res.status === 409 && j?.error?.code === "order_already_paid") {
    return json({ error: "This is already paid. It switches on in a minute." }, 409);
  }
  if (!j?.checkout_url || !j?.id) {
    console.error("SikatPay create payment failed", res.status, j?.error);
    return json({ error: "Could not start the payment. Please try again." }, 502);
  }
  await admin.from("profiles").update({ checkout_id: j.id }).eq("id", user.id);
  return json({ url: j.checkout_url });
});
