// components/games/GameArt.js
//
// Small illustration for each game card (home "Learn by playing" block and the
// games page). Pure markup, no state: safe in server and client components.
// Flags come from flagcdn like the rest of the site. Unknown keys fall back to a
// neutral flag silhouette.

const INK = '#0E1726'
const MUTED = '#566173'
const SUNKEN = '#EEF1F5'
const LINE = '#C9D0DA'
const BRAND = '#2448D8'

const flag = (code, w = 160) => `https://flagcdn.com/w${w}/${code}.png`

function Frame({ children, dark = false, height = 112 }) {
  return (
    <span style={{
      height, borderRadius: 12, overflow: 'hidden', display: 'flex',
      alignItems: 'center', justifyContent: 'center', gap: 10,
      backgroundColor: dark ? INK : SUNKEN, position: 'relative',
    }}>
      {children}
    </span>
  )
}

const flagImg = (code, h, extra = {}) => (
  <img src={flag(code)} alt="" loading="lazy"
    style={{ height: h, width: 'auto', display: 'block', borderRadius: 2, boxShadow: '0 0 0 1px rgba(14,23,38,0.10)', ...extra }} />
)

function Mystery({ size = 64 }) {
  return (
    <svg viewBox="0 0 300 200" width={size * 1.5} height={size} aria-hidden="true">
      <defs>
        <pattern id="kf-hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="14" height="14" fill="#1B2638" /><rect width="7" height="14" fill="#151E2E" />
        </pattern>
      </defs>
      <rect x="2" y="2" width="296" height="196" rx="10" fill="url(#kf-hatch)" stroke="rgba(255,255,255,0.3)" strokeWidth="4" strokeDasharray="14 10" />
      <text x="150" y="135" textAnchor="middle" fontFamily="var(--font-display), Inter, sans-serif" fontSize="110" fontWeight="800" fill="#F4B400">?</text>
    </svg>
  )
}

export function CamembertPie({ size = 96 }) {
  // Brazil, from data/countries/color_distribution.json (68.9 / 17.7 / 12.3 / 1.1)
  return (
    <svg viewBox="-2 -2 104 104" width={size} height={size} aria-hidden="true" style={{ display: 'block', flexShrink: 0 }}>
      <path d="M50,50 L50.00,0.00 A50,50 0 1 1 3.63,68.70 Z" fill="#009B3A" />
      <path d="M50,50 L3.63,68.70 A50,50 0 0 1 12.70,16.70 Z" fill="#FEDF00" />
      <path d="M50,50 L12.70,16.70 A50,50 0 0 1 46.55,0.12 Z" fill="#002776" />
      <path d="M50,50 L46.55,0.12 A50,50 0 0 1 50.00,0.00 Z" fill="#FFFFFF" />
    </svg>
  )
}

