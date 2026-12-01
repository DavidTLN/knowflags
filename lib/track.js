// lib/track.js
//
// Point d'entree unique du tracking. Tout passe par track(event, params) : un
// push dans window.dataLayer, lu ensuite par GTM (declencheurs Custom Event
// "CE - <event>"). Voir le plan de mesure KnowFlags (GTM + GA4 + dataLayer).
//
// Regles :
//  - noms d'evenements et de parametres en snake_case ;
//  - des identifiants stables (slug, code ISO minuscule), jamais de libelles ;
//  - aucune donnee personnelle ;
//  - jamais de cle "page_*" dans un evenement : ce prefixe est reserve au
//    contexte de page, que le dataLayer garde en memoire d'une page a l'autre.

export function track(event, params = {}) {
  if (typeof window === 'undefined') return
  try {
    window.dataLayer = window.dataLayer || []
    window.dataLayer.push({ event, ...params })
  } catch { /* le tracking ne doit jamais casser l'application */ }
}

// Garde-fou contre les doubles envois (Strict Mode, re-rendus) : renvoie true
// la premiere fois pour une cle donnee dans la fenetre de temps, false ensuite.
const seen = new Map()
export function once(key, windowMs = 1500) {
  const now = Date.now()
  const last = seen.get(key)
  if (last && now - last < windowMs) return false
  seen.set(key, now)
  return true
}

// Passe un identifiant par un nettoyage commun : minuscules, 100 caracteres max.
export function cleanId(value) {
  if (value === undefined || value === null || value === '') return null
  return String(value).trim().toLowerCase().slice(0, 100)
}
