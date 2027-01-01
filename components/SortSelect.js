'use client'

// Compact sort picker shared by the flag listings. Native <select> so it works
// well on touch devices; `wide` is the full-width variant used in drawers.

const INK = '#0E1726'

export default function SortSelect({ value, onChange, options, label, wide = false }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      style={{
        appearance: 'none', WebkitAppearance: 'none', MozAppearance: 'none',
        width: wide ? '100%' : 'auto', maxWidth: '100%', boxSizing: 'border-box',
        minHeight: wide ? '44px' : '36px',
        padding: wide ? '10px 36px 10px 14px' : '6px 32px 6px 12px',
        borderRadius: '10px', border: '1px solid #C9D0DA', backgroundColor: '#FFFFFF',
        color: INK, fontSize: wide ? '16px' : '13px', fontWeight: 600, fontFamily: 'inherit',
        cursor: 'pointer', outline: 'none',
        backgroundImage: "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23566173' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'><polyline points='6 9 12 15 18 9'/></svg>\")",
        backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center',
      }}
    >
      {options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
    </select>
  )
}
