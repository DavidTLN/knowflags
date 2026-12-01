// lib/authTrack.js
//
// La connexion Google / GitHub sort du site puis y revient : l'evenement ne peut
// pas etre pousse au clic (rien n'est encore reussi). On pose un marqueur avant
// la redirection ; AnalyticsPageView le lit au retour, une fois la session
// etablie, et pousse sign_up (compte cree a l'instant) ou login.

const KEY = 'kf_auth_intent'

export function markAuthIntent(method) {
  try { window.sessionStorage.setItem(KEY, JSON.stringify({ method, at: Date.now() })) } catch { /* ignore */ }
}

export function consumeAuthIntent() {
  try {
    const raw = window.sessionStorage.getItem(KEY)
    if (!raw) return null
    window.sessionStorage.removeItem(KEY)
    const data = JSON.parse(raw)
    // Un marqueur de plus de 15 minutes n'a plus de sens (retour abandonne).
    if (!data?.method || Date.now() - (data.at || 0) > 15 * 60 * 1000) return null
    return data
  } catch { return null }
}
