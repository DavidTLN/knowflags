// lib/flagCross.js
//
// FlagCross : des mots croisés où chaque case est un drapeau.
// Chaque « mot » (2 à 6 cases, horizontal ou vertical) a une définition, par exemple
// « Afrique » ou « Une étoile ». Une case croisée doit respecter ses deux définitions.
// Un même drapeau ne sert qu'une fois dans la grille.
//
// Les grilles sont générées ici, à partir des données de la table countries
// (region, colors, symbols, ratio, adopted_year). Le générateur vérifie qu'une
// solution complète existe (couplage cases / pays) avant de proposer une grille.
// Avec une graine fixe (jour de Zurich), tout le monde a la même grille du jour.

export const GRID = 6

// ── Définitions ──────────────────────────────────────────────────────────────
const has = (arr, v) => Array.isArray(arr) && arr.some(x => String(x).toLowerCase() === v)
// Symboles : correspondance souple (« Star of David » compte pour une étoile, « Saltire » pour une croix)
const hasSymbol = (arr, words) => Array.isArray(arr) && arr.some(x => words.some(w => String(x).toLowerCase().includes(w)))
const REGIONS = [
  ['Africa', 'Africa', 'Afrique'], ['Americas', 'Americas', 'Amériques'], ['Asia', 'Asia', 'Asie'],
  ['Europe', 'Europe', 'Europe'], ['Oceania', 'Oceania', 'Océanie'],
]
const COLOURS = [
  ['red', 'Red', 'Du rouge'], ['white', 'White', 'Du blanc'], ['blue', 'Blue', 'Du bleu'],
  ['yellow', 'Yellow', 'Du jaune'], ['green', 'Green', 'Du vert'], ['black', 'Black', 'Du noir'],
]
const SYMBOLS = [
  ['star', 'A star', 'Une étoile', ['star', 'pentagram']], ['coat of arms', 'A coat of arms', 'Des armoiries', ['coat of arms']],
  ['cross', 'A cross', 'Une croix', ['cross', 'saltire']], ['sun', 'A sun', 'Un soleil', ['sun']],
  ['crescent', 'A crescent', 'Un croissant', ['crescent']], ['union jack', 'The Union Jack', 'L’Union Jack', ['union jack']],
  ['eagle', 'An eagle', 'Un aigle', ['eagle']], ['crown', 'A crown', 'Une couronne', ['crown']],
]

export const CRITERIA = [
  ...REGIONS.map(([k, en, fr]) => ({ id: `region:${k}`, group: 'region', en, fr, test: c => c.region === k })),
  ...COLOURS.map(([k, en, fr]) => ({ id: `colour:${k}`, group: `colour:${k}`, en, fr, test: c => has(c.colors, k) })),
  { id: 'nocolour:red', group: 'colour:red', en: 'No red', fr: 'Sans rouge', test: c => Array.isArray(c.colors) && c.colors.length > 0 && !has(c.colors, 'red') },
  { id: 'nocolour:blue', group: 'colour:blue', en: 'No blue', fr: 'Sans bleu', test: c => Array.isArray(c.colors) && c.colors.length > 0 && !has(c.colors, 'blue') },
  { id: 'ncolours:2', group: 'ncolours', en: 'Exactly 2 colours', fr: '2 couleurs exactement', test: c => Array.isArray(c.colors) && c.colors.length === 2 },
  { id: 'ncolours:4', group: 'ncolours', en: '4 colours or more', fr: '4 couleurs ou plus', test: c => Array.isArray(c.colors) && c.colors.length >= 4 },
  ...SYMBOLS.map(([k, en, fr, words]) => ({ id: `symbol:${k}`, group: `symbol:${k}`, en, fr, test: c => hasSymbol(c.symbols, words) })),
  { id: 'adopted:since1990', group: 'adopted', en: 'Adopted since 1990', fr: 'Adopté depuis 1990', test: c => Number(c.adopted_year) >= 1990 },
]
export const criterionById = Object.fromEntries(CRITERIA.map(c => [c.id, c]))
export const criterionLabel = (id, locale) => { const c = criterionById[id]; return c ? (locale === 'fr' ? c.fr : c.en) : id }

