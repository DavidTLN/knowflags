// lib/flagMatch.js
//
// Comparaison d'une photo de drapeau avec l'index public/data/flag-index.bin
// (voir scripts/games/build_flag_index.mjs). Tout se fait dans le navigateur.
//
// 0. identify() cherche d'abord où est le drapeau dans la photo (cadres aux bords nets
//    entourés de fond), puis compare ces cadres et la photo entière.
// 1. Chaque cadre est réduit en 12 × 8 couleurs (moyenne de blocs),
//    exactement comme les drapeaux de l'index.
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

// ---------------------------------------------------------------------------
// Localisation du drapeau dans la photo.
// Une photo recadrée large (capture d'écran, drapeau sur un mur) contient du fond :
// comparée telle quelle, elle ressemble à un drapeau clair. On cherche donc d'abord
// les rectangles dont les quatre bords coïncident avec des contours nets de l'image,
// puis on compare chacun de ces cadres (et la photo entière) à l'index.

export const SRC = 160   // la photo est réduite à 160 px de côté avant l'analyse

export function prefix(rgba, w, h) {
  const r = new Float32Array(w * h), g = new Float32Array(w * h), b = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const a = rgba[i * 4 + 3] / 255
    r[i] = rgba[i * 4] * a + 255 * (1 - a); g[i] = rgba[i * 4 + 1] * a + 255 * (1 - a); b[i] = rgba[i * 4 + 2] * a + 255 * (1 - a)
  }
  // sommes cumulées 2D (w+1) × (h+1)
  const W1 = w + 1
  const S = [new Float64Array(W1 * (h + 1)), new Float64Array(W1 * (h + 1)), new Float64Array(W1 * (h + 1))]
  for (let y = 0; y < h; y++) {
    let sr = 0, sg = 0, sb = 0
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      sr += r[i]; sg += g[i]; sb += b[i]
      const o = (y + 1) * W1 + x + 1
      S[0][o] = S[0][o - W1] + sr; S[1][o] = S[1][o - W1] + sg; S[2][o] = S[2][o - W1] + sb
    }
  }
  return { r, g, b, S, W1 }
}

function windowFeatures(P, x0, y0, ww, wh) {
  const out = new Float32Array(GW * GH * 3), { S, W1 } = P
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
    const xa = Math.round(x0 + (gx * ww) / GW), xb = Math.max(xa + 1, Math.round(x0 + ((gx + 1) * ww) / GW))
    const ya = Math.round(y0 + (gy * wh) / GH), yb = Math.max(ya + 1, Math.round(y0 + ((gy + 1) * wh) / GH))
    const n = (xb - xa) * (yb - ya), o = (gy * GW + gx) * 3
    for (let c = 0; c < 3; c++) {
      const s = S[c]
      out[o + c] = (s[yb * W1 + xb] - s[ya * W1 + xb] - s[yb * W1 + xa] + s[ya * W1 + xa]) / n
    }
  }
  return out
}

// Contours : différence de couleur entre pixels voisins, élargie d'un pixel
// (tolère une légère rotation), puis sommes cumulées le long des lignes et colonnes.
function edges(P, w, h) {
  const { r, g, b } = P
  const d = (i, j) => Math.min(1, (Math.abs(r[i] - r[j]) + Math.abs(g[i] - g[j]) + Math.abs(b[i] - b[j])) / 90)
  const vx = new Float32Array(w * h), hy = new Float32Array(w * h)  // vx : bord vertical entre x-1 et x
  for (let y = 0; y < h; y++) for (let x = 1; x < w; x++) vx[y * w + x] = d(y * w + x, y * w + x - 1)
  for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) hy[y * w + x] = d(y * w + x, (y - 1) * w + x)
  const vxm = new Float32Array(w * h), hym = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    vxm[i] = Math.max(vx[i], x > 0 ? vx[i - 1] : 0, x < w - 1 ? vx[i + 1] : 0)
    hym[i] = Math.max(hy[i], y > 0 ? hy[i - w] : 0, y < h - 1 ? hy[i + w] : 0)
  }
  // colonnes : C[x][y] cumul vertical de vxm ; lignes : R[y][x] cumul horizontal de hym
  const C = new Float32Array(w * (h + 1)), R = new Float32Array(h * (w + 1))
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) C[x * (h + 1) + y + 1] = C[x * (h + 1) + y] + vxm[y * w + x]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) R[y * (w + 1) + x + 1] = R[y * (w + 1) + x] + hym[y * w + x]
  return { C, R }
}