export default function GameArt({ game, height = 112, locale = 'en' }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  switch (game) {
    case 'daily':
      return <Frame dark height={height}><Mystery size={Math.round(height * 0.55)} /></Frame>

    case 'camembert':
      return <Frame height={height}><CamembertPie size={Math.round(height * 0.8)} /></Frame>

    case 'flagcross': {
      const s = Math.round(height * 0.17)
      const cells = [[0, 0, 'fr'], [0, 1, null], [0, 2, 'jp'], [0, 3, null], [1, 0, null], [1, 3, 'br'], [2, 0, 'ca'], [2, 1, null], [2, 2, null], [2, 3, 'gh']]
      return (
        <Frame dark height={height}>
          <span style={{ display: 'grid', gridTemplateColumns: `repeat(4, ${s}px)`, gridTemplateRows: `repeat(3, ${s}px)`, gap: 4 }}>
            {cells.map(([r, c, iso]) => (
              <span key={`${r}${c}`} style={{ gridRow: r + 1, gridColumn: c + 1, borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center',
                backgroundColor: iso ? 'rgba(255,255,255,0.12)' : 'transparent', border: iso ? 'none' : '1.5px dashed rgba(255,255,255,0.35)' }}>
                {iso && flagImg(iso, Math.round(s * 0.5))}
              </span>
            ))}
          </span>
        </Frame>
      )
    }

    case 'flag-quiz':
      return (
        <Frame height={height}>
          <span style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, padding: 10, width: '78%', height: '86%' }}>
            {['ch', 'jp', 'kr', 'in'].map((c, i) => (
              <span key={c} style={{
                borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center',
                backgroundColor: i === 1 ? '#EBF0FF' : '#FFFFFF',
                boxShadow: i === 1 ? `inset 0 0 0 2px ${BRAND}` : 'none',
              }}>{flagImg(c, Math.round(height * 0.2))}</span>
            ))}
          </span>
        </Frame>
      )

    case 'flag-reveal': {
      const hidden = [0, 2, 3, 4, 5, 7]
      const h = Math.round(height * 0.56)
      return (
        <Frame height={height}>
          <span style={{ position: 'relative', display: 'block', height: h }}>
            {flagImg('ca', h)}
            <span style={{ position: 'absolute', inset: 0, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gridTemplateRows: 'repeat(2, 1fr)' }}>
              {Array.from({ length: 8 }, (_, i) => (
                <span key={i} style={{ backgroundColor: hidden.includes(i) ? LINE : 'transparent', boxShadow: hidden.includes(i) ? 'inset 0 0 0 1px #FFFFFF' : 'none' }} />
              ))}
            </span>
          </span>
        </Frame>
      )
    }

    case 'flag-ranker':
      // Ordered by population: India, Brazil, Japan
      return (
        <Frame height={height}>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '70%' }}>
            {[['in', 'India'], ['br', 'Brazil'], ['jp', 'Japan']].map(([c, n], i) => (
              <span key={c} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '3px 8px', borderRadius: 6, backgroundColor: '#FFFFFF', fontSize: 12, fontWeight: 600, color: INK }}>
                <span style={{ fontFamily: 'var(--font-mono), monospace', color: MUTED, fontSize: 11 }}>{i + 1}</span>
                {flagImg(c, 14)}{locale === 'fr' ? { India: 'Inde', Brazil: 'Brésil', Japan: 'Japon' }[n] : n}
              </span>
            ))}
          </span>
        </Frame>
      )

    case 'flag-locator':
      return (
        <Frame height={height}>
          <svg viewBox="0 0 160 90" width="70%" height="80%" aria-hidden="true">
            <ellipse cx="80" cy="45" rx="74" ry="40" fill="#DCE6F2" />
            <path d="M30 34c10-8 26-10 34-4s4 16-6 18-20 4-26-2-8-8-2-12zM88 22c12-6 30-4 38 4s2 18-10 20-18-4-24-10-10-10-4-14zM96 58c8-4 18-2 20 4s-4 12-12 12-14-10-8-16z" fill="#FFFFFF" />
            <path d="M104 26c-7 0-12 5-12 11 0 9 12 20 12 20s12-11 12-20c0-6-5-11-12-11z" fill={BRAND} />
            <circle cx="104" cy="37" r="4.5" fill="#FFFFFF" />
          </svg>
        </Frame>
      )

    case 'flag-drawing':
      return (
        <Frame height={height}>
          <svg width="96" height="64" viewBox="0 0 120 80" aria-hidden="true">
            <rect x="1" y="1" width="118" height="78" rx="3" fill="#FFFFFF" stroke={LINE} />
            <rect x="1" y="1" width="40" height="78" fill="#0055A4" />
            <line x1="60" y1="4" x2="60" y2="76" stroke={MUTED} strokeDasharray="6 4 2 4" />
            <line x1="4" y1="40" x2="116" y2="40" stroke={MUTED} strokeDasharray="6 4 2 4" />
          </svg>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {['#0055A4', '#FFFFFF', '#EF4135'].map(c => (
              <span key={c} style={{ width: 13, height: 13, borderRadius: 9999, backgroundColor: c, boxShadow: `inset 0 0 0 1px ${LINE}` }} />
            ))}
          </span>
        </Frame>
      )

    case 'past-flag':
      return (
        <Frame height={height}>
          <img src="/flags/history/br-1889-2.svg" alt="" loading="lazy"
            style={{ height: Math.round(height * 0.42), width: 'auto', borderRadius: 2, boxShadow: '0 0 0 1px rgba(14,23,38,0.10)' }} />
          <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
            <span style={{ fontFamily: 'var(--font-mono), monospace', fontSize: 20, color: INK }}>1889</span>
            <span style={{ fontSize: 11, color: MUTED }}>{t('Who flew it?', 'Qui l’a porté ?')}</span>
          </span>
        </Frame>
      )

    default:
      return (
        <Frame height={height}>
          <svg width="72" height="48" viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" rx="2" fill={LINE} /></svg>
        </Frame>
      )
  }
}

// Vignette réduite d'une illustration (menu, défis du jour) : dessinée en grand puis
// réduite, pour garder exactement les mêmes proportions que sur la page Jeux.
export function GameArtMini({ game, width = 56, height = 40, locale = 'en' }) {
  const scale = height / 112
  return (
    <span aria-hidden="true" style={{ width, height, display: 'block', overflow: 'hidden', borderRadius: Math.round(12 * scale + 2), flexShrink: 0, pointerEvents: 'none' }}>
      <span style={{ display: 'block', width: width / scale, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
        <GameArt game={game} height={112} locale={locale} />
      </span>
    </span>
  )
}
