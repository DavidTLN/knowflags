// daily-reminder: streak reminder for the daily challenges (Web Push).
// Called every hour by pg_cron (header x-cron-secret). Sends only at 18:00 Zurich
// time, at most once a day, to subscriptions that played in the last 7 days but
// not yet today. Expired subscriptions (404 / 410) are deleted.
import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from "npm:@supabase/supabase-js@2"
import webpush from "npm:web-push@3.6.7"

const SEND_HOUR = 18
const TZ = "Europe/Zurich"

function zurichParts(d = new Date()) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(d)
  const g = (t: string) => p.find((x) => x.type === t)?.value || ""
  return { day: `${g("year")}-${g("month")}-${g("day")}`, hour: Number(g("hour")) }
}
const shift = (key: string, n: number) => new Date(Date.parse(key + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10)

function message(locale: string, streak: number, playedYesterday: boolean) {
  const fr = locale === "fr"
  const alive = playedYesterday && streak >= 2
  return {
    title: alive ? (fr ? `Ta série de ${streak} jours t'attend` : `Your ${streak}-day streak is waiting`) : (fr ? "Les défis du jour sont prêts" : "Today's challenges are ready"),
    body: alive
      ? (fr ? "Joue un défi avant minuit pour la garder | 3 défis du jour" : "Play one challenge before midnight to keep it | 3 daily challenges")
      : (fr ? "Drapeaux croisés, Drapeau du jour et Camembert du jour" : "Flag Crossword, Flag of the day and Camembert of the day"),
    url: `/${fr ? "fr" : "en"}/games/today`,
  }
}

Deno.serve(async (req) => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } })
  const { data: cfg, error: cfgErr } = await sb.rpc("push_worker_config")
  if (cfgErr || !cfg) return new Response("config error", { status: 500 })
  if (req.headers.get("x-cron-secret") !== cfg.cron_secret) return new Response("forbidden", { status: 403 })

  const url = new URL(req.url)
  const force = url.searchParams.get("force") === "1"
  const only = url.searchParams.get("endpoint_id")
  const { day: today, hour } = zurichParts()
  if (!force && hour !== SEND_HOUR) return Response.json({ skipped: true, hour })

  webpush.setVapidDetails("mailto:knowflags.team@gmail.com", cfg.vapid_public, cfg.vapid_private)

  let q = sb.from("push_subscriptions").select("id, endpoint, p256dh, auth, locale, streak, last_played_day, last_notified_day")
  if (only) q = q.eq("id", Number(only))
  else q = q.gte("last_played_day", shift(today, -7)).lt("last_played_day", today).or(`last_notified_day.is.null,last_notified_day.lt.${today}`)
  const { data: subs, error } = await q.limit(5000)
  if (error) return new Response(error.message, { status: 500 })

  let sent = 0, removed = 0, failed = 0
  for (const s of subs || []) {
    const m = message(s.locale, s.streak, s.last_played_day === shift(today, -1))
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ ...m, tag: "kf-daily-" + today }), { TTL: 6 * 3600, urgency: "normal" })
      sent++
      await sb.from("push_subscriptions").update({ last_notified_day: today }).eq("id", s.id)
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode
      if (code === 404 || code === 410) { removed++; await sb.from("push_subscriptions").delete().eq("id", s.id) }
      else failed++
    }
  }
  return Response.json({ today, candidates: subs?.length || 0, sent, removed, failed })
})
