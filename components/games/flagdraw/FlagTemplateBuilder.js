'use client'

/*
 * FlagTemplateBuilder — Flag Draw, gabarits paramétrables (étape 2 + polish mobile).
 * Modèle "pot de peinture" : couleur active -> tap une zone pour la remplir.
 * Mobile = app-mode plein écran sans scroll, gros éléments tapables.
 */

import { useMemo, useState, useEffect, useId, useRef } from 'react'

const W = 300, H = 200
const NEUTRAL = '#E8E6DF'
const STROKE = 'rgba(14,23,38,0.28)'
const DS = { navy: '#0E1726', border: 'rgba(14,23,38,0.12)', borderSolid: '#E3E7ED', muted: '#566173', gold: '#F4B400', bg: '#F6F7F9', surface: '#FFFFFF', bgAlt: '#FAFBFC' }
const PALETTE = ['#D62828', '#2448D8', '#12804A', '#F4C400', '#FFFFFF', '#111827', '#EA580C', '#6B21A8']
// Ratios de drapeaux nationaux, du plus large au plus étroit.
// Couvre tous les ratios réellement utilisés dans le monde.
// - 28:11  Qatar (le plus allongé)
// - 2:1    Royaume-Uni, Canada, Australie, Nouvelle-Zélande
// - 19:10  Danemark, Norvège, Islande, Finlande
// - 7:4    Iran
// - 5:3    Allemagne, Estonie, Argentine, Chine
// - 8:5    Suède
// - 11:7   États-Unis
// - 3:2    France, Italie, Espagne, Belgique (le plus commun mondialement)
// - 7:5    Croatie, Pologne
// - 4:3    Saint-Marin
// - 14:11  Guinée-Bissau
// - 1:1    Suisse, Vatican (carrés)
// - 5:6    Népal (approximation rationnelle du ratio irrationnel ≈ 1:1.219)
// - 3:4    Format portrait
const RATIOS = [['28:11', '28 / 11'], ['2:1', '2 / 1'], ['19:10', '19 / 10'], ['7:4', '7 / 4'], ['5:3', '5 / 3'], ['8:5', '8 / 5'], ['11:7', '11 / 7'], ['3:2', '3 / 2'], ['7:5', '7 / 5'], ['4:3', '4 / 3'], ['14:11', '14 / 11'], ['1:1', '1 / 1'], ['5:6', '5 / 6'], ['3:4', '3 / 4']]
const SYMBOL_COLORS = ['#D62828', '#FFFFFF', '#F4B400', '#12804A', '#2448D8', '#111827']
const ZONE_ASPECT = '3 / 2'   // zone de drapeau de taille fixe ; seul le drapeau varie dedans

const pts = (arr) => arr.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
const rect = (x, y, w, h) => ({ type: 'rect', x, y, w, h })
const poly = (points) => ({ type: 'poly', points })
function diagBand(x1, y1, x2, y2, t) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1
  const px = (-dy / len) * (t / 2), py = (dx / len) * (t / 2)
  return [[x1 + px, y1 + py], [x2 + px, y2 + py], [x2 - px, y2 - py], [x1 - px, y1 - py]]
}
function bandWidths(n, weights) { const ws = Array(n).fill(1); if (weights === 'center') ws[Math.floor(n / 2)] = 2; else if (weights === 'top') ws[0] = 2; else if (weights === 'bottom') ws[n - 1] = 2; return ws }

// Disposition des etoiles dans un canton.
// 50 suit la vraie grille americaine (9 rangees alternees 6-5) ; 13 le cercle
// du drapeau de 1777 ; les autres nombres tombent dans une grille reguliere.
function cantonStars(n, cw, ch) {
  const out = []
  if (n <= 0) return out
  if (n === 1) { out.push([cw / 2, ch / 2, Math.min(cw, ch) * 0.30]); return out }
  if (n === 13) {
    const r = Math.min(cw, ch) * 0.32
    for (let i = 0; i < 13; i++) {
      const a = -Math.PI / 2 + i * 2 * Math.PI / 13
      out.push([cw / 2 + r * Math.cos(a), ch / 2 + r * Math.sin(a), Math.min(cw, ch) * 0.085])
    }
    return out
  }
  if (n === 50) {
    const rows = 9, mx = cw * 0.06, my = ch * 0.08
    const gw = cw - mx * 2, gh = ch - my * 2
    for (let r = 0; r < rows; r++) {
      const cols = r % 2 === 0 ? 6 : 5
      const y = my + gh * (r + 0.5) / rows
      for (let c = 0; c < cols; c++) {
        const step = gw / 6
        const x = mx + step * (c + 0.5) + (cols === 5 ? step / 2 : 0)
        out.push([x, y, Math.min(step, gh / rows) * 0.34])
      }
    }
    return out
  }
  // grille generique, proche du carre
  const cols = Math.max(1, Math.round(Math.sqrt(n * cw / ch)))
  const rows = Math.ceil(n / cols)
  const mx = cw * 0.08, my = ch * 0.10
  const gw = cw - mx * 2, gh = ch - my * 2
  let k = 0
  for (let r = 0; r < rows && k < n; r++) {
    const inRow = Math.min(cols, n - k)
    for (let c = 0; c < inRow; c++, k++) {
      const x = mx + gw * (c + 0.5) / cols + (inRow < cols ? gw * (cols - inRow) / (2 * cols) : 0)
      const y = my + gh * (r + 0.5) / rows
      out.push([x, y, Math.min(gw / cols, gh / rows) * 0.34])
    }
  }
  return out
}

