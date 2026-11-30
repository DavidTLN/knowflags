/**
 * Knowflags Design System — JS tokens (2026 redesign)
 * Source of truth: docs/DESIGN_SYSTEM.md and the CSS variables in app/globals.css.
 *
 * COLOR ARCHITECTURE
 *   Page canvas      → #F6F7F9  (cool light grey)
 *   Cards / surfaces → #FFFFFF
 *   Sunken wells     → #EEF1F5  (flag frames, inactive chips)
 *   Header / Footer  → #0E1726  (ink — also text and dark bands)
 *   Links / actions  → #2448D8  (brand blue)
 *   Accent           → #F4B400  (gold — daily game, rewards, Suggest a flag)
 *
 * Fonts: Schibsted Grotesk (headings, var(--font-display)), Inter (body,
 * var(--font-body)), JetBrains Mono (codes, ratios, hex, years, var(--font-mono)).
 *
 * Usage:
 *   import { C, S, R, T, FW } from '@/lib/ds'
 */

// ── Colors ────────────────────────────────────────────────────────────────────
export const C = {
  ink:         '#0E1726',   // Text, header, footer, dark bands, dark buttons
  inkHover:    '#1F2B40',
  brand:       '#2448D8',   // Links, primary actions, focus
  brandTint:   '#EBF0FF',
  gold:        '#F4B400',   // Accent
  goldTint:    '#FFF4D6',
  goldDark:    '#7A4B00',   // Gold text on light backgrounds
  red:         '#D62828',
  redLight:    '#FEE2E2',
  green:       '#12804A',
  greenLight:  '#DCF3E6',
  blue:        '#2448D8',
  blueLight:   '#EBF0FF',

  // Legacy aliases (older components) — same values as ink
  navy:        '#0E1726',
  navyLight:   '#1F2B40',
  navyDark:    '#0E1726',

  // Neutrals
  bg:          '#F6F7F9',   // Page canvas
  bgAlt:       '#FAFBFC',   // Nested panels
  surface:     '#FFFFFF',   // Cards, modals
  sunken:      '#EEF1F5',   // Flag frames, chips inactive
  secondary:   '#EEF1F5',

  border:      '#E3E7ED',   // Default border
  borderStrong:'#C9D0DA',   // Inputs, outlined buttons
  borderSolid: '#E3E7ED',

  text:        '#0E1726',
  muted:       '#566173',
  light:       '#8A94A6',
}

// ── Shadows ───────────────────────────────────────────────────────────────────
export const S = {
  xs:  '0 1px 3px rgba(14,23,38,0.06)',
  sm:  '0 2px 8px rgba(14,23,38,0.08)',
  md:  '0 4px 16px rgba(14,23,38,0.10)',
  lg:  '0 8px 32px rgba(14,23,38,0.12)',
  xl:  '0 16px 48px rgba(14,23,38,0.18)',
  xxl: '0 24px 64px rgba(14,23,38,0.22)',
}

// ── Border Radius ─────────────────────────────────────────────────────────────
export const R = {
  sm:   '6px',
  md:   '10px',
  lg:   '12px',
  xl:   '16px',
  xxl:  '20px',
  full: '9999px',
}

// ── Type sizes ────────────────────────────────────────────────────────────────
export const T = {
  xs: '11px', sm: '13px', base: '15px', md: '16px',
  lg: '18px', xl: '22px', '2xl': '28px', '3xl': '36px', '4xl': '48px',
}

// ── Font weights ──────────────────────────────────────────────────────────────
export const FW = {
  light: 300, regular: 400, medium: 500, semibold: 600,
  bold: 700, extrabold: 800, black: 900,
}

// ── Transitions ───────────────────────────────────────────────────────────────
export const TR = {
  fast: '0.12s ease', base: '0.2s ease', slow: '0.3s ease',
  spring: '0.28s cubic-bezier(0.32, 0.72, 0, 1)',
}

// ── Composite helpers ─────────────────────────────────────────────────────────

export const chipStyle = (active) => ({
  display: 'inline-flex', alignItems: 'center', gap: '6px',
  padding: '7px 14px', borderRadius: R.full,
  fontSize: T.sm, fontWeight: FW.semibold, cursor: 'pointer',
  border: active ? `2px solid ${C.navy}` : `1.5px solid ${C.borderSolid}`,
  backgroundColor: active ? C.navy : C.secondary,
  color: active ? 'white' : C.muted,
  transition: `all ${TR.fast}`, whiteSpace: 'nowrap',
})

export const cardStyle = (hovered = false) => ({
  backgroundColor: C.surface,
  borderRadius: R.lg,
  border: `1px solid ${C.border}`,
  overflow: 'hidden',
  transition: `transform ${TR.base}, box-shadow ${TR.base}`,
  transform: hovered ? 'translateY(-3px)' : 'translateY(0)',
  boxShadow: hovered ? S.lg : S.xs,
})

export const btnPrimary = (hovered = false) => ({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
  padding: '10px 20px', borderRadius: R.md,
  fontSize: T.sm, fontWeight: FW.semibold, border: 'none',
  cursor: 'pointer', textDecoration: 'none', transition: `all ${TR.fast}`,
  backgroundColor: hovered ? C.navyLight : C.navy, color: 'white',
  boxShadow: S.sm,
})

export const btnSecondary = (hovered = false) => ({
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
  padding: '9px 20px', borderRadius: R.md,
  fontSize: T.sm, fontWeight: FW.semibold, cursor: 'pointer', textDecoration: 'none',
  transition: `all ${TR.fast}`, color: C.navy,
  backgroundColor: hovered ? C.secondary : 'transparent',
  border: `1.5px solid ${C.borderSolid}`,
})

// Small group label (DS 2026): Inter 12px, 600, uppercase, 0.06em, muted. No green overline.
export const sectionLabel = {
  fontSize: '12px', fontWeight: FW.semibold, textTransform: 'uppercase',
  letterSpacing: '0.06em', color: C.muted, margin: '0 0 6px',
}

export const sectionTitle = (isMobile = false) => ({
  margin: 0,
  fontFamily: 'var(--font-display), Inter, sans-serif',
  fontSize: isMobile ? '24px' : '28px',
  fontWeight: FW.bold, color: C.navy, letterSpacing: '-0.02em',
})

export const inputStyle = {
  width: '100%', padding: '11px 14px', borderRadius: R.md,
  border: `1.5px solid ${C.borderSolid}`, backgroundColor: C.surface,
  fontSize: T.sm, color: C.text, outline: 'none',
}