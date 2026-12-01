'use client'

// Shared game chrome, built on the Camembert screens:
//   <GameSetup>      config screen: ink hero band (breadcrumb, title, description),
//                    labelled sections, Play button pinned at the bottom on mobile.
//   <ModeCards>      selectable cards with an SVG icon square (no emoji).
//   <ChipGroup>      single or multi-select pills.
//   <RulesList>      short checked rules.
//   <PlayBar>        ink top bar during play: quit | centre | right.
//   <GameOver>       end screen: trophy, headline, stat tiles, actions, history.
// Everything fits the app-like frame calc(100dvh - 60px); long content scrolls
// inside the frame, never the page.

import Link from 'next/link'
import GameIcon from '@/components/games/GameIcon'

export const GC = {
  navy: '#0E1726', navyLight: '#1F2B40', gold: '#F4B400', goldLight: '#FEF3C7', goldDark: '#7A4B00',
  green: '#12804A', greenLight: '#DCF3E6', red: '#D62828', redLight: '#FEE2E2',
  brand: '#2448D8',
  bg: '#F6F7F9', bgAlt: '#FAFBFC', surface: '#FFFFFF', secondary: '#EEF1F5',
  border: 'rgba(14,23,38,0.12)', borderSolid: '#E3E7ED', strong: '#C9D0DA',
  text: '#0E1726', muted: '#566173', light: '#8A94A6', steel: '#A9B4C6',
}

export const GAME_CSS = `
.kf-gs { height: calc(100dvh - 60px); overflow: hidden; overflow: clip; display: flex; flex-direction: column; box-sizing: border-box; font-family: var(--font-body), system-ui, sans-serif; color: ${GC.text}; }
.kf-gs *, .kf-gs *::before, .kf-gs *::after { box-sizing: border-box; }
.kf-gs-col { width: 100%; max-width: 560px; margin: 0 auto; }
.kf-gs-scroll { flex: 1; min-height: 0; overflow-y: auto; -webkit-overflow-scrolling: touch; display: flex; flex-direction: column; }
.kf-gs-btn { transition: background-color 0.12s ease, border-color 0.12s ease, transform 0.12s ease, box-shadow 0.12s ease; }
.kf-gs-btn:active { transform: scale(0.98); }
.kf-gs-btn:focus-visible { outline: 2px solid ${GC.brand}; outline-offset: 2px; }
.kf-gs-modes { display: grid; gap: 8px; grid-template-columns: repeat(var(--n, 2), minmax(0, 1fr)); }
.kf-gs-foot { position: sticky; bottom: 0; background: ${GC.bg}; box-shadow: 0 -10px 12px -10px rgba(14,23,38,0.18); }
@media (max-width: 520px) { .kf-gs-modes[data-stack="1"] { grid-template-columns: 1fr; } }
@media (max-width: 420px) { .kf-hide-narrow { display: none !important; } }
@media (max-height: 640px) { .kf-gs-hero p { display: none; } .kf-gs-rules { display: none !important; } }
@media (min-width: 768px) { .kf-gs-spacer { flex: 0 0 4px !important; } .kf-gs-foot { position: static; box-shadow: none; } }
@media (prefers-reduced-motion: reduce) { .kf-gs-btn { transition: none; } .kf-gs-btn:active { transform: none; } }
`

export const overlineStyle = { margin: 0, fontSize: '12px', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: GC.muted }

export const chipStyle = (active) => ({
  padding: '0 14px', minHeight: '36px', borderRadius: '9999px', fontSize: '13px', fontWeight: 600,
  border: active ? `2px solid ${GC.navy}` : `1.5px solid ${GC.borderSolid}`,
  backgroundColor: active ? GC.navy : GC.secondary, color: active ? 'white' : GC.muted,
  cursor: 'pointer', transition: 'all 0.15s', whiteSpace: 'nowrap', fontFamily: 'inherit',
})