// ── Formes de grille (6 × 6) ─────────────────────────────────────────────────
// a = horizontal (across), d = vertical (down). Chaque forme est aussi jouée
// retournée et pivotée : 8 variantes par forme.
const SHAPES = [
  [['a', 0, 0, 4], ['d', 0, 0, 3], ['d', 0, 3, 5], ['a', 2, 0, 2], ['a', 3, 2, 4], ['d', 3, 5, 3], ['a', 5, 3, 3]],
  [['a', 0, 1, 4], ['d', 0, 1, 3], ['d', 0, 4, 3], ['a', 2, 0, 5], ['d', 2, 2, 4], ['a', 5, 0, 4]],
  [['a', 1, 0, 6], ['d', 0, 1, 5], ['d', 1, 4, 5], ['a', 4, 0, 3], ['a', 3, 3, 3]],
  [['d', 0, 0, 4], ['a', 0, 0, 3], ['d', 0, 2, 3], ['a', 2, 2, 4], ['d', 2, 5, 4], ['a', 5, 2, 4], ['a', 3, 0, 2]],
]

function transform(shape, k) {
  // k : 0-7 (bit 0 : miroir horizontal, bit 1 : miroir vertical, bit 2 : transposée)
  return shape.map(([dir, r, c, len]) => {
    let cells = Array.from({ length: len }, (_, i) => dir === 'a' ? [r, c + i] : [r + i, c])
    cells = cells.map(([y, x]) => {
      if (k & 1) x = GRID - 1 - x
      if (k & 2) y = GRID - 1 - y
      if (k & 4) [y, x] = [x, y]
      return [y, x]
    })
    cells.sort((p, q) => p[0] - q[0] || p[1] - q[1])
    const d = cells[0][0] === cells[cells.length - 1][0] ? 'a' : 'd'
    return { dir: d, cells: cells.map(([y, x]) => `${y},${x}`) }
  })
}

// Numéros des définitions (ordre de lecture, comme un mot croisé)
function numberWords(words) {
  const starts = [...new Set(words.map(w => w.cells[0]))]
    .sort((a, b) => { const [ra, ca] = a.split(',').map(Number), [rb, cb] = b.split(',').map(Number); return ra - rb || ca - cb })
  const num = Object.fromEntries(starts.map((s, i) => [s, i + 1]))
  return words.map(w => ({ ...w, num: num[w.cells[0]] }))
}

// ── Hasard reproductible ─────────────────────────────────────────────────────
export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function seedFrom(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}
const shuffled = (arr, rand) => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

const WEIGHT = (cr) => cr.group === 'region' ? 3 : cr.id.startsWith('colour:') ? 2.5 : 1
function weightedOrder(list, rand) {
  // ordre aléatoire pondéré (Efraimidis-Spirakis)
  return list.map(cr => ({ cr, k: Math.pow(rand(), 1 / WEIGHT(cr)) })).sort((a, b) => b.k - a.k).map(x => x.cr)
}

// Couplage maximal cases → pays (chemins augmentants). Renvoie { cellKey: iso } ou null.
function matchAll(cellKeys, candidates, rand) {
  const owner = {}       // iso → cellKey
  const order = shuffled(cellKeys, rand)
  function tryCell(k, seen) {
    for (const iso of candidates[k]) {
      if (seen.has(iso)) continue
      seen.add(iso)
      if (!owner[iso] || tryCell(owner[iso], seen)) { owner[iso] = k; return true }
    }
    return false
  }
  for (const k of order) if (!tryCell(k, new Set())) return null
  return Object.fromEntries(Object.entries(owner).map(([iso, k]) => [k, iso]))
}

