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

export function writeDaily(store, key, day) {
  if (typeof window === 'undefined') return
  try {
    const days = readDaily(store)
    days[key] = day
    const keys = Object.keys(days).sort()
    for (const k of keys.slice(0, Math.max(0, keys.length - 400))) delete days[k]
    window.localStorage.setItem(store, JSON.stringify({ days }))
  } catch { /* mode privé ou quota : la partie reste jouable, sans mémoire */ }
}

// État des 3 défis pour un jour : { flagcross, flag, camembert } avec { started, done, won }
export function challengesStatus(key) {
  const fc = readDaily(FC_STORE)[key]
  const cam = readDaily(CAM_STORE)[key]
  const flag = readDailyFlag().days?.[key]
  return {
    flagcross: { started: !!fc && Object.keys(fc.placed || {}).length > 0, done: !!fc?.done, won: !!fc?.done, late: !!fc?.late },
    flag: { started: !!flag && (flag.guesses || []).length > 0, done: !!flag?.done, won: !!flag?.won, late: !!flag?.late },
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
