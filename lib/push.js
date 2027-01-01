// lib/push.js
//
// Rappel de série des défis du jour par notification (Web Push, sans service tiers).
// - L'abonnement est demandé seulement après un clic (« Me rappeler ma série »).
// - iPhone / iPad : uniquement quand le site est installé sur l'écran d'accueil (iOS 16.4+).
// - Le serveur (Edge Function daily-reminder, appelée chaque heure par pg_cron) envoie
//   au plus un rappel par jour, à 18h (Zurich), si la personne n'a pas encore joué
//   aujourd'hui et a joué dans les 7 derniers jours.

import { createClient } from '@/lib/supabase-client'

export const VAPID_PUBLIC_KEY = 'BLLTQF2rA12EN1WMehfWf10raW5nO-0L--qDW0z8JL-VwrfSUfiSu_JHmzLvBdu1JmGINbQ6BfGXZf1dIcDz-pQ'
const FLAG_KEY = 'kf-push-on'

function isIos() {
  const ua = navigator.userAgent
  return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}
function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
}

// 'ok' | 'ios-install' (iPhone pas installé) | 'unsupported' | 'denied'
export function pushAvailability() {
  if (typeof window === 'undefined') return 'unsupported'
  if (isIos() && !isStandalone()) return 'ios-install'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  return 'ok'
}

export function pushEnabledLocally() {
  try { return localStorage.getItem(FLAG_KEY) === '1' } catch { return false }
}

function toKey(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)))
}

async function registration() {
  const reg = await navigator.serviceWorker.getRegistration('/')
  return reg || navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
}

// Active le rappel. Renvoie true si l'abonnement est enregistré.
export async function enablePush({ locale, streak = 0, lastPlayed = null }) {
  if (pushAvailability() !== 'ok') return false
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return false
  const reg = await registration()
  await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(VAPID_PUBLIC_KEY) })
  const json = sub.toJSON()
  const { error } = await createClient().rpc('push_subscribe', {
    p_endpoint: json.endpoint, p_p256dh: json.keys.p256dh, p_auth: json.keys.auth,
    p_locale: locale === 'fr' ? 'fr' : 'en', p_streak: streak, p_last_played: lastPlayed,
  })
  if (error) return false
  try { localStorage.setItem(FLAG_KEY, '1') } catch { /* rien */ }
  return true
}

export async function disablePush() {
  try {
    const reg = await navigator.serviceWorker.getRegistration('/')
    const sub = await reg?.pushManager.getSubscription()
    if (sub) {
      await createClient().rpc('push_unsubscribe', { p_endpoint: sub.endpoint })
      await sub.unsubscribe()
    }
  } catch { /* rien */ }
  try { localStorage.removeItem(FLAG_KEY) } catch { /* rien */ }
}

// Signale au serveur qu'un défi du jour est joué (le rappel de ce soir est annulé).
export async function markPlayedForPush({ day, streak, locale }) {
  if (typeof window === 'undefined' || !pushEnabledLocally()) return
  try {
    const reg = await navigator.serviceWorker.getRegistration('/')
    const sub = await reg?.pushManager.getSubscription()
    if (!sub) return
    await createClient().rpc('push_mark_played', { p_endpoint: sub.endpoint, p_day: day, p_streak: streak, p_locale: locale === 'fr' ? 'fr' : 'en' })
  } catch { /* le jeu continue sans rappel */ }
}
