// lib/dailySync.js
//
// Garde la série des défis du jour sur tous les appareils d'un membre.
// - Drapeaux croisés du jour et Camembert du jour : l'état d'une partie terminée est
//   copié dans public.daily_challenge_state (une ligne par membre, jeu et jour).
// - Drapeau du jour : déjà en base (daily_flag_results, géré par DailyFlag.js) ; on
//   garde ici une copie légère des résultats (kf-daily-remote-v1) pour le hub, la
//   carte de la home et la série.
// - syncDaily() : au chargement et à la connexion, récupère les 60 derniers jours,
//   complète le navigateur, envoie les parties faites en visiteur, puis émet
//   l'événement « kf:daily-sync » pour que les écrans se relisent.

import { createClient } from '@/lib/supabase-client'
import { zurichDayKey, shiftDayKey } from '@/lib/dailyFlag'
import { readDaily, writeDaily, challengesStreak, FC_STORE, CAM_STORE, REMOTE_FLAG_STORE as REMOTE_FLAG } from '@/lib/dailyChallenges'
import { markPlayedForPush } from '@/lib/push'

const THROTTLE_KEY = 'kf-daily-sync-at'
const GAMES = [['flagcross', FC_STORE], ['camembert', CAM_STORE]]
const gameOf = (store) => (store === FC_STORE ? 'flagcross' : store === CAM_STORE ? 'camembert' : null)
const pageLocale = () => (typeof window !== 'undefined' && window.location.pathname.startsWith('/fr') ? 'fr' : 'en')

async function currentUser(sb) {
  const { data } = await sb.auth.getSession()
  return data?.session?.user || null
}

// Appelé après chaque sauvegarde d'une partie FlagCross / Camembert du jour
export async function afterDailySave(store, key, day) {
  if (!day?.done) return
  const game = gameOf(store)
  try {
    const sb = createClient()
    const user = await currentUser(sb)
    if (user && game) {
      await sb.from('daily_challenge_state').upsert({
        user_id: user.id, game, day: key, state: day, done: true, late: !!day.late, updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id,game,day' })
    }
  } catch { /* hors ligne : la partie reste dans le navigateur, envoyée au prochain sync */ }
  if (!day.late) markPlayedForPush({ day: key, streak: challengesStreak(zurichDayKey()), locale: pageLocale() })
}

// Appelé après chaque sauvegarde du Drapeau du jour (la base est gérée par DailyFlag.js)
export function afterFlagSave(key, day) {
  if (!day?.done || day.late) return
  markPlayedForPush({ day: key, streak: challengesStreak(zurichDayKey()), locale: pageLocale() })
}

export async function syncDaily({ force = false } = {}) {
  if (typeof window === 'undefined') return
  try {
    const last = Number(sessionStorage.getItem(THROTTLE_KEY) || 0)
    if (!force && Date.now() - last < 10 * 60 * 1000) return
  } catch { /* rien */ }
  const sb = createClient()
  const user = await currentUser(sb).catch(() => null)
  if (!user) return
  try { sessionStorage.setItem(THROTTLE_KEY, String(Date.now())) } catch { /* rien */ }

  const from = shiftDayKey(zurichDayKey(), -60)
  try {
    const { data: rows } = await sb.from('daily_challenge_state')
      .select('game, day, state').eq('user_id', user.id).gte('day', from)
    const onServer = new Set((rows || []).map(r => `${r.game}|${r.day}`))
    let changed = false

    // 1. Serveur vers navigateur : les parties terminées sur un autre appareil
    for (const r of rows || []) {
      const store = r.game === 'flagcross' ? FC_STORE : CAM_STORE
      const local = readDaily(store)[r.day]
      if (!local?.done && r.state?.done) { writeDaily(store, r.day, r.state, { silent: true }); changed = true }
    }

    // 2. Navigateur vers serveur : les parties faites avant de se connecter
    const upload = []
    for (const [game, store] of GAMES) {
      for (const [day, st] of Object.entries(readDaily(store))) {
        if (day >= from && st?.done && !onServer.has(`${game}|${day}`)) {
          upload.push({ user_id: user.id, game, day, state: st, done: true, late: !!st.late, updated_at: new Date().toISOString() })
        }
      }
    }
    if (upload.length) await sb.from('daily_challenge_state').upsert(upload, { onConflict: 'user_id,game,day' })

    // 3. Drapeau du jour : copie légère des résultats en base
    const { data: flags } = await sb.from('daily_flag_results')
      .select('day, guesses, won, late').eq('user_id', user.id).gte('day', from)
    const days = {}
    for (const f of flags || []) days[f.day] = { done: true, won: !!f.won, late: !!f.late, guesses: f.guesses }
    const before = window.localStorage.getItem(REMOTE_FLAG)
    const after = JSON.stringify({ days })
    if (before !== after) { window.localStorage.setItem(REMOTE_FLAG, after); changed = true }

    if (changed) window.dispatchEvent(new Event('kf:daily-sync'))
  } catch { /* hors ligne ou table absente : on réessaiera au prochain chargement */ }
}
