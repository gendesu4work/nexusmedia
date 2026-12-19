// Check My Parlay (client project aqjvsajxowtsogyzmrlu). Supabase Edge Function named: chat-bot
// Posts one NBA stats message to Live Chat. No AI and no tokens: it fills in message templates with
// real numbers from ESPN's free public scoreboard (the same feed the app uses).
// Called every 10 minutes by the pg_cron job in checkmyparlay-chat.sql.
//
// Deploy with "Verify JWT" OFF. It needs no secrets. Anyone calling it can only make it post a stats
// message, and never more than once every 9 minutes (checked against the database), so it can't be used to spam.
import { createClient } from "npm:@supabase/supabase-js@2.117.2";

const ESPN = "https://site.web.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard";
const MIN_GAP_MS = 9 * 60 * 1000;

// The bots. The app shows a BOT badge on every one of them, so nobody mistakes them for real fans.
const BOT = { live: "LiveScoreBot", hoops: "HoopsBot", tip: "TipOffBot", shot: "ShotChartBot" } as const;

type Msg = { name: string; body: string; weight: number };

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

// ESPN's game day is US Eastern time.
function etDate(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 864e5);
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return p.replaceAll("-", "");
}
const tipTime = (iso: string) => {
  const d = new Date(iso);
  const f = (tz: string) => new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(d);
  return `${f("America/New_York")} ET / ${f("Asia/Manila")} PH`;
};

async function scoreboard(date: string) {
  const r = await fetch(`${ESPN}?dates=${date}`, { headers: { "User-Agent": "Mozilla/5.0 (CheckMyParlay chat bot)" } });
  if (!r.ok) return [];
  return (await r.json()).events || [];
}

// deno-lint-ignore no-explicit-any
function messagesFor(g: any): Msg[] {
  const c = g.competitions?.[0];
  const teams = c?.competitors || [];
  if (teams.length !== 2) return [];
  const st = g.status?.type?.state;
  const away = teams.find((t: any) => t.homeAway === "away") || teams[0];
  const home = teams.find((t: any) => t.homeAway === "home") || teams[1];
  const ab = (t: any) => t.team?.abbreviation || "";
  const nm = (t: any) => t.team?.shortDisplayName || ab(t);
  const rec = (t: any, i = 0) => t.records?.[i]?.summary || "";
  const lead = (t: any, k: string) => t.leaders?.find((l: any) => l.name === k)?.leaders?.[0];
  const stat = (t: any, k: string) => t.statistics?.find((s: any) => s.name === k)?.displayValue;
  const who = (l: any) => l?.athlete?.displayName || l?.athlete?.shortName || "";
  const out: Msg[] = [];

  if (st === "pre") {
    const t = tipTime(g.date);
    out.push({ name: BOT.tip, weight: 2, body: `⏰ Tonight: ${nm(away)} (${rec(away)}) at ${nm(home)} (${rec(home)}). Tip-off ${t}.` });
    if (rec(home, 1)) out.push({ name: BOT.tip, weight: 1, body: `🏠 ${nm(home)} are ${rec(home, 1)} at home this season. ${nm(away)} come in ${rec(away, 2) || rec(away)} on the road. Tip-off ${t}.` });
    out.push({ name: BOT.tip, weight: 1, body: `💬 ${ab(away)} vs ${ab(home)} later (${t}). Who wins this one?` });
  } else if (st === "in") {
    const detail = g.status?.type?.shortDetail || "live";
    const leader = [lead(away, "rating"), lead(home, "rating")].filter(Boolean)
      .sort((a: any, b: any) => parseInt(b.displayValue) - parseInt(a.displayValue))[0];
    out.push({ name: BOT.live, weight: 6, body: `📺 LIVE ${ab(away)} ${away.score} – ${home.score} ${ab(home)} (${detail})${leader ? `. ${who(leader)} has ${leader.displayValue} so far.` : "."}` });
  } else if (st === "post") {
    const [win, lose] = Number(away.score) > Number(home.score) ? [away, home] : [home, away];
    const score = `${win.score}-${lose.score}`;
    for (const t of [win, lose]) {
      const r = lead(t, "rating");
      if (r) out.push({ name: BOT.hoops, weight: t === win ? 3 : 2, body: t === win
        ? `🔥 ${who(r)} put up ${r.displayValue} in the ${nm(win)}' ${score} win over the ${nm(lose)}.`
        : `📉 ${who(r)} had ${r.displayValue} for the ${nm(lose)}, but they fell ${score} to the ${nm(win)}.` });
      const rb = lead(t, "rebounds");
      if (rb && Number(rb.value) >= 12) out.push({ name: BOT.hoops, weight: 1, body: `🧱 ${who(rb)} grabbed ${rb.displayValue} rebounds for the ${nm(t)} vs ${ab(t === win ? lose : win)}.` });
      const as = lead(t, "assists");
      if (as && Number(as.value) >= 10) out.push({ name: BOT.hoops, weight: 1, body: `🎯 ${who(as)} dished ${as.displayValue} assists for the ${nm(t)} vs ${ab(t === win ? lose : win)}.` });
      const m = stat(t, "threePointFieldGoalsMade"), a = stat(t, "threePointFieldGoalsAttempted"), fg = stat(t, "fieldGoalPct");
      if (m && a) out.push({ name: BOT.shot, weight: 1, body: `📊 The ${nm(t)} went ${m}/${a} from three${fg ? ` and shot ${fg}% from the field` : ""} vs ${ab(t === win ? lose : win)}.` });
    }
    if (rec(win)) out.push({ name: BOT.hoops, weight: 1, body: `📈 With that win the ${nm(win)} are now ${rec(win)}. The ${nm(lose)} drop to ${rec(lose)}.` });
  }
  return out;
}

Deno.serve(async () => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const { data: recent, error } = await db.from("chat_messages").select("body,created_at,is_bot")
    .eq("is_bot", true).order("created_at", { ascending: false }).limit(80);
  if (error) return json({ error: error.message }, 500);
  if (recent?.[0] && Date.now() - Date.parse(recent[0].created_at) < MIN_GAP_MS) return json({ skipped: "too soon" });
  const said = new Set((recent || []).map((r) => r.body));

  const [today, yesterday] = await Promise.all([scoreboard(etDate(0)), scoreboard(etDate(-1))]);
  // Yesterday only for finished games (recaps); today for everything.
  const games = [...today, ...yesterday.filter((g: any) => g.status?.type?.state === "post")];
  const all = games.flatMap(messagesFor);
  // A live score line changes as the game goes on, so it only repeats when the score is the same.
  const fresh = all.filter((m) => !said.has(m.body));
  if (!fresh.length) return json({ skipped: "nothing new to say" });

  // Weighted random pick: live scores first, then recaps, then previews.
  const total = fresh.reduce((s, m) => s + m.weight, 0);
  let r = Math.random() * total, msg = fresh[0];
  for (const m of fresh) { if ((r -= m.weight) <= 0) { msg = m; break; } }

  const ins = await db.from("chat_messages").insert({ user_name: msg.name, body: msg.body, is_bot: true });
  if (ins.error) return json({ error: ins.error.message }, 500);
  return json({ posted: msg });
});