const STRUCTURES = [
  { id: 'bands', label: { en: 'Bands', fr: 'Bandes' },
    options: {
      dir: { label: { en: 'Direction', fr: 'Sens' }, choices: [['h', 'Horizontal'], ['v', 'Vertical']], default: 'h' },
      count: { label: { en: 'Count', fr: 'Nombre' }, choices: [[2, '2'], [3, '3'], [4, '4'], [5, '5']], default: 3 },
      weights: { label: { en: 'Widths', fr: 'Largeurs' }, choices: [['eq', 'Égales'], ['center', 'Centre'], ['top', 'Haut'], ['bottom', 'Bas']], default: 'eq' },
    },
    regions: (o) => {
      const n = Number(o.count), horiz = o.dir === 'h', ws = bandWidths(n, o.weights), tot = ws.reduce((a, b) => a + b, 0)
      const regs = []; let acc = 0
      for (let i = 0; i < n; i++) { const f0 = acc / tot, f1 = (acc + ws[i]) / tot; acc += ws[i]; regs.push({ id: 'b' + i, shapes: [horiz ? rect(0, f0 * H, W, (f1 - f0) * H) : rect(f0 * W, 0, (f1 - f0) * W, H)] }) }
      return regs
    } },
  { id: 'plain', label: { en: 'Plain', fr: 'Uni' },
    options: { canton: { label: { en: 'Canton', fr: 'Canton' }, choices: [['none', 'Aucun'], ['S', 'S'], ['M', 'M'], ['L', 'L']], default: 'none' } },
    regions: (o) => {
      const base = [{ id: 'field', shapes: [rect(0, 0, W, H)] }]
      if (o.canton === 'none') return base
      const cw = { S: 0.34, M: 0.40, L: 0.50 }[o.canton] * W, ch = { S: 0.38, M: 0.54, L: 0.62 }[o.canton] * H
      return [...base, { id: 'canton', shapes: [rect(0, 0, cw, ch)] }]
    } },
  { id: 'canton', label: { en: 'Canton + field', fr: 'Canton + champ' },
    options: {
      stripes: { label: { en: 'Stripes', fr: 'Rayures' }, choices: [[1, '1'], [7, '7'], [9, '9'], [11, '11'], [13, '13']], default: 13 },
      size: { label: { en: 'Canton size', fr: 'Taille canton' }, choices: [['S', 'S'], ['M', 'M'], ['L', 'L']], default: 'M' },
      // Nombres tires de drapeaux reels : 1 Liberia et Togo, 5 Samoa,
      // 13 le drapeau americain de 1777, 24 celui de 1822, 50 l'actuel.
      stars: { label: { en: 'Stars', fr: 'Étoiles' }, choices: [[0, '0'], [1, '1'], [5, '5'], [13, '13'], [24, '24'], [50, '50']], default: 0 },
    },
    regions: (o) => {
      const n = Number(o.stripes)
      const stripes = Array.from({ length: n }, (_, i) => ({ id: 's' + i, shapes: [rect(0, i * H / n, W, H / n)] }))
      const cw = { S: 0.34, M: 0.40, L: 0.50 }[o.size] * W, ch = { S: 0.38, M: 0.54, L: 0.62 }[o.size] * H
      const regs = [...stripes, { id: 'canton', shapes: [rect(0, 0, cw, ch)] }]
      const ns = Number(o.stars || 0)
      if (ns > 0) {
        // Une seule region : un clic colore toutes les etoiles d'un coup.
        regs.push({ id: 'stars', shapes: cantonStars(ns, cw, ch).map(([x, y, r]) => poly(starPts(x, y, r))) })
      }
      return regs
    } },
  { id: 'cross', label: { en: 'Cross', fr: 'Croix' },
    options: {
      type: { label: { en: 'Type', fr: 'Type' }, choices: [['nordic', 'Nordique'], ['center', 'Centrée']], default: 'nordic' },
      thickness: { label: { en: 'Thickness', fr: 'Épaisseur' }, choices: [['S', 'S'], ['M', 'M'], ['L', 'L']], default: 'M' },
    },
    regions: (o) => {
      const t = { S: 26, M: 38, L: 52 }[o.thickness], vx = o.type === 'nordic' ? W * 0.34 - t / 2 : (W - t) / 2, vy = (H - t) / 2
      return [{ id: 'field', shapes: [rect(0, 0, W, H)] }, { id: 'cross', shapes: [rect(vx, 0, t, H), rect(0, vy, W, t)] }]
    } },
  { id: 'saltire', label: { en: 'Saltire', fr: 'Sautoir' },
    options: {
      count: { label: { en: 'Bands', fr: 'Bandes' }, choices: [[1, '1'], [2, '2 (X)']], default: 2 },
      dir: { label: { en: 'Direction', fr: 'Sens' }, choices: [['down', '↘'], ['up', '↗']], default: 'down' },
      thickness: { label: { en: 'Thickness', fr: 'Épaisseur' }, choices: [['S', 'S'], ['M', 'M'], ['L', 'L']], default: 'M' },
    },
    regions: (o) => {
      const t = { S: 26, M: 38, L: 52 }[o.thickness]
      if (Number(o.count) === 1) {
        if (o.dir === 'up') return [
          { id: 'ul', shapes: [poly([[0, 0], [W, 0], [0, H]])] },
          { id: 'lr', shapes: [poly([[W, 0], [W, H], [0, H]])] },
          { id: 'band', shapes: [poly(diagBand(0, H, W, 0, t))] },
        ]
        return [
          { id: 'ur', shapes: [poly([[0, 0], [W, 0], [W, H]])] },
          { id: 'll', shapes: [poly([[0, 0], [W, H], [0, H]])] },
          { id: 'band', shapes: [poly(diagBand(0, 0, W, H, t))] },
        ]
      }
      const c = [W / 2, H / 2]
      return [
        { id: 'top', shapes: [poly([[0, 0], [W, 0], c])] },
        { id: 'right', shapes: [poly([[W, 0], [W, H], c])] },
        { id: 'bot', shapes: [poly([[W, H], [0, H], c])] },
        { id: 'left', shapes: [poly([[0, H], [0, 0], c])] },
        { id: 'x', shapes: [poly(diagBand(0, 0, W, H, t)), poly(diagBand(0, H, W, 0, t))] },
      ]
    } },
  { id: 'triangle', label: { en: 'Hoist triangle', fr: 'Triangle hampe' },
    options: {
      bands: { label: { en: 'Bands', fr: 'Bandes' }, choices: [[1, '1'], [2, '2'], [3, '3']], default: 3 },
      depth: { label: { en: 'Depth', fr: 'Profondeur' }, choices: [['S', 'S'], ['M', 'M'], ['L', 'L']], default: 'M' },
      // "flat" tronque la pointe en trapeze : c'est la forme du drapeau du
      // Koweit, dont le bord interieur est vertical et non pointu.
      tip: { label: { en: 'Tip', fr: 'Pointe' }, choices: [['point', 'Pointue'], ['flat', 'Droite']], default: 'point' },
    },
    regions: (o) => {
      const n = Number(o.bands), field = Array.from({ length: n }, (_, i) => ({ id: 'b' + i, shapes: [rect(0, i * H / n, W, H / n)] }))
      const d = { S: 0.28, M: 0.42, L: 0.58 }[o.depth] * W
      // Le bord droit s'aligne sur la bande centrale quand il y a 3 bandes.
      const cut = n >= 3 ? H / n : H / 3
      const shape = o.tip === 'flat'
        ? poly([[0, 0], [d, cut], [d, H - cut], [0, H]])
        : poly([[0, 0], [d, H / 2], [0, H]])
      return [...field, { id: 'tri', shapes: [shape] }]
    } },
  { id: 'diagonal', label: { en: 'Diagonal', fr: 'Diagonale' },
    options: { count: { label: { en: 'Splits', fr: 'Séparations' }, choices: [[1, '1'], [2, '2 (croix)']], default: 1 } },
    regions: (o) => {
      if (Number(o.count) === 2) { const c = [W / 2, H / 2]; return [{ id: 't', shapes: [poly([[0, 0], [W, 0], c])] }, { id: 'r', shapes: [poly([[W, 0], [W, H], c])] }, { id: 'b', shapes: [poly([[W, H], [0, H], c])] }, { id: 'l', shapes: [poly([[0, H], [0, 0], c])] }] }
      return [{ id: 'up', shapes: [poly([[0, 0], [W, 0], [W, H]])] }, { id: 'lo', shapes: [poly([[0, 0], [W, H], [0, H]])] }]
    } },
  { id: 'vband', label: { en: 'Hoist band', fr: 'Bande hampe' },
    options: {
      bands: { label: { en: 'Bands', fr: 'Bandes' }, choices: [[2, '2'], [3, '3'], [4, '4']], default: 3 },
      width: { label: { en: 'Band width', fr: 'Largeur bande' }, choices: [['S', 'S'], ['M', 'M'], ['L', 'L']], default: 'M' },
    },
    regions: (o) => {
      const bw = { S: 0.22, M: 0.30, L: 0.40 }[o.width] * W, n = Number(o.bands)
      const bands = Array.from({ length: n }, (_, i) => ({ id: 'b' + i, shapes: [rect(bw, i * H / n, W - bw, H / n)] }))
      return [...bands, { id: 'vband', shapes: [rect(0, 0, bw, H)] }]
    } },
  { id: 'chevron', label: { en: 'Chevron', fr: 'Chevron' },
    options: {
      dir: { label: { en: 'From', fr: 'Depuis' }, choices: [['hoist', 'Hampe'], ['top', 'Haut']], default: 'hoist' },
      depth: { label: { en: 'Depth', fr: 'Profondeur' }, choices: [['S', 'S'], ['M', 'M'], ['L', 'L']], default: 'M' },
    },
    regions: (o) => {
      const d = { S: 0.4, M: 0.6, L: 0.8 }[o.depth]
      if (o.dir === 'top') return [{ id: 'field', shapes: [rect(0, 0, W, H)] }, { id: 'chev', shapes: [poly([[0, 0], [W, 0], [W / 2, H * d]])] }]
      const apex = [W * d, H / 2]
      return [{ id: 'top', shapes: [poly([[0, 0], [W, 0], [W, H / 2], apex])] }, { id: 'bot', shapes: [poly([[0, H], [W, H], [W, H / 2], apex])] }, { id: 'chev', shapes: [poly([[0, 0], apex, [0, H]])] }]
    } },
  { id: 'rhombus', label: { en: 'Rhombus', fr: 'Losange' },
    options: { size: { label: { en: 'Size', fr: 'Taille' }, choices: [['S', 'S'], ['M', 'M'], ['L', 'L']], default: 'M' } },
    regions: (o) => {
      const ix = { S: 0.22, M: 0.16, L: 0.09 }[o.size] * W, iy = { S: 0.20, M: 0.13, L: 0.07 }[o.size] * H
      return [{ id: 'field', shapes: [rect(0, 0, W, H)] }, { id: 'rhomb', shapes: [poly([[W / 2, iy], [W - ix, H / 2], [W / 2, H - iy], [ix, H / 2]])] }]
    } },
  { id: 'serrated', label: { en: 'Serrated', fr: 'Bord dentelé' },
    options: { points: { label: { en: 'Points', fr: 'Pointes' }, choices: [[5, '5'], [8, '8'], [9, '9']], default: 9 } },
    regions: (o) => {
      const n = Number(o.points), bx = W * 0.30, amp = W * 0.06, boundary = [[bx, 0]]
      for (let i = 0; i < n; i++) { boundary.push([bx + amp, (i + 0.5) * H / n]); boundary.push([bx, (i + 1) * H / n]) }
      return [{ id: 'fly', shapes: [rect(0, 0, W, H)] }, { id: 'hoist', shapes: [poly([[0, 0], ...boundary, [0, H]])] }]
    } },
  { id: 'rays', label: { en: 'Rays', fr: 'Rayons' },
    options: {},
    regions: () => { const o0 = [0, H], targets = [[0, 0], [W * 0.5, 0], [W, 0], [W, H * 0.35], [W, H * 0.7], [W, H]]; return targets.slice(0, -1).map((tg, i) => ({ id: 'r' + i, shapes: [poly([o0, tg, targets[i + 1]])] })) } },
  { id: 'pall', label: { en: 'Y-pall', fr: 'Fourche Y' },
    options: {},
    regions: () => [
      { id: 'top', shapes: [poly([[0, 0], [W, 0], [W, 88], [128, 88]])] },
      { id: 'bot', shapes: [poly([[0, H], [W, H], [W, 112], [128, 112]])] },
      { id: 'hoist', shapes: [poly([[0, 32], [96, 100], [0, 168]])] },
      { id: 'ypall', shapes: [{ type: 'path', d: 'M0 0 L128 88 L300 88 L300 112 L128 112 L0 200 L0 168 L96 100 L0 32 Z' }] },
    ] },
  { id: 'double-pennant', label: { en: 'Double-pennant', fr: 'Double fanion' },
    options: {},
    regions: () => {
      // Vraie silhouette du drapeau népalais selon la Constitution du Népal
      // (Article 5, Schedule 1).
      //
      // Approche : on définit la silhouette rouge (inner), puis on calcule
      // la silhouette bleue extérieure (outer) par offset perpendiculaire
      // vers l'EXTÉRIEUR de chaque arête. La silhouette bleue déborde de la
      // silhouette rouge de BORDER pixels tout autour. Le SVG parent utilise
      // un viewBox élargi pour cette forme afin de tout inclure sans clip.
      //
      // Construction officielle en unités où AB = 1 :
      //   C = (0, 4/3)           haut-gauche du hoist
      //   G = (1, √2/2)          pointe fanion supérieur
      //   E = (1 - √2/2, √2/2)   creux central
      //   B = (1, 0)             pointe fanion inférieur
      //   A = (0, 0)             bas-gauche du hoist
      //
      // Mise à l'échelle : AB = H × 3/4 = 150, hauteur du drapeau = 200.
      const AB = H * 3 / 4                                 // 150
      const SQRT2 = Math.SQRT2
      const BORDER = 14                                    // épaisseur bordure bleue

      // Silhouette rouge (5 sommets, sens horaire en SVG)
      const inner = [
        [0,  0],                                            // C
        [AB, H - AB * SQRT2 / 2],                           // G
        [AB * (1 - SQRT2 / 2), H - AB * SQRT2 / 2],         // E
        [AB, H],                                            // B
        [0,  H],                                            // A
      ]

      // Silhouette bleue : offset perpendiculaire vers l'extérieur.
      // Pour un polygone parcouru dans le sens horaire (repère SVG),
      // la normale extérieure d'une arête P1→P2 est (dy, -dx) normalisée.
      const outer = (() => {
        const n = inner.length
        // Étape 1 : calculer les lignes des arêtes décalées vers l'extérieur.
        const edges = []
        for (let i = 0; i < n; i++) {
          const p1 = inner[i], p2 = inner[(i + 1) % n]
          const dx = p2[0] - p1[0], dy = p2[1] - p1[1]
          const L = Math.hypot(dx, dy)
          const nx = dy / L, ny = -dx / L                   // normale extérieure
          // Ligne décalée : ax + by = c avec (a, b) = (nx, ny)
          const c = nx * (p1[0] + nx * BORDER) + ny * (p1[1] + ny * BORDER)
          edges.push([nx, ny, c])
        }
        // Étape 2 : intersecter les arêtes adjacentes pour trouver les sommets.
        const res = []
        for (let i = 0; i < n; i++) {
          const [a1, b1, c1] = edges[(i - 1 + n) % n]
          const [a2, b2, c2] = edges[i]
          const det = a1 * b2 - a2 * b1
          if (Math.abs(det) < 1e-9) { res.push(inner[i]); continue }
          res.push([(c1 * b2 - c2 * b1) / det, (a1 * c2 - a2 * c1) / det])
        }
        return res
      })()

      return [{ id: 'border', shapes: [poly(outer)] }, { id: 'field', shapes: [poly(inner)] }]
    } },
]

