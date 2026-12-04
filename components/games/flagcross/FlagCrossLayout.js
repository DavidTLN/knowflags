'use client'

// Écran de jeu FlagCross : barre du haut, définition active, grille, définitions, pied.
// Sur mobile tout tient dans calc(100dvh - 60px) ; les définitions défilent si besoin.
// Sur ordinateur, la grille et les définitions sont côte à côte.

import { CrossGrid, ActiveClue, ClueList, C } from '@/components/games/flagcross/FlagCrossUI'

const CSS = `
.kf-fc { height: calc(100dvh - 60px); overflow: hidden; overflow: clip; display: flex; flex-direction: column; box-sizing: border-box; font-family: var(--font-body), system-ui, sans-serif; }
.kf-fc *, .kf-fc *::before, .kf-fc *::after { box-sizing: border-box; }
.kf-fc-main { flex: 1; min-height: 0; width: 100%; max-width: 1000px; margin: 0 auto; padding: 10px 16px 0; display: flex; flex-direction: column; gap: 10px; }
.kf-fc-board { flex-shrink: 0; display: flex; justify-content: center; }
.kf-fc-board > div { max-width: min(420px, 100%, calc(100dvh - 330px)) !important; }
.kf-fc-clues { flex: 1; min-height: 0; overflow-y: auto; }
@media (min-width: 900px) {
  .kf-fc-main { flex-direction: row; align-items: flex-start; gap: 28px; padding-top: 20px; }
  .kf-fc-left { flex: 0 0 auto; width: min(460px, calc(100dvh - 220px)); display: flex; flex-direction: column; gap: 12px; }
  .kf-fc-board > div { max-width: 100% !important; }
  .kf-fc-right { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 12px; max-height: 100%; }
}
@media (max-width: 899px) { .kf-fc-left, .kf-fc-right { display: contents; } }
`

export default function FlagCrossLayout({ dark = true, bar, puzzle, placed, selected, activeWord, onCell, onWord, colorOf, ghost, banner, footer, locale, aside }) {
  return (
    <div className="kf-fc" style={{ backgroundColor: dark ? C.ink : C.bg, color: dark ? '#FFFFFF' : C.ink }}>
      <style>{CSS}</style>
      {bar}
      <div className="kf-fc-main">
        <div className="kf-fc-left">
          {activeWord != null && <ActiveClue puzzle={puzzle} wordIdx={activeWord} placed={placed} locale={locale} dark={dark} />}
          <div className="kf-fc-board">
            <CrossGrid puzzle={puzzle} placed={placed} selected={selected} activeWord={activeWord} onCell={onCell} locale={locale} dark={dark} colorOf={colorOf} ghost={ghost} />
          </div>
        </div>
        <div className="kf-fc-right">
          {banner}
          <div className="kf-fc-clues">
            <ClueList puzzle={puzzle} placed={placed} activeWord={activeWord} onWord={onWord} locale={locale} dark={dark} />
            {aside}
          </div>
        </div>
      </div>
      {footer && (
        <div style={{ flexShrink: 0, borderTop: dark ? '1px solid rgba(255,255,255,0.1)' : `1px solid ${C.line}` }}>
          <div style={{ width: '100%', maxWidth: '1000px', margin: '0 auto', padding: '10px 16px calc(12px + env(safe-area-inset-bottom))', display: 'flex', gap: '10px' }}>{footer}</div>
        </div>
      )}
    </div>
  )
}
