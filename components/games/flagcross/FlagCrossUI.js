'use client'

// Pièces d'interface partagées par FlagCross (mode classique) et FlagCross du jour :
// la grille, la définition active, la liste des définitions et le sélecteur de drapeau.

import { useEffect, useRef, useState } from 'react'
import GameIcon from '@/components/games/GameIcon'
import { GRID, criterionLabel, isCrossing } from '@/lib/flagCross'

export const C = {
  ink: '#0E1726', gold: '#F4B400', brand: '#2448D8', brandSoft: 'rgba(36,72,216,0.30)',
  green: '#12804A', orange: '#E07A00', red: '#D62828', muted: '#566173', line: '#E3E7ED', sunken: '#EEF1F5', bg: '#F6F7F9',
}

const FLAG_OVERRIDES = { af: '/flags/history/af-2021.svg' }
export const flagSrc = (iso, w = 80) => FLAG_OVERRIDES[iso] || `https://flagcdn.com/w${w}/${iso}.png`
export const fold = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// Couleur d'une case du jour : vert du premier coup, orange au 2e essai (ou avec un indice), rouge au-delà
export const tryColor = (cell) => !cell ? null : (cell.tries <= 1 && !cell.hint) ? C.green : cell.tries <= 2 ? C.orange : C.red

// Mot actif d'une case : celui demandé s'il passe par la case, sinon le premier (horizontal d'abord)
export function wordOf(puzzle, cellKey, prefer) {
  const ids = puzzle.cells[cellKey] || []
  if (prefer != null && ids.includes(prefer)) return prefer
  return [...ids].sort((a, b) => (puzzle.words[a].dir === 'a' ? 0 : 1) - (puzzle.words[b].dir === 'a' ? 0 : 1))[0]
}

export function CrossGrid({ puzzle, placed, selected, activeWord, onCell, locale, dark = true, colorOf, ghost = {}, maxSize = 420 }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const numAt = {}
  puzzle.words.forEach(w => { numAt[w.cells[0]] = w.num })
  const inActive = new Set(activeWord != null ? puzzle.words[activeWord].cells : [])
  const keys = Object.keys(puzzle.cells)
  return (
    <div role="grid" aria-label={t('Flag Cross grid', 'Grille Flag Cross')}
      style={{ width: '100%', maxWidth: `min(${maxSize}px, 100%)`, aspectRatio: '1 / 1', display: 'grid', gridTemplateColumns: `repeat(${GRID}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${GRID}, minmax(0, 1fr))`, gap: '4px', margin: '0 auto' }}>
      {keys.map(k => {
        const [r, c] = k.split(',').map(Number)
        const p = placed[k]
        const g = ghost[k]
        const cross = isCrossing(puzzle, k)
        const isSel = selected === k
        const tint = colorOf ? colorOf(k) : null
        const bg = isSel ? C.brand : inActive.has(k) ? C.brandSoft : p ? (dark ? 'rgba(255,255,255,0.08)' : '#FFFFFF') : 'transparent'
        const border = isSel ? `2px solid ${dark ? '#FFFFFF' : C.ink}` : tint ? `2px solid ${tint}` : inActive.has(k) ? `1.5px solid ${C.brand}`
          : p ? `1px solid ${dark ? 'rgba(255,255,255,0.18)' : C.line}` : `1.5px dashed ${dark ? 'rgba(255,255,255,0.3)' : '#A9B4C6'}`
        const words = (puzzle.cells[k] || []).map(wi => `${puzzle.words[wi].num} ${puzzle.words[wi].dir === 'a' ? t('across', 'horizontal') : t('down', 'vertical')}`).join(', ')
        return (
          <button key={k} type="button" role="gridcell" onClick={() => onCell?.(k)}
            aria-label={`${words}${p ? ` : ${p.name}` : ''}${cross ? t(', crossing', ', case croisée') : ''}`}
            style={{ gridRow: r + 1, gridColumn: c + 1, position: 'relative', minWidth: 0, minHeight: 0, padding: 0, borderRadius: '8px', border, backgroundColor: bg,
              boxSizing: 'border-box', cursor: onCell ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background-color 0.12s ease' }}>
            {numAt[k] && <span aria-hidden="true" style={{ position: 'absolute', top: '2px', left: '4px', fontSize: '9px', fontWeight: 800, color: isSel ? '#FFFFFF' : dark ? 'rgba(255,255,255,0.7)' : C.muted, lineHeight: 1 }}>{numAt[k]}</span>}
            {cross && <span aria-hidden="true" style={{ position: 'absolute', top: '4px', right: '4px', width: '6px', height: '6px', borderRadius: '9999px', backgroundColor: C.gold }} />}
            {p && <img src={flagSrc(p.iso, 80)} alt="" style={{ width: '66%', height: '44%', objectFit: 'cover', borderRadius: '3px', boxShadow: '0 0 0 1px rgba(14,23,38,0.15)' }} />}
            {!p && g && <img src={flagSrc(g, 80)} alt="" style={{ width: '66%', height: '44%', objectFit: 'cover', borderRadius: '3px', opacity: 0.45, filter: 'grayscale(0.4)' }} />}
            {tint && <span aria-hidden="true" style={{ position: 'absolute', bottom: '3px', left: '50%', transform: 'translateX(-50%)', width: '40%', height: '3px', borderRadius: '2px', backgroundColor: tint }} />}
          </button>
        )
      })}
    </div>
  )
}

export function ActiveClue({ puzzle, wordIdx, placed, locale, dark = true }) {
  if (wordIdx == null) return null
  const w = puzzle.words[wordIdx]
  const done = w.cells.filter(k => placed[k]).length
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  return (
    <div aria-live="polite" style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 12px', borderRadius: '12px', backgroundColor: C.brand, color: '#FFFFFF' }}>
      <span style={{ fontFamily: 'var(--font-mono), JetBrains Mono, monospace', fontSize: '13px', fontWeight: 700, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: '6px', padding: '2px 7px', flexShrink: 0 }}>
        {w.num} {w.dir === 'a' ? '→' : '↓'}
      </span>
      <span style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: '15px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{criterionLabel(w.crit, locale)}</span>
      <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.85)', flexShrink: 0 }}>{t(`${w.cells.length} flags`, `${w.cells.length} drapeaux`)} | {done}/{w.cells.length}</span>
    </div>
  )
}

export function ClueList({ puzzle, placed, activeWord, onWord, locale, dark = true }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const col = (dir) => puzzle.words.map((w, i) => ({ ...w, i })).filter(w => w.dir === dir).sort((a, b) => a.num - b.num)
  const muted = dark ? 'rgba(255,255,255,0.6)' : C.muted
  const block = (dir, label) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
      <div style={{ fontSize: '11px', fontWeight: 700, color: muted, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '2px' }}>{label}</div>
      {col(dir).map(w => {
        const done = w.cells.filter(k => placed[k]).length
        const full = done === w.cells.length
        const on = activeWord === w.i
        return (
          <button key={w.i} type="button" onClick={() => onWord?.(w.i)}
            style={{ textAlign: 'left', minHeight: '32px', padding: '4px 6px', borderRadius: '8px', border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: '13px', lineHeight: 1.3,
              backgroundColor: on ? (dark ? 'rgba(36,72,216,0.35)' : '#EBF0FF') : 'transparent', color: full ? muted : dark ? '#FFFFFF' : C.ink, display: 'flex', gap: '6px', alignItems: 'baseline' }}>
            <b style={{ color: full ? C.green : 'inherit' }}>{w.num}</b>
            <span style={{ flex: 1, minWidth: 0 }}>{criterionLabel(w.crit, locale)}</span>
            <span style={{ color: muted, fontSize: '12px', flexShrink: 0 }}>{done}/{w.cells.length}</span>
          </button>
        )
      })}
    </div>
  )
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
      {block('a', t('Across', 'Horizontal'))}
      {block('d', t('Down', 'Vertical'))}
    </div>
  )
}

