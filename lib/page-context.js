// lib/page-context.js
//
// Contexte de page envoye avec chaque page_view. Les cles portent le prefixe
// page_ (sauf ui_locale et user_status) pour qu'un evenement ne l'ecrase jamais.

const LOCALES = ['en', 'fr']

export function stripLocale(pathname = '/') {
  const parts = pathname.split('/').filter(Boolean)
  if (LOCALES.includes(parts[0])) parts.shift()
  return parts
}

// Renvoie { page_type, content_id } d'apres l'URL. content_id : identifiant de
// l'entite principale (code ISO, slug d'article, jeu, sujet de forum) ou null.
export function getPageType(pathname) {
  const p = stripLocale(pathname)
  const [a, b, c] = p
  if (!a) return { type: 'home', id: null }
  if (a === 'countries') return b ? { type: 'country_detail', id: b.toLowerCase() } : { type: 'countries_list', id: null }
  if (a === 'continents') return { type: 'continent', id: b || null }
  if (a === 'games') {
    if (!b) return { type: 'games_hub', id: null }
    if (b === 'leaderboard') return { type: 'leaderboard', id: null }
    return { type: 'game', id: b }
  }
  if (a === 'leaderboard') return { type: 'leaderboard', id: null }
  if (a === 'forum') {
    if (!b) return { type: 'forum_home', id: null }
    if (b === 'u') return { type: 'forum_member', id: c || null }
    if (!c) return { type: 'forum_category', id: b }
    if (c === 'new') return { type: 'forum_new_topic', id: b }
    return { type: 'forum_topic', id: c }
  }
  if (a === 'blog') return b ? { type: 'blog_article', id: b } : { type: 'blog_list', id: null }
  if (a === 'profile') return { type: 'profile', id: null }
  if (a === 'flags') return { type: 'flags_section', id: c || b || null }
  if (a === 'organisations') return { type: 'organisations', id: null }
  if (a === 'true-size') return { type: 'true_size', id: null }
  if (a === 'auth' || a === 'reset-password') return { type: 'auth', id: null }
  if (a === 'admin') return { type: 'admin', id: null }
  return { type: 'static_page', id: null }
}

// entity : { countryIso, continent, contentId } publie par <TrackEntity /> sur
// les pages qui connaissent leur entite (voir lib/pageEntity.js).
export function getPageContext(pathname, entity) {
  const { type, id } = getPageType(pathname)
  const countryIso = entity?.countryIso || (type === 'country_detail' ? id : null)
  return {
    page_type: type,
    page_content_id: entity?.contentId || id || null,
    page_country_iso: countryIso ? String(countryIso).toLowerCase() : null,
    page_continent: entity?.continent || (type === 'continent' ? id : null),
  }
}