// Cadres candidats, du plus « net » au moins net (sans doublons)
export function findFrames(P, w, h, keep = 6) {
  const bg = background(P, w, h)
  const { C, R } = edges(P, w, h)
  const EDGE = 0.3   // valeur d'un côté posé sur le bord de la photo (recadrage serré)
  const H1 = h + 1, WW1 = w + 1
  const step = Math.max(2, Math.round(Math.min(w, h) / 40))
  const minW = w * 0.2, minH = h * 0.15
  let cands = []
  let floor = 0.25
  for (let x0 = 0; x0 < w - minW; x0 += step) for (let x1 = Math.ceil(x0 + minW); x1 <= w; x1 += step) {
    const ww = x1 - x0
    for (let y0 = 0; y0 < h - minH; y0 += step) for (let y1 = Math.ceil(y0 + minH); y1 <= h; y1 += step) {
      const wh = y1 - y0, ratio = wh / ww
      if (ratio < 0.4 || ratio > 1.1) continue
      const a = x0 <= 0 ? EDGE : (C[x0 * H1 + y1] - C[x0 * H1 + y0]) / wh
      const b = x1 >= w ? EDGE : (C[(x1 - 1) * H1 + y1] - C[(x1 - 1) * H1 + y0]) / wh
      const c = y0 <= 0 ? EDGE : (R[y0 * WW1 + x1] - R[y0 * WW1 + x0]) / ww
      const d = y1 >= h ? EDGE : (R[(y1 - 1) * WW1 + x1] - R[(y1 - 1) * WW1 + x0]) / ww
      const min = Math.min(a, b, c, d)
      if (min < 0.2) continue
      const score = 0.15 * (a + b + c + d) + 0.4 * min + 0.15 * Math.sqrt((ww * wh) / (w * h))
      if (score < floor) continue
      cands.push({ x0, y0, ww, wh, score })
      if (cands.length > 4000) { cands.sort((p, q) => q.score - p.score); cands.length = 500; floor = cands[499].score }
    }
  }
  cands.sort((a, b) => b.score - a.score)
  cands = cands.slice(0, 400)
  for (const c of cands) { c.bg = isolation(P, w, h, c, bg); c.rankScore = c.score + (c.bg > 0.7 ? 0.6 : 0) }
  cands.sort((a, b) => b.rankScore - a.rankScore)
  const iou = (a, b) => {
    const ix = Math.max(0, Math.min(a.x0 + a.ww, b.x0 + b.ww) - Math.max(a.x0, b.x0))
    const iy = Math.max(0, Math.min(a.y0 + a.wh, b.y0 + b.wh) - Math.max(a.y0, b.y0))
    const inter = ix * iy
    return inter / (a.ww * a.wh + b.ww * b.wh - inter)
  }
  const out = []
  for (const c of cands) {
    if (out.length >= keep) break
    if (out.every(o => iou(o, c) < 0.5)) out.push(c)
  }
  return out
}

// Le cadre est-il un objet posé sur un fond ? Il faut du fond sur au moins trois
// côtés, et ce fond doit être à peu près uni (mur, page, ciel).
// Couleur du fond : médiane du pourtour de la photo
export function background(P, w, h) {
  const { r, g, b } = P, px = []
  const m = Math.max(2, Math.round(Math.min(w, h) * 0.04))
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < m || y < m || x >= w - m || y >= h - m) px.push(y * w + x)
  const med = (arr) => { const s = Float32Array.from(arr).sort(); return s[s.length >> 1] }
  return [med(px.map(i => r[i])), med(px.map(i => g[i])), med(px.map(i => b[i]))]
}

// Le cadre est-il un objet posé sur le fond ? Il faut au moins trois côtés libres,
// et un pourtour qui a la couleur du fond. Renvoie la part du pourtour « fond ».
export function isolation(P, w, h, f, bg) {
  const gap = 1, m = Math.max(2, Math.round(Math.min(f.ww, f.wh) * 0.05))
  const x1 = f.x0 + f.ww, y1 = f.y0 + f.wh
  const sides = [f.x0 - gap - m >= 0, x1 + gap + m <= w, f.y0 - gap - m >= 0, y1 + gap + m <= h]
  const free = sides.filter(Boolean).length
  if (free < 2 || (free === 2 && !((sides[0] && sides[1]) || (sides[2] && sides[3])))) return 0
  const { r, g, b } = P
  let n = 0, close = 0
  const take = (xa, ya, xb, yb) => {
    for (let y = Math.max(0, ya); y < Math.min(h, yb); y++) for (let x = Math.max(0, xa); x < Math.min(w, xb); x++) {
      const i = y * w + x
      n++
      if (Math.abs(r[i] - bg[0]) + Math.abs(g[i] - bg[1]) + Math.abs(b[i] - bg[2]) < 60) close++
    }
  }
  if (sides[0]) take(f.x0 - gap - m, f.y0, f.x0 - gap, y1)
  if (sides[1]) take(x1 + gap, f.y0, x1 + gap + m, y1)
  if (sides[2]) take(f.x0, f.y0 - gap - m, x1, f.y0 - gap)
  if (sides[3]) take(f.x0, y1 + gap, x1, y1 + gap + m)
  return n ? close / n : 0
}

// Si la photo montre un drapeau posé sur un fond, on compare ce cadre-là ;
// sinon (recadrage serré), la photo entière, comme avant.
export function identify(index, rgba, w, h, top = 20) {
  const P = prefix(rgba, w, h)
  const frames = findFrames(P, w, h).filter(f => f.ww * f.wh < w * h * 0.9)
  const objects = frames.filter(f => f.bg > 0.7 && f.score > 0.45)
  const full = { x0: 0, y0: 0, ww: w, wh: h }
  const tries = [...objects.slice(0, 2).map(f => [f, 0]), [full, objects.length ? 25 : 0]]
  const best = new Map()
  for (const [f, pen] of tries) {
    for (const r of matchFlags(index, windowFeatures(P, f.x0, f.y0, f.ww, f.wh), 60)) {
      const rank = r.distance + pen
      const cur = best.get(r.key)
      if (!cur || rank < cur.distance) best.set(r.key, { ...r, distance: rank, frame: f })
    }
  }
  return [...best.values()].sort((a, b) => a.distance - b.distance).slice(0, top)
}
