// lib/dailyChallenges.js
//
// Défis du jour : FlagCross du jour, Drapeau du jour et Camembert du jour.
// Un jour = une date du calendrier de Zurich (voir lib/dailyFlag.js).
// La progression de FlagCross du jour et du Camembert du jour est gardée dans le
// navigateur, sous la même forme que le Drapeau du jour : { days: { 'YYYY-MM-DD': {...} } }.

import { readLocal as readDailyFlag, shiftDayKey, isPlayableDay, zurichDayKey, DAILY_EPOCH } from '@/lib/dailyFlag'

export const CHALLENGES_EPOCH = DAILY_EPOCH     // même numérotation que le Drapeau du jour
export const FC_STORE = 'kf-flagcross-daily-v1'
export const CAM_STORE = 'kf-camembert-daily-v1'

const toUtc = (key) => { const [y, m, d] = key.split('-').map(Number); return Date.UTC(y, m - 1, d) }
export const dailyNumber = (key) => Math.max(1, Math.round((toUtc(key) - toUtc(CHALLENGES_EPOCH)) / 86400000) + 1)

// Jour demandé dans l'adresse (?day=YYYY-MM-DD, archives), sinon aujourd'hui
export function dayFromUrl() {
  const today = zurichDayKey()
  if (typeof window === 'undefined') return today
  const d = new URLSearchParams(window.location.search).get('day')
  return isPlayableDay(d, today) ? d : today
}

export function readDaily(store) {
  if (typeof window === 'undefined') return {}
  try {
    const data = JSON.parse(window.localStorage.getItem(store) || '{}')
    return data && typeof data.days === 'object' ? data.days : {}
  } catch { return {} }
}

// opts.silent : écriture venant du serveur (sync), sans renvoi ni rappel
export function writeDaily(store, key, day, opts = {}) {
  if (typeof window === 'undefined') return
  try {
    const days = readDaily(store)
    days[key] = day
    const keys = Object.keys(days).sort()
    for (const k of keys.slice(0, Math.max(0, keys.length - 400))) delete days[k]
    window.localStorage.setItem(store, JSON.stringify({ days }))
  } catch { /* mode privé ou quota : la partie reste jouable, sans mémoire */ }
  if (!opts.silent && day?.done) import('@/lib/dailySync').then(m => m.afterDailySave(store, key, day)).catch(() => {})
}

// Résultats du Drapeau du jour gardés en base pour un membre (copie faite par lib/dailySync.js)
export const REMOTE_FLAG_STORE = 'kf-daily-remote-v1'
export function readRemoteFlag() {
  if (typeof window === 'undefined') return {}
  try { return JSON.parse(window.localStorage.getItem(REMOTE_FLAG_STORE) || '{}').days || {} } catch { return {} }
}

// État des 3 défis pour un jour : { flagcross, flag, camembert } avec { started, done, won }
export function challengesStatus(key) {
  const fc = readDaily(FC_STORE)[key]
  const cam = readDaily(CAM_STORE)[key]
  const localFlag = readDailyFlag().days?.[key]
  const flag = localFlag?.done ? localFlag : (readRemoteFlag()[key] || localFlag)
  return {
    flagcross: { started: !!fc && Object.keys(fc.placed || {}).length > 0, done: !!fc?.done, won: !!fc?.done, late: !!fc?.late },
    flag: { started: !!flag && (flag.done || (flag.guesses || []).length > 0), done: !!flag?.done, won: !!flag?.won, late: !!flag?.late },
    camembert: { started: !!cam && (cam.guesses || []).length > 0, done: !!cam?.done, won: !!cam?.won, late: !!cam?.late },
  }
}

export const doneCount = (s) => ['flagcross', 'flag', 'camembert'].filter(k => s[k].done).length

// Série : jours consécutifs avec au moins un défi terminé le jour même (les jours
// rattrapés depuis le calendrier ne comptent pas), jusqu'à aujourd'hui (ou hier)
const onTime = (s) => ['flagcross', 'flag', 'camembert'].filter(k => s[k].done && !s[k].late).length
export function challengesStreak(todayKey) {
  let cursor = onTime(challengesStatus(todayKey)) ? todayKey : shiftDayKey(todayKey, -1)
  let n = 0
  while (n < 400 && onTime(challengesStatus(cursor)) > 0) { n++; cursor = shiftDayKey(cursor, -1) }
  return n
}

// Texte partagé des 3 défis du jour, sans rien dévoiler (façon Wordle)
const FC_SQ = (p) => ((p?.tries || 1) <= 1 && !p?.hint ? '🟩' : (p?.tries || 1) <= 2 ? '🟧' : '🟥')
export function challengesShareText(key, locale) {
  const fr = locale === 'fr'
  const fc = readDaily(FC_STORE)[key]
  const cam = readDaily(CAM_STORE)[key]
  const s = challengesStatus(key)
  const localFlag = readDailyFlag().days?.[key]
  const lines = [`Knowflags #${dailyNumber(key)} | ${fr ? 'Défis du jour' : 'Daily challenges'} ${doneCount(s)}/3`]
  if (fc?.done) {
    const sq = Object.values(fc.placed || {}).map(FC_SQ)
    const first = sq.filter(x => x === '🟩').length
    lines.push(`${fr ? 'Drapeaux croisés' : 'Flag Crossword'} ${first}/${sq.length} ${sq.slice(0, 18).join('')}`)
  }
  if (s.flag.done) {
    const n = localFlag?.guesses?.length || readRemoteFlag()[key]?.guesses || 0
    const row = s.flag.won ? '🟥'.repeat(Math.max(0, n - 1)) + '🟩' : '🟥'.repeat(5)
    lines.push(`${fr ? 'Drapeau du jour' : 'Flag of the day'} ${s.flag.won ? `${n}/5` : 'X/5'} ${row}`)
  }
  if (cam?.done) {
    const wrong = (cam.guesses || []).filter(g => !g.twin).length - (cam.won ? 1 : 0)
    const row = cam.won ? '🟥'.repeat(Math.max(0, wrong)) + '🟩' : '🟥'.repeat(5)
    lines.push(`Camembert ${cam.won ? `${wrong + 1}/5` : 'X/5'} ${row}`)
  }
  const streak = challengesStreak(zurichDayKey())
  if (streak > 1) lines.push(`${fr ? 'Série' : 'Streak'} ${streak} ${fr ? 'jours' : 'days'}`)
  lines.push(`https://knowflags.com/${fr ? 'fr' : 'en'}/games/today`)
  return lines.join('\n')
}
