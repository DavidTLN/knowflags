// scripts/data/flag_colours.mjs
//
// Couleurs d'un drapeau lues dans son image : pour chaque couleur de base présente
// (au moins 3 % de la surface), la teinte moyenne mesurée (hex et RGB) et le Pantone
// Coated le plus proche (approximation, marquée pantone_approx).
//
// Usage : node scripts/data/flag_colours.mjs public/flags/thematic public/flags/organisations > out.json
// Sortie : { "/flags/thematic/xxx.svg": { colors: [...], details: { red: { hex, rgb, pantone, pantone_approx } } } }

import fs from 'fs'
import path from 'path'
import sharp from 'sharp'

const W = 300, H = 200
// Couleurs de base (nom utilisé par les filtres) et teinte de référence
const BASE = [
  ['red', 205, 25, 45], ['red', 125, 20, 40], ['orange', 245, 130, 20], ['yellow', 250, 205, 30],
  ['green', 20, 135, 70], ['blue', 10, 50, 150], ['blue', 90, 165, 225], ['white', 245, 245, 245],
  ['black', 25, 25, 25], ['purple', 100, 40, 140], ['brown', 120, 75, 40], ['grey', 150, 150, 150],
]
// Pantone Coated (équivalents sRGB publiés) des teintes courantes des drapeaux
const PANTONE = [
  ['485 C', '#DA291C'], ['186 C', '#C8102E'], ['032 C', '#EF3340'], ['1795 C', '#D22630'], ['200 C', '#BA0C2F'], ['199 C', '#D50032'],
  ['201 C', '#9D2235'], ['7427 C', '#97233F'], ['7621 C', '#AB2328'],
  ['151 C', '#FF8200'], ['1585 C', '#FF6A13'], ['165 C', '#FF671F'], ['1495 C', '#FF8F1C'],
  ['116 C', '#FFCD00'], ['109 C', '#FFD100'], ['123 C', '#FFC72C'], ['7406 C', '#F1C400'], ['1235 C', '#FFB81C'], ['Yellow C', '#FEDD00'],
  ['356 C', '#007A33'], ['355 C', '#009639'], ['347 C', '#009A44'], ['349 C', '#046A38'], ['354 C', '#00B140'], ['3425 C', '#006341'], ['7481 C', '#00B74F'],
  ['286 C', '#0033A0'], ['280 C', '#012169'], ['2935 C', '#0057B8'], ['Reflex Blue C', '#001489'], ['293 C', '#003DA5'], ['300 C', '#005EB8'],
  ['287 C', '#003087'], ['281 C', '#00205B'], ['2945 C', '#004C97'],
  ['2925 C', '#009CDE'], ['279 C', '#418FDE'], ['299 C', '#00A3E0'], ['284 C', '#6CACE4'], ['2915 C', '#5BC2E7'],
  ['Black C', '#2D2926'], ['Black 6 C', '#101820'],
  ['2685 C', '#330072'], ['268 C', '#582C83'], ['2597 C', '#5C068C'],
  ['469 C', '#693F23'], ['4625 C', '#4F2C1D'], ['7516 C', '#9A3324'],
  ['Cool Gray 8 C', '#888B8D'], ['Cool Gray 5 C', '#B1B3B3'],
]
const rgbOf = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const dist = (a, b) => { const rm = (a[0] + b[0]) / 2, dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2]; return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db) }
const hex = (c) => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()

async function colours(file) {
  const { data } = await sharp(fs.readFileSync(file), { density: 144, animated: false }).resize(W, H, { fit: 'fill' })
    .flatten({ background: '#ffffff' }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const acc = {}
  let n = 0
  for (let i = 0; i < data.length; i += 3) {
    const px = [data[i], data[i + 1], data[i + 2]]
    let best = null, bd = Infinity
    for (const [name, r, g, b] of BASE) { const d = dist(px, [r, g, b]); if (d < bd) { bd = d; best = name } }
    const a = acc[best] || (acc[best] = { n: 0, r: 0, g: 0, b: 0, pure: 0, pr: 0, pg: 0, pb: 0 })
    a.n++; a.r += px[0]; a.g += px[1]; a.b += px[2]
    if (bd < 90) { a.pure++; a.pr += px[0]; a.pg += px[1]; a.pb += px[2] }   // pixels francs (hors bords lissés)
    n++
  }
  const out = Object.entries(acc).filter(([, a]) => a.n / n >= 0.03).sort((x, y) => y[1].n - x[1].n)
  const details = {}
  for (const [name, a] of out) {
    const c = a.pure > a.n * 0.3 ? [a.pr / a.pure, a.pg / a.pure, a.pb / a.pure] : [a.r / a.n, a.g / a.n, a.b / a.n]
    const h = hex(c)
    let pantone = null
    if (name !== 'white') {
      let pd = Infinity
      for (const [p, ph] of PANTONE) { const d = dist(c, rgbOf(ph)); if (d < pd) { pd = d; pantone = p } }
    }
    details[name] = { hex: h, rgb: c.map(Math.round), ...(pantone ? { pantone, pantone_approx: true } : {}), share: Math.round((a.n / n) * 100) }
  }
  return { colors: out.map(([k]) => k), details }
}

const result = {}
for (const dir of process.argv.slice(2)) {
  for (const f of fs.readdirSync(dir).filter(f => /\.(svg|png|jpe?g|gif|webp)$/i.test(f))) {
    try { result[`/${path.relative('public', path.join(dir, f))}`] = await colours(path.join(dir, f)) } catch (e) { console.error('skip', f, e.message) }
  }
}
process.stdout.write(JSON.stringify(result))