const byId = (id) => STRUCTURES.find(s => s.id === id)
const defaultOpts = (s) => Object.fromEntries(Object.entries(s.options).map(([k, v]) => [k, v.default]))
function symbolAnchor(id, o) {
  if (id === 'triangle') { const d = { S: 0.28, M: 0.42, L: 0.58 }[o.depth] * W; return { x: d * 0.36, y: H / 2, size: 46 } }
  if (id === 'vband') { const bw = { S: 0.22, M: 0.30, L: 0.40 }[o.width] * W; return { x: bw / 2, y: H / 2, size: 40 } }
  if (id === 'double-pennant') return { x: 60, y: 52, size: 24 }
  if (id === 'canton' || (id === 'plain' && o.canton !== 'none')) return { x: W / 2, y: H / 2, size: 58 }
  if (id === 'rhombus') return { x: W / 2, y: H / 2, size: 66 }
  return { x: W / 2, y: H / 2, size: 60 }
}
const starPts = (cx, cy, r) => { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r; p.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]) } return p }

function useMobile() {
  const [m, setM] = useState(false)
  useEffect(() => { const mq = window.matchMedia('(max-width: 767px)'); const on = () => setM(mq.matches); on(); mq.addEventListener('change', on); return () => mq.removeEventListener('change', on) }, [])
  return m
}

