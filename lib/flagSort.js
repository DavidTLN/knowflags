// lib/flagSort.js
//
// Shared sort options for every flag listing (countries, regions, cities,
// themed flags). A listing passes the kinds it can honour: 'adopted' needs an
// adoption year on the row, 'added' needs created_at.

export const SORT_KEYS = ['az', 'za', 'adopted_asc', 'adopted_desc', 'added_desc', 'added_asc']

export function sortChoices(kinds, t) {
  const opts = [
    ['az', t('Name A→Z', 'Nom A→Z')],
    ['za', t('Name Z→A', 'Nom Z→A')],
  ]
  if (kinds.includes('adopted')) {
    opts.push(['adopted_asc', t('Adopted: oldest first', 'Adoption : plus anciens d’abord')])
    opts.push(['adopted_desc', t('Adopted: newest first', 'Adoption : plus récents d’abord')])
  }
  if (kinds.includes('added')) {
    opts.push(['added_desc', t('Added to Knowflags: newest first', 'Ajout sur Knowflags : plus récents d’abord')])
    opts.push(['added_asc', t('Added to Knowflags: oldest first', 'Ajout sur Knowflags : plus anciens d’abord')])
  }
  return opts
}

// Rows without a value (no adoption year, no creation date) always go last,
// whatever the direction. Ties fall back to the name.
export function makeComparator(key, { name, adopted, added, locale }) {
  const byName = (a, b) => (name(a) || '').localeCompare(name(b) || '', locale)
  const num = (fn) => (r) => {
    const v = fn ? fn(r) : null
    return v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v)
  }
  const time = (fn) => (r) => {
    const v = fn ? fn(r) : null
    const ms = v ? Date.parse(v) : NaN
    return Number.isNaN(ms) ? null : ms
  }
  const byValue = (get, asc) => (a, b) => {
    const va = get(a), vb = get(b)
    if (va === null && vb === null) return byName(a, b)
    if (va === null) return 1
    if (vb === null) return -1
    return (asc ? va - vb : vb - va) || byName(a, b)
  }
  switch (key) {
    case 'za': return (a, b) => -byName(a, b)
    case 'adopted_asc': return byValue(num(adopted), true)
    case 'adopted_desc': return byValue(num(adopted), false)
    case 'added_asc': return byValue(time(added), true)
    case 'added_desc': return byValue(time(added), false)
    default: return byName
  }
}
