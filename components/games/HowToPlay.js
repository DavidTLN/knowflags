'use client'

// HowToPlay : fenêtre « Comment jouer » partagée par les jeux.
// <HowToPlay open onClose title steps={[{ title, text }]} footer />
// useHowToPlay(storageKey) l'ouvre tout seul à la première visite.

import { useEffect, useRef, useState } from 'react'
import GameIcon from '@/components/games/GameIcon'

const C = { ink: '#0E1726', muted: '#566173', line: '#E3E7ED', sunken: '#EEF1F5', brand: '#2448D8' }

export function useHowToPlay(storageKey) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    let seen = true
    try { seen = !!window.localStorage.getItem(storageKey) } catch { /* stockage indisponible */ }
    if (!seen) {
      const id = setTimeout(() => setOpen(true), 0)
      try { window.localStorage.setItem(storageKey, '1') } catch { /* rien */ }
      return () => clearTimeout(id)
    }
  }, [storageKey])
  return [open, setOpen]
}

export function HowToPlayButton({ onClick, label, dark = false }) {
  return (
    <button type="button" onClick={onClick} aria-label={label}
      style={{ minHeight: '44px', minWidth: '44px', padding: '0 12px', borderRadius: '10px', display: 'inline-flex', alignItems: 'center', gap: '6px',
        border: dark ? '1px solid rgba(255,255,255,0.2)' : `1.5px solid ${C.line}`, backgroundColor: 'transparent',
        color: dark ? '#FFFFFF' : C.ink, fontSize: '13px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
      <GameIcon name="help" size={16} color={dark ? '#FFFFFF' : C.ink} />
      <span>{label}</span>
    </button>
  )
}

export default function HowToPlay({ open, onClose, title, steps = [], footer, closeLabel = 'OK' }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement
    ref.current?.focus()
    const onKey = (e) => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.() }
  }, [open, onClose])
  if (!open) return null
  return (
    <div role="presentation" onClick={onClose} className="kf-sheet-wrap"
      style={{ position: 'fixed', inset: 0, zIndex: 1000, backgroundColor: 'rgba(14,23,38,0.55)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: '0' }}>
      <style>{`@media (min-width: 768px) { .kf-sheet-wrap { align-items: center !important; padding: 24px !important; } .kf-sheet { border-radius: 20px !important; max-height: calc(100dvh - 48px) !important; } }`}</style>
      <div role="dialog" aria-modal="true" aria-label={title} ref={ref} tabIndex={-1} onClick={e => e.stopPropagation()} className="kf-sheet"
        style={{ width: '100%', maxWidth: '520px', maxHeight: '88dvh', overflowY: 'auto', backgroundColor: '#FFFFFF', borderRadius: '20px 20px 0 0',
          padding: '18px 18px calc(18px + env(safe-area-inset-bottom))', color: C.ink, fontFamily: 'var(--font-body), Inter, system-ui, sans-serif', outline: 'none',
          boxShadow: '0 -8px 32px rgba(14,23,38,0.2)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <h2 style={{ margin: 0, flex: 1, fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: '22px', fontWeight: 800, letterSpacing: '-0.01em' }}>{title}</h2>
          <button type="button" onClick={onClose} aria-label={typeof document !== 'undefined' && document.documentElement.lang === 'fr' ? 'Fermer' : 'Close'}
            style={{ width: '44px', height: '44px', border: 'none', background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <GameIcon name="close" size={20} color={C.ink} />
          </button>
        </div>
        <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {steps.map((s, i) => (
            <li key={i} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
              <span style={{ width: '26px', height: '26px', flexShrink: 0, borderRadius: '9999px', backgroundColor: C.ink, color: '#FFFFFF', fontSize: '13px', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>
              <div style={{ minWidth: 0 }}>
                {s.title && <div style={{ fontSize: '15px', fontWeight: 700, marginBottom: '2px' }}>{s.title}</div>}
                <div style={{ fontSize: '14px', lineHeight: 1.5, color: C.muted }}>{s.text}</div>
              </div>
            </li>
          ))}
        </ol>
        {footer && <div style={{ marginTop: '14px' }}>{footer}</div>}
        <button type="button" onClick={onClose}
          style={{ marginTop: '16px', width: '100%', minHeight: '50px', borderRadius: '12px', border: 'none', backgroundColor: C.ink, color: '#FFFFFF', fontSize: '16px', fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit' }}>
          {closeLabel}
        </button>
      </div>
    </div>
  )
}