function Shape({ shape, fill, onClick, thumb }) {
  const common = { fill, stroke: STROKE, strokeWidth: thumb ? 0.5 : 1, style: onClick ? { cursor: 'pointer' } : undefined, onClick }
  if (shape.type === 'rect') return <rect x={shape.x} y={shape.y} width={shape.w} height={shape.h} {...common} />
  if (shape.type === 'path') return <path d={shape.d} {...common} />
  return <polygon points={pts(shape.points)} {...common} />
}
// Proportions reelles de chaque fichier symbole (largeur / hauteur).
// Sans cela les boites de selection resteraient carrees et les dessins
// paraitraient etires des qu'ils ne le sont pas.
function useImageAspects(urls) {
  const [map, setMap] = useState({})
  const key = (urls || []).filter(Boolean).join('|')
  useEffect(() => {
    let alive = true
    const list = key ? key.split('|') : []
    list.forEach((u) => {
      const img = new Image()
      img.onload = () => {
        if (!alive || !img.naturalWidth || !img.naturalHeight) return
        setMap((m) => (m[u] ? m : { ...m, [u]: img.naturalWidth / img.naturalHeight }))
      }
      img.src = u
    })
    return () => { alive = false }
  }, [key])
  return map
}

function StructureSVG({ structure, options, colors, onFill, thumb, anchor, symbols, selected, onSelect, aspect, symbolColor, onSymbolMove, onRemove }) {
  const clipId = useId()
  const svgRef = useRef(null)
  const dragRef = useRef(false)
  const aspects = useImageAspects((symbols || []).map(sy => sy.url))
  const regions = useMemo(() => structure.regions(options), [structure, options])

  // Le drapeau népalais est le seul non-rectangulaire : on masque le fond
  // et le contour du canvas pour n'afficher que sa silhouette. De plus, sa
  // bordure bleue déborde du canvas W×H standard — on utilise donc un viewBox
  // élargi pour l'inclure entièrement.
  const isNonRect = structure.id === 'double-pennant'
  // viewBox pour le drapeau népalais : englobe la silhouette bleue (offset
  // extérieur de ~14px sur les côtés obliques, ~27px au sommet C, ~14px à la base)
  // avec 2px de marge de sécurité tout autour.
  const npVB = { x: -16, y: -29, w: 212, h: 245 }

  // Mode canvas : drapeau au ratio r, CONTENU (meet) dans sa zone -> jamais de débordement, la zone ne bouge pas
  if (aspect) {
    const r = typeof aspect === 'number' ? aspect : (() => { const p = String(aspect).split('/'); return parseFloat(p[0]) / parseFloat(p[1] || '1') })()
    const vh = Math.max(1, Math.round(W / (r || 1.5)))
    const sy = vh / H
    // Pour double-pennant, on utilise un viewBox élargi qui englobe la bordure
    // débordante ET qui respecte la hauteur ajustée au ratio (vh).
    // Le viewBox garde la même marge extérieure (16px à gauche, 29px en haut,
    // et 2px symétriques verticalement) mais adapte sa hauteur totale à vh.
    const vb = isNonRect
      ? `${npVB.x} ${npVB.y} ${npVB.w} ${vh - npVB.y * 2}`
      : `0 0 ${W} ${vh}`
    return (
      <svg ref={svgRef} viewBox={vb} preserveAspectRatio="xMidYMid meet" width="100%" height="100%" style={{ display: 'block', touchAction: onSymbolMove ? 'none' : undefined }}
        onPointerMove={onSymbolMove ? (e) => {
          if (!dragRef.current || !svgRef.current) return
          const cur = (symbols || [])[selected]
          if (!cur || !anchor) return
          const r = svgRef.current.getBoundingClientRect()
          const k = Math.min(r.width / W, r.height / vh)
          const ox = (r.width - W * k) / 2, oy = (r.height - vh * k) / 2
          const x = (e.clientX - r.left - ox) / k, y = (e.clientY - r.top - oy) / k
          if (dragRef.current === 'resize') {
            // Coin tire : la taille suit la distance au centre, ratio conserve.
            const s0 = anchor.size * (cur.scale || 1)
            const ar = cur.url ? (aspects[cur.url] || 1) : 1
            const w0 = ar >= 1 ? s0 : s0 * ar
            const h0 = ar >= 1 ? s0 / ar : s0
            const f = Math.max(Math.abs(x - cur.fx * W) / (w0 / 2 || 1), Math.abs(y - cur.fy * vh) / (h0 / 2 || 1))
            const next = Math.max(14, Math.min(W * 0.85, s0 * f))
            onSymbolMove({ scale: next / anchor.size })
          } else if (dragRef.current === 'rotate') {
            // Angle = direction du curseur autour du centre du symbole.
            // 0 = poignee en haut, donc on decale de 90 degres.
            const ang = Math.atan2(y - cur.fy * vh, x - cur.fx * W) * 180 / Math.PI + 90
            onSymbolMove({ rot: ((Math.round(ang) % 360) + 360) % 360 })
          } else {
            onSymbolMove({ fx: Math.max(0, Math.min(1, x / W)), fy: Math.max(0, Math.min(1, y / vh)) })
          }
        } : undefined}
        onPointerUp={onSymbolMove ? () => { dragRef.current = false } : undefined}
        onPointerLeave={onSymbolMove ? () => { dragRef.current = false } : undefined}>
        <defs><clipPath id={clipId}><rect x="0" y="0" width={W} height={vh} rx="8" /></clipPath></defs>
        <g clipPath={isNonRect ? undefined : `url(#${clipId})`}>
          {!isNonRect && <rect x="0" y="0" width={W} height={vh} fill={NEUTRAL} />}
          <g transform={`scale(1 ${sy})`}>
            {regions.map((rg) => {
              const fill = colors?.[rg.id] || NEUTRAL
              return <g key={rg.id}>{rg.shapes.map((sh, j) => <Shape key={j} shape={sh} fill={fill} onClick={onFill ? () => onFill(rg.id) : undefined} />)}</g>
            })}
          </g>
          {(symbols || []).map((sy, i) => {
            const ar = sy.url ? (aspects[sy.url] || 1) : 1
            const size = (anchor ? anchor.size : 60) * (sy.scale || 1)
            const dw = sy.url ? (ar >= 1 ? size : size * ar) : size
            const dh = sy.url ? (ar >= 1 ? size / ar : size) : size
            const cx = sy.fx * W, cy = sy.fy * vh, hw = dw / 2, hh = dh / 2
            const editable = !!onSymbolMove
            const isSel = editable && i === selected
            const HS = 11, HIT = 30
            const corners = [[cx - hw, cy - hh], [cx + hw, cy - hh], [cx + hw, cy + hh], [cx - hw, cy + hh]]
            return (
              <g key={sy.key || i}>
                <g transform={sy.rot ? `rotate(${sy.rot} ${cx} ${cy})` : undefined}
                   style={editable ? { cursor: 'grab' } : undefined}
                   onPointerDown={editable ? (e) => { e.stopPropagation(); onSelect?.(i); dragRef.current = 'move'; e.currentTarget.setPointerCapture?.(e.pointerId) } : undefined}>
                  {sy.url
                    ? <image href={sy.url} x={cx - hw} y={cy - hh} width={dw} height={dh} preserveAspectRatio="xMidYMid meet" style={{ pointerEvents: 'none' }} />
                    : <polygon points={pts(starPts(cx, cy, size / 2))} fill={symbolColor || DS.gold} stroke="rgba(0,0,0,0.25)" strokeWidth="1" style={{ pointerEvents: 'none' }} />}
                  {editable && <rect x={cx - hw} y={cy - hh} width={dw} height={dh} fill="transparent" />}
                </g>
                {isSel && (() => {
                  // Boutons flottants ancres au symbole (pattern editeur d'image).
                  // Places au-dessus du cadre ; tailles en unites viewBox pour
                  // rester lisibles et cliquables au doigt.
                  const BR = 17
                  // Boutons au-dessus par defaut, en dessous s'il n'y a plus la
                  // place : sinon ils sortent du drapeau des que le symbole est
                  // colle en haut, et deviennent inatteignables au doigt.
                  const abv = cy - hh - BR - 8
                  const by = (abv - BR < 0) ? Math.min(cy + hh + BR + 8, vh - BR - 2) : abv
                  const slots = [cx - BR * 2.4, cx, cx + BR * 2.4]
                  const CtrlBtn = ({ x, onDown, danger, children }) => (
                    <g style={{ cursor: 'pointer' }} onPointerDown={(e) => { e.stopPropagation(); onDown(e) }}>
                      <circle cx={x} cy={by} r={BR} fill={danger ? (DS.danger || '#B23A3A') : DS.navy} stroke="#fff" strokeWidth="1.5" />
                      <g transform={`translate(${x - 8} ${by - 8})`} style={{ pointerEvents: 'none' }} stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">{children}</g>
                    </g>
                  )
                  return (
                    <g>
                      <rect x={cx - hw} y={cy - hh} width={dw} height={dh} fill="none" stroke={DS.navy} strokeWidth="1" strokeDasharray="4 3" opacity="0.6" style={{ pointerEvents: 'none' }} />
                      {corners.map(([hx, hy], c) => (
                        <g key={c} style={{ cursor: (c === 0 || c === 2) ? 'nwse-resize' : 'nesw-resize', touchAction: 'none' }}
                          onPointerDown={(e) => { e.stopPropagation(); onSelect?.(i); dragRef.current = 'resize'; e.currentTarget.setPointerCapture?.(e.pointerId) }}>
                          <rect x={hx - HIT / 2} y={hy - HIT / 2} width={HIT} height={HIT} fill="transparent" />
                          <rect x={hx - HS / 2} y={hy - HS / 2} width={HS} height={HS} rx="2"
                            fill={DS.surface} stroke={DS.navy} strokeWidth="1.5" style={{ pointerEvents: 'none' }} />
                        </g>
                      ))}
                      <CtrlBtn x={slots[0]} onDown={(e) => { onSelect?.(i); dragRef.current = 'rotate'; e.currentTarget.setPointerCapture?.(e.pointerId) }}><path d="M2 8a6 6 0 1 1 1.8 4.3" /><path d="M2 13v-3h3" /></CtrlBtn>
                      <CtrlBtn x={slots[1]} onDown={(e) => { onSelect?.(i); dragRef.current = 'move'; e.currentTarget.setPointerCapture?.(e.pointerId) }}><path d="M8 2v12M2 8h12M8 2 6 4M8 2l2 2M8 14l-2-2M8 14l2-2M2 8l2-2M2 8l2 2M14 8l-2-2M14 8l-2 2" /></CtrlBtn>
                      <CtrlBtn x={slots[2]} onDown={() => onRemove?.(i)} danger><path d="M4 4l8 8M12 4l-8 8" /></CtrlBtn>
                    </g>
                  )
                })()}
              </g>
            )
          })}
        </g>
        {!isNonRect && <rect x="1" y="1" width={W - 2} height={vh - 2} rx="8" fill="none" stroke={DS.borderSolid} strokeWidth="2" />}
      </svg>
    )
  }

  // Mode vignette / défaut
  const vbDefault = isNonRect ? `${npVB.x} ${npVB.y} ${npVB.w} ${npVB.h}` : `0 0 ${W} ${H}`
  return (
    <svg viewBox={vbDefault} preserveAspectRatio="xMidYMid meet" width="100%" style={{ display: 'block', borderRadius: thumb ? 4 : 10, border: (thumb || isNonRect) ? 'none' : `2px solid ${DS.borderSolid}`, background: isNonRect ? 'transparent' : NEUTRAL }}>
      {regions.map((rg, i) => {
        const neutral = thumb ? ['#DAD8D0', '#C9C7BE', '#BCBAB0', '#ADABA1'][i % 4] : NEUTRAL
        const fill = colors?.[rg.id] || neutral
        return <g key={rg.id}>{rg.shapes.map((sh, j) => <Shape key={j} shape={sh} fill={fill} thumb={thumb} onClick={onFill ? () => onFill(rg.id) : undefined} />)}</g>
      })}
    </svg>
  )
}