export const bigBtnStyle = (variant = 'primary') => {
  const base = {
    width: '100%', minHeight: '50px', borderRadius: '12px', fontSize: '16px', fontWeight: 800,
    cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
  }
  if (variant === 'secondary') return { ...base, backgroundColor: 'transparent', color: GC.navy, border: `1.5px solid ${GC.strong}`, fontWeight: 700, fontSize: '15px' }
  if (variant === 'light') return { ...base, backgroundColor: 'white', color: GC.navy, border: 'none' }
  if (variant === 'ghostDark') return { ...base, backgroundColor: 'rgba(255,255,255,0.08)', color: 'white', border: '1px solid rgba(255,255,255,0.16)', fontWeight: 700, fontSize: '15px' }
  return { ...base, backgroundColor: GC.navy, color: 'white', border: 'none' }
}

const iconNode = (icon, color) => (typeof icon === 'string' ? <GameIcon name={icon} size={16} color={color} /> : icon ? icon(color) : null)

// ── Config screen ───────────────────────────────────────────────────────────
export function GameSetup({ locale, title, description, badge, children, onPlay, playLabel, playDisabled, footnote, secondary }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  return (
    <div className="kf-gs" style={{ backgroundColor: GC.bg }}>
      <style>{GAME_CSS}</style>
      <div className="kf-gs-hero" style={{ backgroundColor: GC.navy, color: 'white', padding: '14px 16px 16px', flexShrink: 0 }}>
        <div className="kf-gs-col" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <nav style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)' }}>
            <Link prefetch={false} href={`/${locale}/games`} style={{ color: 'rgba(255,255,255,0.5)', textDecoration: 'none' }}>{t('Games', 'Jeux')}</Link>
            <span style={{ color: GC.steel }}> / {title}</span>
          </nav>
          <h1 style={{ margin: 0, fontFamily: 'var(--font-display), system-ui, sans-serif', fontSize: 'clamp(24px, 4vw, 36px)', fontWeight: 800, letterSpacing: '-0.02em', color: 'white' }}>{title}</h1>
          {description && <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.5, color: 'rgba(255,255,255,0.7)' }}>{description}</p>}
          {badge && (
            <span style={{ alignSelf: 'flex-start', marginTop: '4px', padding: '3px 8px', borderRadius: '9999px', backgroundColor: 'rgba(255,255,255,0.1)', color: GC.steel, fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{badge}</span>
          )}
        </div>
      </div>

      <div className="kf-gs-scroll">
        <div className="kf-gs-col" style={{ flex: 1, padding: '14px 16px 0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {children}
          <div className="kf-gs-spacer" style={{ flex: 1, minHeight: '4px' }} />
          <div className="kf-gs-foot" style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '10px 0 calc(14px + env(safe-area-inset-bottom))', flexShrink: 0 }}>
            {footnote && <p style={{ margin: 0, fontSize: '12px', lineHeight: 1.4, color: GC.muted, textAlign: 'center' }}>{footnote}</p>}
            <button type="button" className="kf-gs-btn" onClick={onPlay} disabled={playDisabled}
              style={{ ...bigBtnStyle('primary'), ...(playDisabled ? { backgroundColor: GC.strong, cursor: 'default' } : {}) }}>
              {playLabel || t('Play', 'Jouer')}
            </button>
            {secondary}
          </div>
        </div>
      </div>
    </div>
  )
}

export function SetupSection({ label, right, children }) {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: '8px', flexShrink: 0 }}>
      {(label || right) && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <p style={overlineStyle}>{label}</p>
          {right}
        </div>
      )}
      {children}
    </section>
  )
}

