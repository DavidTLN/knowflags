// lib/pageEntity.js
//
// Petit registre : une page qui connait son entite (pays affiche, continent)
// la publie ici, et AnalyticsPageView la lit au moment du page_view puis la
// vide, pour qu'elle ne fuite pas vers la page suivante.

let current = null

export function setPageEntity(entity) { current = entity || null }
export function consumePageEntity() { const e = current; current = null; return e }
