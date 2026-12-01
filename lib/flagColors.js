// Colour logic for Flag Reveal.
//
// Flags use a few flat colours, but two "blue" flags rarely share the exact
// shade (France #002654, Estonia #0072CE, Somalia #4189DD). Comparing raw RGB
// values with a tight threshold therefore scored such guesses 0%. We map every
// pixel to a colour family first (white, black, red, blue...), then compare
// families position by position, like Flagle: a tile is revealed when the guess
// has the same colour family at the same place as the hidden flag.

export const FAMILIES = ['white', 'black', 'gray', 'red', 'orange', 'brown', 'yellow', 'green', 'blue', 'purple']
const FAM_INDEX = Object.fromEntries(FAMILIES.map((f, i) => [f, i + 1])) // 0 = transparent

export function colorFamily(r, g, b) {
  const max = Math.max(r, g, b) / 255
  const min = Math.min(r, g, b) / 255
  const l = (max + min) / 2
  const d = max - min
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  if (l >= 0.9 || (l >= 0.78 && s < 0.25)) return 'white'
  if (l <= 0.09 || (l < 0.2 && s < 0.3)) return 'black'
  if (s < 0.15) return 'gray'
  let h
  const R = r / 255, G = g / 255, B = b / 255
  if (max === R) h = ((G - B) / d) % 6
  else if (max === G) h = (B - R) / d + 2
  else h = (R - G) / d + 4
  h = (h * 60 + 360) % 360
  if (h < 12 || h >= 320) return 'red'
  if (h < 42) return l < 0.33 ? 'brown' : 'orange'
  if (h < 68) return 'yellow'
  if (h < 165) return 'green'
  if (h < 260) return 'blue'
  return 'purple'
}

// RGBA data (W x H) -> per-pixel family index + palette { family: { share, hex } }
export function analyseFlag(data, W, H) {
  const fam = new Uint8Array(W * H)
  const sums = {}
  let counted = 0
  for (let p = 0; p < W * H; p++) {
    const i = p * 4
    if (data[i + 3] < 128) continue
    const f = colorFamily(data[i], data[i + 1], data[i + 2])
    fam[p] = FAM_INDEX[f]
    const acc = sums[f] || (sums[f] = { n: 0, r: 0, g: 0, b: 0 })
    acc.n++; acc.r += data[i]; acc.g += data[i + 1]; acc.b += data[i + 2]
    counted++
  }
  const palette = {}
  const hex = (v) => Math.round(v).toString(16).padStart(2, '0')
  for (const [f, a] of Object.entries(sums)) {
    palette[f] = { share: a.n / Math.max(counted, 1), hex: `#${hex(a.r / a.n)}${hex(a.g / a.n)}${hex(a.b / a.n)}` }
  }
  return { fam, palette }
}

const MIN_SHARE = 0.015 // ignore anti-aliasing fringes and tiny details
const SAMPLES = [0.15, 0.5, 0.85]
const TILE_MIN_MATCH = 4 // of 9 sample points

// target / guess: results of analyseFlag on canvases of the same size.
// Returns { tiles: ['r-c', ...], pct, shared: [{ family, hex }] }
export function compareFlags(target, guess, W, H, tileSize) {
  const cols = Math.floor(W / tileSize)
  const rows = Math.floor(H / tileSize)
  const tiles = []
  let matched = 0
  let total = 0
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let tileMatch = 0
      let tileTotal = 0
      for (const fy of SAMPLES) {
        for (const fx of SAMPLES) {
          const x = Math.min(W - 1, Math.floor((c + fx) * tileSize))
          const y = Math.min(H - 1, Math.floor((r + fy) * tileSize))
          const tf = target.fam[y * W + x]
          if (!tf) continue
          tileTotal++
          if (tf === guess.fam[y * W + x]) tileMatch++
        }
      }
      total += tileTotal
      matched += tileMatch
      if (tileTotal && tileMatch >= Math.min(TILE_MIN_MATCH, tileTotal)) tiles.push(`${r}-${c}`)
    }
  }
  const shared = FAMILIES
    .filter(f => (target.palette[f]?.share || 0) >= MIN_SHARE && (guess.palette[f]?.share || 0) >= MIN_SHARE)
    .map(f => ({ family: f, hex: target.palette[f].hex }))
  return { tiles, pct: total ? Math.round((matched / total) * 100) : 0, shared }
}
