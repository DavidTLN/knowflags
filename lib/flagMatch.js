// lib/flagMatch.js
//
// Comparaison d'une photo de drapeau avec l'index public/data/flag-index.bin
// (voir scripts/games/build_flag_index.mjs). Tout se fait dans le navigateur.
//
// 1. La photo recadrée est dessinée en 240 × 160, puis réduite en 12 × 8 couleurs
//    (moyenne de blocs), exactement comme les drapeaux de l'index.
// 2. Ses couleurs sont corrigées (balance des blancs « max-RGB » et point noir),
//    pour compenser l'éclairage.
// 3. Distance « redmean » case par case, avec la photo telle quelle et retournée
//    (drapeau vu de l'autre côté). Les plus proches gagnent.

export const GW = 12, GH = 8, RW = 240, RH = 160

// Moyenne de blocs sur un tableau RGBA (ImageData.data) de RW × RH
export function blockFeatures(rgba) {
  const out = new Float32Array(GW * GH * 3)
  const bw = RW / GW, bh = RH / GH
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
    let r = 0, g = 0, b = 0, n = 0
    for (let y = gy * bh; y < (gy + 1) * bh; y++) for (let x = gx * bw; x < (gx + 1) * bw; x++) {
      const i = (y * RW + x) * 4
      const a = rgba[i + 3] / 255
      r += rgba[i] * a + 255 * (1 - a); g += rgba[i + 1] * a + 255 * (1 - a); b += rgba[i + 2] * a + 255 * (1 - a); n++
    }
    const o = (gy * GW + gx) * 3
    out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n
  }
  return out
}

// Correction d'éclairage : chaque canal est étiré entre le noir commun et son maximum
export function normalizeLight(f) {
  const out = new Float32Array(f.length)
  let lo = 255
  const hi = [0, 0, 0]
  for (let i = 0; i < f.length; i += 3) {
    for (let c = 0; c < 3; c++) { hi[c] = Math.max(hi[c], f[i + c]); lo = Math.min(lo, f[i + c]) }
  }
  lo = Math.min(lo, 60)                     // ne pas « inventer » du noir sur un drapeau clair
  for (let i = 0; i < f.length; i += 3) {
    for (let c = 0; c < 3; c++) {
      const span = Math.max(40, hi[c] - lo)
      out[i + c] = Math.max(0, Math.min(255, ((f[i + c] - lo) * 255) / span))
    }
  }
  return out
}

function mirror(f) {
  const out = new Float32Array(f.length)
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const s = (y * GW + x) * 3, d = (y * GW + (GW - 1 - x)) * 3
    out[d] = f[s]; out[d + 1] = f[s + 1]; out[d + 2] = f[s + 2]
  }
  return out
}

function distance(a, bytes, off) {
  let sum = 0
  for (let i = 0; i < GW * GH * 3; i += 3) {
    const r1 = a[i], g1 = a[i + 1], b1 = a[i + 2]
    const r2 = bytes[off + i], g2 = bytes[off + i + 1], b2 = bytes[off + i + 2]
    const rm = (r1 + r2) / 2, dr = r1 - r2, dg = g1 - g2, db = b1 - b2
    sum += Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db)
  }
  return sum / (GW * GH)
}

// Couleurs de base : chaque case est aussi rangée dans une couleur « de drapeau ».
// Comparer ces étiquettes rend la recherche tolérante aux nuances (bleu marine ou roi,
// photo plus ou moins exposée) ; la distance fine départage ensuite.
const BASE = [
  ['red', 205, 25, 45], ['maroon', 125, 20, 40], ['orange', 245, 130, 20], ['yellow', 250, 205, 30],
  ['green', 20, 135, 70], ['blue', 10, 50, 150], ['lightblue', 90, 165, 225], ['white', 245, 245, 245], ['black', 25, 25, 25],
]
const NEAR = { 'red|maroon': 0.6, 'red|orange': 0.5, 'orange|yellow': 0.5, 'blue|lightblue': 0.5, 'blue|black': 0.3, 'maroon|black': 0.3, 'green|black': 0.2 }
const near = (a, b) => a === b ? 1 : (NEAR[`${a}|${b}`] ?? NEAR[`${b}|${a}`] ?? 0)
function cdist(r1, g1, b1, r2, g2, b2) {
  const rm = (r1 + r2) / 2, dr = r1 - r2, dg = g1 - g2, db = b1 - b2
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db)
}
export function colourName(r, g, b) {
  let best = 0, bd = Infinity
  for (let k = 0; k < BASE.length; k++) { const d = cdist(r, g, b, BASE[k][1], BASE[k][2], BASE[k][3]); if (d < bd) { bd = d; best = k } }
  return BASE[best][0]
}
export function labels(f) {
  const out = new Array(GW * GH)
  for (let i = 0; i < GW * GH; i++) {
    let best = 0, bd = Infinity
    for (let k = 0; k < BASE.length; k++) { const d = cdist(f[i * 3], f[i * 3 + 1], f[i * 3 + 2], BASE[k][1], BASE[k][2], BASE[k][3]); if (d < bd) { bd = d; best = k } }
    out[i] = BASE[best][0]
  }
  return out
}
function labelSim(a, b) {
  let s = 0
  for (let i = 0; i < a.length; i++) s += near(a[i], b[i])
  return s / a.length
}

// index : { keys: string[], bytes: Uint8Array } ; feat : sortie de blockFeatures
// Renvoie les `top` meilleurs [{ key, distance, score }] ; score = part des cases de même couleur (0 à 100).
export function matchFlags(index, feat, top = 20) {
  // Photo presque uniforme (mur, ciel, image floue) : on ne promet rien
  let mean = 0, sq = 0
  for (let i = 0; i < feat.length; i++) { mean += feat[i]; sq += feat[i] * feat[i] }
  mean /= feat.length
  const uniform = Math.sqrt(Math.max(0, sq / feat.length - mean * mean)) < 18
  const v0 = normalizeLight(feat)
  const variants = [v0, mirror(v0)].map(v => ({ v, l: labels(v) }))
  const n = index.keys.length, stride = GW * GH * 3
  // Les drapeaux de l'index passent par la même correction (une fois, gardée en mémoire)
  if (!index.norm) {
    const norm = new Uint8Array(n * stride), labs = new Array(n)
    for (let k = 0; k < n; k++) {
      const f = normalizeLight(Float32Array.from(index.bytes.subarray(k * stride, (k + 1) * stride)))
      norm.set(f.map(Math.round), k * stride)
      labs[k] = labels(f)
    }
    index.norm = norm; index.labels = labs
  }
  const res = new Array(n)
  for (let k = 0; k < n; k++) {
    let best = null
    for (const { v, l } of variants) {
      const sim = labelSim(l, index.labels[k])
      const d = distance(v, index.norm, k * stride)
      // petit avantage aux drapeaux actuels des pays face à leurs anciennes versions
      const rank = (1 - sim) * 200 + d * 0.35 - (index.keys[k].startsWith('c:') ? 6 : 0)
      if (!best || rank < best.rank) best = { rank, sim, d }
    }
    res[k] = { key: index.keys[k], distance: best.rank, score: Math.round(best.sim * 100 - Math.max(0, best.d - 40) / 6) - (uniform ? 45 : 0) }
  }
  res.sort((a, b) => a.distance - b.distance)
  return res.slice(0, top).map(r => ({ ...r, score: Math.max(0, Math.min(100, r.score)) }))
}