// Sélecteur : recherche d'un pays, puis on le place. Ne dit pas si le pays convient,
// et ne montre pas les drapeaux (ce serait trop facile) : seulement les noms.
export function FlagPicker({ open, onClose, onPick, rules, countries, used, locale, nameOf, hint, onHint, hintLabel, message }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const [q, setQ] = useState('')
  const inputRef = useRef(null)
  useEffect(() => {
    if (!open) return
    const id = setTimeout(() => inputRef.current?.focus(), 50)
    const onKey = (e) => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    return () => { clearTimeout(id); window.removeEventListener('keydown', onKey) }
  }, [open, onClose])
  if (!open) return null
  const f = fold(q.trim())
  const list = f ? countries.filter(c => fold(nameOf(c.iso_code)).includes(f) || fold(c.name_en).includes(f) || fold(c.name_fr).includes(f))
    .sort((a, b) => fold(nameOf(a.iso_code)).indexOf(f) - fold(nameOf(b.iso_code)).indexOf(f) || nameOf(a.iso_code).localeCompare(nameOf(b.iso_code), locale))
    .slice(0, 8) : []
  const first = list.find(c => !used.has(c.iso_code))
  const pick = (iso) => { setQ(''); onPick(iso) }
  return (
    <div role="presentation" onClick={onClose} className="kf-sheet-wrap" style={{ position: 'fixed', inset: 0, zIndex: 900, backgroundColor: 'rgba(14,23,38,0.55)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <style>{`@media (min-width: 768px) { .kf-sheet-wrap { align-items: center !important; padding: 24px !important; } .kf-sheet { border-radius: 20px !important; max-height: calc(100dvh - 48px) !important; } }`}</style>
      <div role="dialog" aria-modal="true" aria-label={t('Choose a flag', 'Choisir un drapeau')} onClick={e => e.stopPropagation()} className="kf-sheet"
        style={{ width: '100%', maxWidth: '520px', maxHeight: '86dvh', display: 'flex', flexDirection: 'column', backgroundColor: '#FFFFFF', borderRadius: '20px 20px 0 0', color: C.ink,
          padding: '10px 16px calc(16px + env(safe-area-inset-bottom))', fontFamily: 'var(--font-body), Inter, system-ui, sans-serif' }}>
        <div style={{ width: '40px', height: '4px', borderRadius: '2px', backgroundColor: C.line, margin: '0 auto 12px' }} />
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginBottom: '10px' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '12px', color: C.muted, marginBottom: '6px' }}>
              {rules.length > 1 ? t('Crossing: this flag must match both', 'Case croisée : ce drapeau doit respecter les deux') : t('This flag must match', 'Ce drapeau doit respecter')}
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {rules.map(r => (
                <span key={r.key} style={{ backgroundColor: C.sunken, fontSize: '13px', fontWeight: 600, padding: '6px 10px', borderRadius: '9999px' }}>{r.label}</span>
              ))}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={t('Close', 'Fermer')}
            style={{ width: '44px', height: '44px', border: 'none', background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <GameIcon name="close" size={20} color={C.ink} />
          </button>
        </div>
        <label htmlFor="fc-search" style={{ fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>{t('Search a country', 'Rechercher un pays')}</label>
        <input id="fc-search" ref={inputRef} value={q} onChange={e => setQ(e.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go"
          onKeyDown={e => { if (e.key === 'Enter' && first) { e.preventDefault(); pick(first.iso_code) } }}
          style={{ height: '48px', padding: '0 14px', borderRadius: '10px', border: `1.5px solid ${C.line}`, fontSize: '16px', outline: 'none', fontFamily: 'inherit', color: C.ink }} />
        {message && <p role="alert" style={{ margin: '8px 0 0', fontSize: '13px', lineHeight: 1.4, color: C.red, fontWeight: 600 }}>{message}</p>}
        <div style={{ flex: 1, minHeight: '120px', overflowY: 'auto', marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {!f && <p style={{ margin: '4px 0', fontSize: '13px', color: C.muted }}>{t('Type a few letters. You will only know if the flag fits once it is placed.', 'Tape quelques lettres. Tu sauras si le drapeau convient une fois placé.')}</p>}
          {f && list.length === 0 && <p style={{ margin: '4px 0', fontSize: '13px', color: C.muted }}>{t('No country matches.', 'Aucun pays ne correspond.')}</p>}
          {list.map(c => {
            const isUsed = used.has(c.iso_code)
            return (
              <button key={c.iso_code} type="button" disabled={isUsed} onClick={() => pick(c.iso_code)}
                style={{ display: 'flex', alignItems: 'center', gap: '12px', minHeight: '48px', padding: '6px 14px', borderRadius: '12px', textAlign: 'left', fontFamily: 'inherit',
                  border: isUsed ? `1px dashed ${C.line}` : `1px solid ${C.line}`, backgroundColor: isUsed ? C.bg : '#FFFFFF', cursor: isUsed ? 'default' : 'pointer' }}>
                <span style={{ flex: 1, fontSize: '15px', fontWeight: 600, color: isUsed ? C.muted : C.ink }}>{nameOf(c.iso_code)}</span>
                {isUsed && <span style={{ fontSize: '12px', color: C.muted }}>{t('already placed', 'déjà placé')}</span>}
              </button>
            )
          })}
        </div>
        {(hint || onHint) && (
          <div style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '10px', backgroundColor: C.bg, borderRadius: '12px', padding: '8px 12px' }}>
            <GameIcon name="bulb" size={18} color={C.muted} />
            <span style={{ flex: 1, fontSize: '13px', lineHeight: 1.4, color: C.muted }}>{hint || t('Stuck? A hint shows the continent and colours of a possible answer.', 'Bloqué ? Un indice montre le continent et les couleurs d’une réponse possible.')}</span>
            {!hint && onHint && (
              <button type="button" onClick={onHint}
                style={{ minHeight: '44px', padding: '0 10px', border: 'none', background: 'none', color: C.brand, fontWeight: 700, fontSize: '14px', cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0 }}>
                {hintLabel || t('Use', 'Utiliser')}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// Texte d'indice pour une case : continent et couleurs d'une réponse possible
const COLOUR_NAMES = { red: ['red', 'rouge'], white: ['white', 'blanc'], blue: ['blue', 'bleu'], yellow: ['yellow', 'jaune'], green: ['green', 'vert'], black: ['black', 'noir'], orange: ['orange', 'orange'], purple: ['purple', 'violet'], maroon: ['maroon', 'bordeaux'] }
const REGION_NAMES = { Africa: ['Africa', 'Afrique'], Americas: ['the Americas', 'Amériques'], Asia: ['Asia', 'Asie'], Europe: ['Europe', 'Europe'], Oceania: ['Oceania', 'Océanie'] }
export function hintText(country, locale) {
  if (!country) return ''
  const i = locale === 'fr' ? 1 : 0
  const cols = (country.colors || []).map(c => COLOUR_NAMES[c]?.[i] || c).join(', ')
  const reg = REGION_NAMES[country.region]?.[i] || country.region
  return locale === 'fr'
    ? `Une réponse possible : ${reg}, couleurs ${cols}, ${country.name_fr?.length || 0} lettres.`
    : `One possible answer: ${reg}, colours ${cols}, ${country.name_en?.length || 0} letters.`
}