// options: [{ key, label, desc, icon: iconName | (color) => node, meta }]
export function ModeCards({ options, value, onChange, stack }) {
  const n = options.length
  const doStack = stack ?? n >= 3
  return (
    <div className="kf-gs-modes" data-stack={doStack ? '1' : '0'} style={{ '--n': n === 4 ? 2 : Math.min(n, 3) }} role="radiogroup">
      {options.map(o => {
        const on = value === o.key
        return (
          <button key={o.key} type="button" role="radio" aria-checked={on} onClick={() => onChange(o.key)} className="kf-gs-btn"
            style={{ minWidth: 0, minHeight: '64px', padding: '10px 12px', borderRadius: '12px', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit',
              border: on ? `2px solid ${GC.navy}` : `1.5px solid ${GC.borderSolid}`, backgroundColor: on ? GC.surface : GC.bgAlt,
              boxShadow: on ? '0 2px 8px rgba(14,23,38,0.08)' : 'none', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
            <span style={{ width: '30px', height: '30px', borderRadius: '9px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: on ? GC.navy : GC.secondary }}>
              {iconNode(o.icon, on ? 'white' : GC.navy)}
            </span>
            <span style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <span style={{ fontSize: '14px', fontWeight: 800, color: GC.navy }}>{o.label}</span>
              {o.desc && <span style={{ fontSize: '12px', lineHeight: 1.35, color: GC.muted }}>{o.desc}</span>}
              {o.meta && <span style={{ fontSize: '11px', fontWeight: 700, color: GC.muted, marginTop: '2px' }}>{o.meta}</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}

// options: [{ key, label }] ; multi: value is an array (allLabel adds an "All" chip = empty array)
export function ChipGroup({ options, value, onChange, multi = false, allLabel }) {
  const isOn = (k) => (multi ? value.includes(k) : value === k)
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
      {multi && allLabel && (
        <button type="button" aria-pressed={value.length === 0} className="kf-gs-btn" style={chipStyle(value.length === 0)} onClick={() => onChange([])}>{allLabel}</button>
      )}
      {options.map(o => (
        <button key={o.key} type="button" aria-pressed={isOn(o.key)} className="kf-gs-btn" style={chipStyle(isOn(o.key))}
          onClick={() => onChange(multi ? (isOn(o.key) ? value.filter(x => x !== o.key) : [...value, o.key]) : o.key)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function RulesList({ items }) {
  return (
    <ul className="kf-gs-rules" style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '5px', flexShrink: 0 }}>
      {items.map((line, i) => (
        <li key={i} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '13px', lineHeight: 1.4, color: GC.text }}>
          <GameIcon name="check" size={15} color={GC.green} style={{ marginTop: '2px' }} />
          <span>{line}</span>
        </li>
      ))}
    </ul>
  )
}

// ── Play bar (ink) ──────────────────────────────────────────────────────────
export function PlayBar({ locale, onQuit, center, right, light = false, maxWidth }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const fg = light ? GC.navy : 'white'
  return (
    <div style={{ flexShrink: 0, borderBottom: light ? `1px solid ${GC.borderSolid}` : '1px solid rgba(255,255,255,0.08)', backgroundColor: light ? GC.surface : GC.navy }}>
      <div className="kf-gs-col" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '4px 8px 4px 2px', minHeight: '52px', ...(maxWidth ? { maxWidth } : {}) }}>
        <button type="button" aria-label={t('Quit the game', 'Quitter la partie')} onClick={onQuit} className="kf-gs-btn"
          style={{ width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', color: fg, cursor: 'pointer', flexShrink: 0, borderRadius: '10px' }}>
          <GameIcon name="close" size={22} color={fg} />
        </button>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>{center}</div>
        <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>{right}</div>
      </div>
    </div>
  )
}

export const pillStyle = (light = false, tone) => ({
  padding: '6px 12px', borderRadius: '9999px', fontSize: '13px', fontWeight: 800, whiteSpace: 'nowrap',
  backgroundColor: light ? GC.secondary : 'rgba(255,255,255,0.1)',
  color: tone || (light ? GC.navy : 'white'), fontVariantNumeric: 'tabular-nums',
  display: 'inline-flex', alignItems: 'center', gap: '5px',
})

const HEART = 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z'
export function Hearts({ lives, max = 3, size = 18, light = false, label }) {
  return (
    <span aria-label={label} style={{ display: 'flex', gap: '4px' }}>
      {Array.from({ length: max }).map((_, i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ transition: 'transform 0.2s ease', transform: i < lives ? 'scale(1)' : 'scale(0.85)' }}>
          <path d={HEART} fill={i < lives ? '#EF4444' : (light ? GC.borderSolid : 'rgba(255,255,255,0.18)')} />
        </svg>
      ))}
    </span>
  )
}

// ── End screen ──────────────────────────────────────────────────────────────
// stats: [[value, label]] ; history: node (rows) ; cta: GuestSaveCTA node
export function GameOver({ locale, title, headline, subline, stats = [], cta, onPlayAgain, onSettings, playAgainLabel, settingsLabel, history, historyLabel, extra }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  return (
    <div className="kf-gs" style={{ backgroundColor: GC.bg }}>
      <style>{GAME_CSS}</style>
      <div className="kf-gs-col" style={{ flex: 1, minHeight: 0, padding: '16px 16px calc(14px + env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
          <span style={{ width: '52px', height: '52px', borderRadius: '14px', backgroundColor: GC.navy, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <GameIcon name="trophy" size={28} color={GC.gold} />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={overlineStyle}>{title}</p>
            <h1 style={{ margin: 0, fontFamily: 'var(--font-display), system-ui, sans-serif', fontSize: '26px', fontWeight: 800, color: GC.navy, letterSpacing: '-0.02em' }}>{headline}</h1>
            {subline && <p style={{ margin: '2px 0 0', fontSize: '13px', color: GC.muted }}>{subline}</p>}
          </div>
        </div>
        {stats.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(stats.length, 4)}, minmax(0, 1fr))`, gap: '8px', flexShrink: 0 }}>
            {stats.map(([v, l]) => (
              <div key={l} style={{ backgroundColor: GC.surface, borderRadius: '12px', border: `1px solid ${GC.border}`, padding: '10px 6px', textAlign: 'center', minWidth: 0 }}>
                <div style={{ fontSize: '20px', fontWeight: 800, color: GC.navy, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{v}</div>
                <div style={{ fontSize: '11px', color: GC.muted }}>{l}</div>
              </div>
            ))}
          </div>
        )}
        {extra}
        {cta && <div style={{ flexShrink: 0 }}>{cta}</div>}
        <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
          {onPlayAgain && (
            <button type="button" className="kf-gs-btn" style={{ ...bigBtnStyle('primary'), width: 'auto', flex: 1, minWidth: 0 }} onClick={onPlayAgain}>
              {playAgainLabel || t('Play again', 'Rejouer')}
            </button>
          )}
          {onSettings && (
            <button type="button" className="kf-gs-btn" style={{ ...bigBtnStyle('secondary'), width: 'auto', flex: 1, minWidth: 0 }} onClick={onSettings}>
              {settingsLabel || t('Settings', 'Réglages')}
            </button>
          )}
        </div>
        {history && (
          <div style={{ flex: 1, minHeight: '80px', display: 'flex', flexDirection: 'column', backgroundColor: GC.surface, borderRadius: '12px', border: `1px solid ${GC.border}`, overflow: 'hidden' }}>
            <p style={{ ...overlineStyle, padding: '10px 12px 6px', flexShrink: 0 }}>{historyLabel || t('History', 'Historique')}</p>
            <ol style={{ flex: 1, minHeight: 0, overflowY: 'auto', margin: 0, padding: '0 12px 4px', listStyle: 'none' }}>
              {history}
            </ol>
          </div>
        )}
      </div>
    </div>
  )
}

// One history row: flag thumbnail, name, detail line, right value
export function HistoryRow({ first, img, name, detail, detailTone, value, valueTone, ok }) {
  return (
    <li style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '7px 0', borderTop: first ? 'none' : `1px solid ${GC.borderSolid}` }}>
      {img && <img loading="lazy" src={img} alt="" style={{ width: '33px', height: '22px', objectFit: 'cover', borderRadius: '3px', border: `1px solid ${GC.borderSolid}`, flexShrink: 0 }} />}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: '13px', fontWeight: 700, color: GC.navy, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div>
        {detail && <div style={{ fontSize: '11px', color: detailTone || GC.muted }}>{detail}</div>}
      </div>
      {value != null
        ? <span style={{ fontSize: '12px', fontWeight: 800, color: valueTone || GC.navy, flexShrink: 0 }}>{value}</span>
        : ok != null && <GameIcon name={ok ? 'check' : 'wrong'} size={16} color={ok ? GC.green : GC.red} strokeWidth={ok ? 2.6 : 2} />}
    </li>
  )
}
