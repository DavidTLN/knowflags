// scripts/games/build_flag_index.mjs
//
// Index des drapeaux pour « Identifier un drapeau par photo ».
// Chaque drapeau est réduit à une grille de 12 × 8 couleurs (moyenne de blocs de
// 20 × 20 px sur un rendu 240 × 160). Le navigateur fait le même calcul sur la photo
// recadrée et compare : aucune image n'est envoyée, aucune IA n'est utilisée.
//
// Sources :
//   - pays : dossier passé en argument (le workflow y fusionne flag-icons et les SVG aux
//     vraies proportions de hampusborgos/country-flags), sinon node_modules/flag-icons
//   - le reste : public/flags/{history,regions,cities,thematic,organisations}
// Sorties : public/data/flag-index.bin (octets RGB) et public/data/flag-index.json (clés)
//   clé « c:fr » = pays (ISO), sinon le chemin public de l'image (« /flags/regions/… »).
//
// Usage : node scripts/games/build_flag_index.mjs [dossier-svg-pays]

import fs from 'fs'
import path from 'path'
import sharp from 'sharp'
import os from 'os'

export const GW = 12, GH = 8, RW = 240, RH = 160
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')
const countryDir = process.argv[2] || path.join(ROOT, 'node_modules/flag-icons/flags/4x3')
const LOCAL = ['history', 'regions', 'cities', 'thematic', 'organisations']

const pixels = {}   // clé → rendu 240 × 160 brut (pour les couleurs)
async function features(file, key) {
  const input = fs.readFileSync(file)
  const { data } = await sharp(input, { density: 144, limitInputPixels: false }).resize(RW, RH, { fit: 'fill' })
    .flatten({ background: '#ffffff' }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const half = Buffer.alloc((RW / 2) * (RH / 2) * 3)       // un pixel sur deux suffit pour les couleurs
  for (let y = 0; y < RH; y += 2) for (let x = 0; x < RW; x += 2) data.copy(half, ((y / 2) * (RW / 2) + x / 2) * 3, (y * RW + x) * 3, (y * RW + x) * 3 + 3)
  pixels[key] = half
  const out = Buffer.alloc(GW * GH * 3)
  const bw = RW / GW, bh = RH / GH
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
    let r = 0, g = 0, b = 0, n = 0
    for (let y = gy * bh; y < (gy + 1) * bh; y++) for (let x = gx * bw; x < (gx + 1) * bw; x++) {
      const i = (y * RW + x) * 3; r += data[i]; g += data[i + 1]; b += data[i + 2]; n++
    }
    const o = (gy * GW + gx) * 3
    out[o] = Math.round(r / n); out[o + 1] = Math.round(g / n); out[o + 2] = Math.round(b / n)
  }
  return out
}

const jobs = []
if (fs.existsSync(countryDir)) {
  for (const f of fs.readdirSync(countryDir).filter(f => f.endsWith('.svg'))) jobs.push([`c:${f.replace('.svg', '')}`, path.join(countryDir, f)])
} else console.warn('Pas de dossier pays :', countryDir)
for (const dir of LOCAL) {
  const abs = path.join(ROOT, 'public/flags', dir)
  if (!fs.existsSync(abs)) continue
  for (const f of fs.readdirSync(abs).filter(f => /\.(svg|png|jpe?g|webp)$/i.test(f))) jobs.push([`/flags/${dir}/${f}`, path.join(abs, f)])
}

const keys = [], chunks = []
let failed = 0
for (let i = 0; i < jobs.length; i++) {
  const [key, file] = jobs[i]
  try { chunks.push(await features(file, key)); keys.push(key) } catch { failed++ }
  if (i % 250 === 0) console.log(`${i}/${jobs.length}`)
}
fs.mkdirSync(path.join(ROOT, 'public/data'), { recursive: true })
fs.writeFileSync(path.join(ROOT, 'public/data/flag-index.bin'), Buffer.concat(chunks))
fs.writeFileSync(path.join(ROOT, 'public/data/flag-index.json'), JSON.stringify({ v: 1, gw: GW, gh: GH, keys }))

// Couleurs principales de chaque drapeau (filtre « Trouver un drapeau par son apparence ») :
// chaque pixel (un sur deux) reçoit une couleur de base ; une couleur compte au-delà de 3 % de la surface.
const tmp = path.join(os.tmpdir(), `flagMatch-${Date.now()}.mjs`)
fs.copyFileSync(path.join(ROOT, 'lib/flagMatch.js'), tmp)
const { colourName } = await import(tmp)
const MAP = { maroon: 'red', lightblue: 'blue' }
const colors = {}
keys.forEach((key, i) => {
  const counts = {}, px = pixels[key]
  let n = 0
  for (let j = 0; j < px.length; j += 3) {
    const l = colourName(px[j], px[j + 1], px[j + 2]), c = MAP[l] || l
    counts[c] = (counts[c] || 0) + 1; n++
  }
  colors[key] = Object.entries(counts).filter(([, k]) => k / n >= 0.03).sort((a, b) => b[1] - a[1]).map(([c]) => c).join(',')
})
fs.writeFileSync(path.join(ROOT, 'public/data/flag-colors.json'), JSON.stringify(colors))
fs.rmSync(tmp)
console.log(`${keys.length} drapeaux indexés, ${failed} ignorés`)