export default function FlagTemplateBuilder({ locale = 'fr', countryName = 'France', symbolUrl = null, onChange, onValidate, onQuit, ratioChoices = RATIOS, showRatio = true, symbolColor = '#F4B400', symbolAuto = false, symbolPickColor = false, hasSymbol = true, symbolChoices = null, fallbackChoices = null }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const isMobile = useMobile()
  const [structureId, setStructureId] = useState('bands')
  const structure = byId(structureId)
  const [options, setOptions] = useState(() => defaultOpts(structure))
  const [colors, setColors] = useState({})
  const [active, setActive] = useState(PALETTE[0])
  const [custom, setCustom] = useState('#0055A4')
  const [symColor, setSymColor] = useState(symbolColor)
  const [ratio, setRatio] = useState(ratioChoices[0] ? ratioChoices[0][1] : '3 / 2')
  const symFill = symbolPickColor ? symColor : symbolColor

  // ── Symboles poses sur le drapeau ────────────────────────────────────────
  // Un drapeau peut en porter plusieurs : le perroquet ET les etoiles de la
  // Dominique, le taegeuk ET les quatre trigrammes coreens, etc.
  // Chaque entree : { url, fx, fy, scale }. url === null -> etoile dessinee.
  const offered = useMemo(() => {
    // Vrais symboles du drapeau uniquement (sans l'etoile de repli).
    return Array.isArray(symbolChoices) ? symbolChoices.filter(Boolean) : []
  }, [symbolChoices])

  const [placed, setPlaced] = useState(() => {
    if (!symbolAuto) return []
    const auto = Array.isArray(symbolChoices) ? symbolChoices.filter(Boolean) : []
    const a = symbolAnchor(structureId, options)
    return auto.map((url, i) => ({ url, fx: a.x / W, fy: a.y / H, scale: 1, key: 'a' + i }))
  })
  const [selected, setSelected] = useState(0)

  const pushPlaced = (next, sel) => {
    setPlaced(next)
    if (sel !== undefined) setSelected(sel)
    onChange?.(payload({ symbols: next }))
  }
  // Ajoute d'un coup tous les symboles du drapeau, disperses aleatoirement.
  // Si le drapeau n'a aucun symbole, ajoute une etoile par defaut.
  const addAllSymbols = () => {
    // Drapeau sans symbole : on tire au hasard dans le vivier fourni par le jeu
    // plutot que de reposer toujours la meme etoile.
    const pick = fallbackChoices && fallbackChoices.length
      // eslint-disable-next-line react-hooks/purity -- runs in an event handler or timer, not during render
      ? [fallbackChoices[Math.floor(Math.random() * fallbackChoices.length)]]
      : [null]
    const urls = offered.length ? offered : pick
    const rnd = (min, max) => min + Math.random() * (max - min)
    const base = placed.length
    const add = urls.map((url, i) => ({
      url, fx: rnd(0.25, 0.75), fy: rnd(0.25, 0.75), scale: 1, rot: 0, key: 'k' + Date.now() + '_' + (base + i),
    }))
    const next = [...placed, ...add]
    pushPlaced(next, next.length - 1)
  }
  // Pose UN symbole (clic sur une vignette de la barre, mode difficile).
  // Rejouable : recliquer la meme vignette pose une copie supplementaire.
  const addOneSymbol = (url) => {
    const off = placed.length * 0.05
    const next = [...placed, {
      url, fx: Math.min(0.85, 0.4 + off), fy: Math.min(0.85, 0.4 + off), scale: 1, rot: 0,
      // eslint-disable-next-line react-hooks/purity -- runs in an event handler or timer, not during render
      key: 'k' + Date.now() + '_' + placed.length,
    }]
    pushPlaced(next, next.length - 1)
  }
  // patch partiel sur le symbole selectionne : { fx, fy }, { scale } ou { rot }
  const moveSymbol = (patch) => {
    if (selected < 0 || selected >= placed.length) return
    const next = placed.map((sy, i) => (i === selected ? { ...sy, ...patch } : sy))
    pushPlaced(next)
  }

  const payload = (over) => ({ structureId, options, colors, symbols: placed, symbol: placed.length > 0, symbolColor: symFill, ...over })

  function pickStructure(id) { const no = defaultOpts(byId(id)); setStructureId(id); setOptions(no); setColors({}); onChange?.(payload({ structureId: id, options: no, colors: {} })) }
  function setOption(key, val) { const next = { ...options, [key]: val }; setOptions(next); setColors({}); onChange?.(payload({ options: next, colors: {} })) }
  function fill(regionId) { const next = { ...colors, [regionId]: active }; setColors(next); onChange?.(payload({ colors: next })) }

  const SW = isMobile ? 40 : 30
  const chip = (val, label, isOn, on) => (
    <button key={String(val)} onClick={on} style={{ padding: isMobile ? '7px 13px' : '6px 12px', borderRadius: 8, fontSize: isMobile ? 13 : 12, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0, border: isOn ? `2px solid ${DS.navy}` : `1.5px solid ${DS.borderSolid}`, background: isOn ? DS.navy : DS.bgAlt, color: isOn ? '#fff' : DS.navy }}>{label}</button>
  )

  const nameText = (
    <div><div style={{ fontSize: 12, color: DS.muted }}>{t('Draw the flag of', 'Dessine le drapeau de')}</div>
      <div style={{ fontSize: isMobile ? 19 : 22, fontWeight: 800, color: DS.navy, fontFamily: 'var(--font-display, system-ui)' }}>{countryName}</div></div>
  )
  const quitBtn = (
    <button onClick={() => onQuit?.()} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 12px', borderRadius: 9, border: `1.5px solid ${DS.borderSolid}`, background: DS.surface, color: DS.navy, fontSize: 13, fontWeight: 700, cursor: 'pointer', flexShrink: 0 }}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
      {t('Save & exit', 'Quitter')}
    </button>
  )
  const nameHeader = (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>{nameText}{quitBtn}</div>
  )
  const canvasEl = <StructureSVG structure={structure} options={options} colors={colors} onFill={fill}
    anchor={symbolAnchor(structureId, options)} symbols={placed} selected={selected} onSelect={setSelected}
    symbolColor={symFill} aspect={ratio} onSymbolMove={moveSymbol}
    onRemove={(i) => { setSelected(i); const next = placed.filter((_, k) => k !== i); pushPlaced(next, Math.max(0, next.length - 1)) }} />
  const swatchBase = isMobile ? { flex: 1, minWidth: 0, aspectRatio: '1' } : { width: SW, height: SW }
  const paletteEl = (
    <div style={{ display: 'flex', gap: 6, flexWrap: isMobile ? 'nowrap' : 'wrap', alignItems: 'center' }}>
      {PALETTE.map(c => <button key={c} onClick={() => setActive(c)} aria-label={c} style={{ ...swatchBase, borderRadius: 8, background: c, cursor: 'pointer', border: c === '#FFFFFF' ? '1px solid rgba(0,0,0,0.15)' : 'none', outline: active === c ? `2.5px solid ${DS.navy}` : 'none', outlineOffset: 1 }} />)}
      <span style={{ ...swatchBase, position: 'relative', display: 'block' }}>
        <input type="color" value={custom} onChange={e => { setCustom(e.target.value); setActive(e.target.value) }} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }} />
        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', borderRadius: 8, background: custom, border: active === custom && !PALETTE.includes(custom) ? `2.5px solid ${DS.navy}` : '1px dashed ' + DS.borderSolid, color: '#fff', fontSize: 16, fontWeight: 700 }}>+</span>
      </span>
    </div>
  )
  const ratioSection = (
    <div style={{ display: 'flex', gap: 5, ...(isMobile ? { flexWrap: 'nowrap', overflowX: 'auto', flex: 1, minWidth: 0, scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch', paddingBottom: 2 } : { flexWrap: 'wrap' }) }}>{ratioChoices.map(([lbl, val]) => chip(val, lbl, ratio === val, () => setRatio(val)))}</div>
  )
  const templateThumb = (s, big) => (
    <button key={s.id} onClick={() => pickStructure(s.id)} style={{ flexShrink: 0, width: big ? 88 : '100%', scrollSnapAlign: 'start', padding: big ? 4 : 3, borderRadius: 8, cursor: 'pointer', background: DS.bgAlt, border: structureId === s.id ? `2px solid ${DS.navy}` : `1px solid ${DS.borderSolid}` }}>
      <StructureSVG structure={s} options={defaultOpts(s)} colors={{}} thumb />
      <div style={{ fontSize: big ? 12 : 9, fontWeight: 600, color: structureId === s.id ? DS.navy : DS.muted, marginTop: big ? 4 : 3, textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.label[locale] || s.label.en}</div>
    </button>
  )
  const OPT_ROWS = 3, OPT_ROW_H = isMobile ? 40 : 34, OPT_GAP = 7
  const optEntries = Object.entries(structure.options)
  const optionsEl = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: OPT_GAP, height: OPT_ROWS * OPT_ROW_H + (OPT_ROWS - 1) * OPT_GAP }}>
      {optEntries.map(([key, opt]) => (
        <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 8, height: OPT_ROW_H, flexShrink: 0 }}>
          <span style={{ fontSize: 12, color: DS.muted, minWidth: 78, flexShrink: 0 }}>{opt.label[locale] || opt.label.en}</span>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'nowrap', overflowX: 'auto', scrollbarWidth: 'none', flex: 1, minWidth: 0 }}>{opt.choices.map(([val, label]) => chip(val, label, String(options[key]) === String(val), () => setOption(key, val)))}</div>
        </div>
      ))}
      {Array.from({ length: Math.max(0, OPT_ROWS - optEntries.length) }).map((_, i) => (
        <div key={'ph' + i} aria-hidden="true" style={{ height: OPT_ROW_H, flexShrink: 0 }} />
      ))}
    </div>
  )
  // Vignette d'un symbole (image ou etoile dessinee).

  // Le bouton n'apparait que pour les drapeaux SANS symbole (ajoute une etoile),
  // ou tant que rien n'a ete pose. Des que les symboles sont sur le drapeau,
  // tout se pilote directement dessus via les poignees flottantes.
  const noRealSymbols = offered.length === 0
  // Mode difficile (symbolPickColor) : barre de vignettes a reconnaitre.
  // Normal : bouton "Ajouter les symboles" qui pose tout automatiquement.
  const isHard = symbolPickColor
  const showAddButton = placed.length === 0

  // Vignette d'un symbole (image ou etoile dessinee).
  const symThumb = (url, sz = 22) => url
    ? <img src={url} alt="" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
    : <svg width={sz} height={sz} viewBox="0 0 24 24"><polygon points="12,3 14,9.2 20.5,9.2 15.2,13 17.2,19.2 12,15.4 6.8,19.2 8.8,13 3.5,9.2 10,9.2" fill={DS.gold} /></svg>

  const symbolRow = !hasSymbol ? null : isHard ? (
    // ── Mode difficile : liste des symboles (vrais + leurres), a poser au clic ──
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
      <span style={{ fontSize: 12, color: DS.muted, minWidth: 78, flexShrink: 0, paddingTop: 8 }}>{t('Symbols', 'Symboles')}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: '0 0 6px', fontSize: 11, color: DS.muted, fontStyle: 'italic' }}>
          {t('Tap the right symbols to add them.', 'Touche les bons symboles pour les ajouter.')}
        </p>
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4, WebkitOverflowScrolling: 'touch' }}>
          {(offered.length ? offered : [null]).map((url, i) => (
            <button key={(url || 'star') + i} onClick={() => addOneSymbol(url)} title={t('Add', 'Ajouter')}
              style={{ width: 46, height: 46, flexShrink: 0, borderRadius: 8, background: DS.surface, cursor: 'pointer', padding: 5,
                border: `1.5px solid ${DS.borderSolid}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {symThumb(url)}
            </button>
          ))}
        </div>
      </div>
    </div>
  ) : (
    // ── Normal : un bouton qui pose tout, puis ajustement direct sur le drapeau ──
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minHeight: 44 }}>
      <span style={{ fontSize: 12, color: DS.muted, minWidth: 78, flexShrink: 0 }}>{t('Symbols', 'Symboles')}</span>
      {showAddButton ? (
        <button onClick={addAllSymbols}
          style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '10px 16px', borderRadius: 10,
            border: `1.5px solid ${DS.borderSolid}`, background: DS.surface, color: DS.navy, fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
          <span style={{ fontSize: 18, lineHeight: 1 }}>+</span>
          {noRealSymbols ? t('Add a symbol', 'Ajouter un symbole') : t('Add symbols', 'Ajouter les symboles')}
        </button>
      ) : (
        <span style={{ fontSize: 12, color: DS.muted, fontStyle: 'italic' }}>
          {t('Adjust each symbol directly on the flag.', 'Ajuste chaque symbole directement sur le drapeau.')}
        </span>
      )}
      {!showAddButton && noRealSymbols && (
        <button onClick={addAllSymbols} title={t('Add another symbol', 'Ajouter un autre symbole')}
          style={{ width: 36, height: 36, borderRadius: 9, border: `1.5px solid ${DS.borderSolid}`, background: DS.surface, color: DS.navy, fontSize: 20, fontWeight: 700, cursor: 'pointer' }}>+</button>
      )}
    </div>
  )
  const clearBtn = (
    <button onClick={() => { setColors({}); onChange?.(payload({ colors: {} })) }} style={{ flex: 1, padding: 11, borderRadius: 10, border: `1.5px solid ${DS.borderSolid}`, background: DS.surface, color: DS.navy, fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>{t('Clear', 'Effacer')}</button>
  )
  const validateBtn = (
    <button onClick={() => onValidate?.(payload())} style={{ flex: 1.3, padding: 11, borderRadius: 10, border: 'none', background: DS.navy, color: '#fff', fontWeight: 800, fontSize: 14, cursor: 'pointer' }}>{t('Validate', 'Valider')}</button>
  )
  const card = (children, pad = '10px 12px') => <div style={{ background: DS.surface, border: `1px solid ${DS.border}`, borderRadius: 12, padding: pad }}>{children}</div>
  const label = (txt) => <p style={{ margin: '0 0 8px', fontSize: 11, fontWeight: 800, color: DS.muted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{txt}</p>

  // ── MOBILE app-mode : overlay fixe sous le header, aucun scroll ──
  if (isMobile) {
    return (
      <div style={{ position: 'fixed', top: 60, left: 0, right: 0, bottom: 0, zIndex: 5, display: 'flex', flexDirection: 'column', background: DS.bg, overflow: 'hidden', fontFamily: 'var(--font-body, system-ui)' }}>
        <div style={{ flexShrink: 0, padding: '10px 14px 0' }}>{nameHeader}</div>
        <div style={{ flex: 1, minHeight: 90, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '8px 14px' }}>
          <div style={{ width: '100%', height: '100%', maxWidth: 460 }}>{canvasEl}</div>
          {placed.length > 0 && <p style={{ margin: '4px 0 0', fontSize: 11, color: DS.muted, textAlign: 'center', fontStyle: 'italic', flexShrink: 0 }}>{t('Tap a symbol to select it, then drag or use its buttons.', 'Touche un symbole pour le selectionner, puis glisse-le ou utilise les boutons.')}</p>}
        </div>
        <div style={{ flexShrink: 0, background: DS.surface, borderTop: `1px solid ${DS.border}`, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {showRatio && (<div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ fontSize: 13, color: DS.muted, minWidth: 52, flexShrink: 0 }}>{t('Ratio', 'Ratio')}</span>{ratioSection}</div>)}
          <div style={{ position: 'relative' }}>
            <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2, scrollbarWidth: 'none', scrollSnapType: 'x proximity', WebkitOverflowScrolling: 'touch' }}>{STRUCTURES.map(s => templateThumb(s, true))}</div>
            <div style={{ position: 'absolute', top: 0, left: 0, bottom: 2, width: 18, pointerEvents: 'none', background: `linear-gradient(to left, transparent, ${DS.surface})` }} />
            <div style={{ position: 'absolute', top: 0, right: 0, bottom: 2, width: 44, pointerEvents: 'none', background: `linear-gradient(to right, transparent, ${DS.surface})`, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: 2 }}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={DS.muted} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 6 15 12 9 18" /></svg>
            </div>
          </div>
          {optionsEl}
          {symbolRow}
          {paletteEl}
        </div>
        <div style={{ flexShrink: 0, background: DS.surface, borderTop: `1px solid ${DS.border}`, padding: '10px 14px calc(12px + env(safe-area-inset-bottom))', display: 'flex', gap: 8, boxShadow: '0 -4px 16px rgba(14,23,38,0.06)' }}>{clearBtn}{validateBtn}</div>
      </div>
    )
  }

  // ── DESKTOP : Ratio en haut, 3 colonnes égales (Gabarit / Options / Drapeau+Couleur) ──
  return (
    <div style={{ background: DS.bg, borderRadius: 14, padding: 14, fontFamily: 'var(--font-body, system-ui)' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10 }}>{quitBtn}</div>
      <div style={{ display: 'grid', gridTemplateColumns: showRatio ? '0.62fr 1.35fr 1fr 1.1fr' : '1.35fr 1fr 1.1fr', gap: 12, alignItems: 'stretch' }}>

        {/* Col Ratio (moyen / difficile) */}
        {showRatio && card(<>{label(t('Ratio', 'Ratio'))}{ratioSection}</>)}

        {/* Col Gabarit (4 par ligne) */}
        {card(<>{label(t('Template', 'Gabarit'))}<div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>{STRUCTURES.map(s => templateThumb(s, false))}</div></>)}

        {/* Col 2 : Options (symbole inclus) + actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, height: '100%' }}>
          {card(<>{label(t('Options', 'Options'))}{optionsEl}<div style={{ marginTop: 10 }}>{symbolRow}</div></>)}
          <div style={{ display: 'flex', gap: 8 }}>{clearBtn}{validateBtn}</div>
        </div>

        {/* Col 3 : Drapeau puis Couleur */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, height: '100%' }}>
          <div style={{ background: DS.surface, border: `1px solid ${DS.border}`, borderRadius: 12, padding: 14, display: 'flex', flexDirection: 'column' }}>
            <div style={{ marginBottom: 10 }}>{nameText}</div>
            <div style={{ width: '100%', maxWidth: 260, margin: '0 auto', aspectRatio: ZONE_ASPECT }}>{canvasEl}</div>
            <p style={{ margin: '8px 0 0', fontSize: 12, color: DS.muted, textAlign: 'center' }}>{t('Pick a color, then tap the zones.', 'Choisis une couleur, puis tape les zones.')}</p>
            {placed.length > 0 && <p style={{ margin: '4px 0 0', fontSize: 11, color: DS.muted, textAlign: 'center', fontStyle: 'italic' }}>{t('Tap a symbol to select it, then drag or use its buttons.', 'Touche un symbole pour le selectionner, puis glisse-le ou utilise les boutons.')}</p>}
          </div>
          {card(<>{label(t('Active color', 'Couleur active'))}{paletteEl}</>)}
        </div>
      </div>
    </div>
  )
}


// Rasterise un design {structureId, options, colors, symbol} sur un <canvas>
// (pour la comparaison au vrai drapeau via l'algo LAB de FlagDrawing).
function renderDesignToCanvas(canvas, design, symbolImgs) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const s = byId(design.structureId)
  if (!s) return
  ctx.save()
  ctx.scale(canvas.width / W, canvas.height / H)
  for (const rg of s.regions(design.options || {})) {
    const color = design.colors && design.colors[rg.id]
    if (!color) continue
    ctx.fillStyle = color
    for (const sh of rg.shapes) {
      if (sh.type === 'path') { ctx.fill(new Path2D(sh.d)); continue }
      ctx.beginPath()
      if (sh.type === 'rect') ctx.rect(sh.x, sh.y, sh.w, sh.h)
      else sh.points.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])))
      ctx.fill()
    }
  }
  // Tous les symboles poses sont rasterises a leur position et taille, pour
  // que placement et dimension comptent dans la comparaison au vrai drapeau.
  const list = Array.isArray(design.symbols) ? design.symbols : []
  if (list.length) {
    const a = symbolAnchor(design.structureId, design.options || {})
    for (const sy of list) {
      const size = a.size * (sy.scale || 1)
      const cx = (sy.fx != null ? sy.fx : a.x / W) * W
      const cy = (sy.fy != null ? sy.fy : a.y / H) * H
      const img = sy.url && symbolImgs ? symbolImgs[sy.url] : null
      const rot = (sy.rot || 0) * Math.PI / 180
      if (rot) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.translate(-cx, -cy) }
      if (img) {
        // Meme regle que preserveAspectRatio="xMidYMid meet" dans l'editeur.
        const iw = img.naturalWidth || img.width || size
        const ih = img.naturalHeight || img.height || size
        const k = Math.min(size / iw, size / ih)
        const dw = iw * k, dh = ih * k
        try { ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh) } catch {}
      } else if (!sy.url) {
        ctx.fillStyle = design.symbolColor || '#F4B400'
        ctx.beginPath()
        starPts(cx, cy, size / 2).forEach((pt, i) => (i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])))
        ctx.closePath()
        ctx.fill()
      }
      if (rot) ctx.restore()
    }
  }
  ctx.restore()
}

export { STRUCTURES, byId, defaultOpts, symbolAnchor, renderDesignToCanvas }