// ── Générateur ───────────────────────────────────────────────────────────────
// countries : [{ iso_code, region, colors, symbols, ratio, adopted_year }]
// Renvoie { words: [{ num, dir, cells, crit }], cells: { 'r,c': [wordIdx] }, solution: { 'r,c': iso } }
export function generatePuzzle(countries, seed, { minCross = 3, minWord = 2 } = {}) {
  const rand = mulberry32(seed)
  const pool = countries.filter(c => c && c.iso_code)
  const sets = Object.fromEntries(CRITERIA.map(cr => [cr.id, new Set(pool.filter(cr.test).map(c => c.iso_code))]))
  const usable = CRITERIA.filter(cr => sets[cr.id].size >= 6)

  for (let attempt = 0; attempt < 400; attempt++) {
    const shape = SHAPES[Math.floor(rand() * SHAPES.length)]
    const words = numberWords(transform(shape, Math.floor(rand() * 8)))
    const cellWords = {}
    words.forEach((w, i) => w.cells.forEach(k => { (cellWords[k] = cellWords[k] || []).push(i) }))

    // Attribue une définition à chaque mot, en vérifiant les croisements au fur et à mesure
    const crit = new Array(words.length).fill(null)
    const order = shuffled(words.map((_, i) => i), rand).sort((a, b) => words[b].cells.length - words[a].cells.length)
    const groupsUsed = () => new Set(crit.filter(Boolean).map(id => criterionById[id].group))
    let ok = true
    for (const wi of order) {
      // Tirage pondéré : continents et couleurs d'abord, symboles plus rares (2 au plus par grille)
      const nSym = crit.filter(id => id && id.startsWith('symbol:')).length
      const opts = weightedOrder(usable, rand).filter(cr => !crit.includes(cr.id) && sets[cr.id].size >= words[wi].cells.length + minWord
        && !(cr.id.startsWith('symbol:') && nSym >= 2))
      // évite deux définitions de la même famille dans la grille (variété)
      // (plusieurs continents sont permis : ils ne peuvent de toute façon pas se croiser)
      const fresh = opts.filter(cr => cr.group === 'region' || !groupsUsed().has(cr.group))
      const pick = (fresh.length ? fresh : opts).find(cr => {
        return words[wi].cells.every(k => (cellWords[k] || []).every(oj => {
          if (oj === wi || !crit[oj]) return true
          if (criterionById[crit[oj]].group === cr.group) return false
          let n = 0
          for (const iso of sets[cr.id]) if (sets[crit[oj]].has(iso) && ++n >= minCross) return true
          return false
        }))
      })
      if (!pick) { ok = false; break }
      crit[wi] = pick.id
    }
    if (!ok) continue

    const keys = Object.keys(cellWords)
    const candidates = Object.fromEntries(keys.map(k => [k, [...pool.map(c => c.iso_code)]
      .filter(iso => cellWords[k].every(wi => sets[crit[wi]].has(iso)))]))
    if (keys.some(k => candidates[k].length < (cellWords[k].length > 1 ? minCross : 2))) continue
    const solution = matchAll(keys, candidates, rand)
    if (!solution) continue
    return { words: words.map((w, i) => ({ ...w, crit: crit[i] })), cells: cellWords, solution, seed }
  }
  return null
}

// Une définition est-elle respectée ? Renvoie la liste des définitions non respectées.
export function failedRules(puzzle, cellKey, country) {
  return (puzzle.cells[cellKey] || []).map(wi => puzzle.words[wi].crit).filter(id => !criterionById[id].test(country))
}

// Réponses encore possibles pour une case (pays qui respectent ses définitions et ne sont pas déjà placés)
export function cellCandidates(puzzle, cellKey, countries, usedIsos) {
  const rules = (puzzle.cells[cellKey] || []).map(wi => criterionById[puzzle.words[wi].crit])
  return countries.filter(c => !usedIsos.has(c.iso_code) && rules.every(r => r.test(c)))
}

export const isCrossing = (puzzle, cellKey) => (puzzle.cells[cellKey] || []).length > 1
