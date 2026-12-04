// scripts/games/build_flag_index.mjs
//
// Index des drapeaux pour « Identifier un drapeau par photo ».
// Chaque drapeau est réduit à une grille de 12 × 8 couleurs (moyenne de blocs de
// 20 × 20 px sur un rendu 240 × 160). Le navigateur fait le même calcul sur la photo
// recadrée et compare : aucune image n'est envoyée, aucune IA n'est utilisée.
//
// Sources :
//   - pays : SVG du paquet flag-icons (dossier passé en argument, sinon node_modules/flag-icons)
//   - le reste : public/flags/{history,regions,cities,thematic,organisations}
// Sorties : public/data/flag-index.bin (octets RGB) et public/data/flag-index.json (clés)
//   clé « c:fr » = pays (ISO), sinon le chemin public de l'image (« /flags/regions/… »).
//
// Usage : node scripts/games/build_flag_index.mjs [dossier-svg-pays]

import fs from 'fs'
import path from 'path'
import sharp from 'sharp'

export const GW = 12, GH = 8, RW = 240, RH = 160
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')
const countryDir = process.argv[2] || path.join(ROOT, 'node_modules/flag-icons/flags/4x3')
const LOCAL = ['history', 'regions', 'cities', 'thematic', 'organisations']

async function features(file) {
  const input = fs.readFileSync(file)
  const { data } = await sharp(input, { density: 144 }).resize(RW, RH, { fit: 'fill' })
    .flatten({ background: '#ffffff' }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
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
  try { chunks.push(await features(file)); keys.push(key) } catch { failed++ }
  if (i % 250 === 0) console.log(`${i}/${jobs.length}`)
}
fs.mkdirSync(path.join(ROOT, 'public/data'), { recursive: true })
fs.writeFileSync(path.join(ROOT, 'public/data/flag-index.bin'), Buffer.concat(chunks))
fs.writeFileSync(path.join(ROOT, 'public/data/flag-index.json'), JSON.stringify({ v: 1, gw: GW, gh: GH, keys }))
console.log(`${keys.length} drapeaux indexés, ${failed} ignorés`)
