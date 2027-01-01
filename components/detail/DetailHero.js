// components/detail/DetailHero.js
//
// Shared hero band for every flag detail page (countries, regions, cities):
// white band with the breadcrumb and the flag on the left, and on the right a
// meta line (codes, region) with "Report an issue" on the same row, the name
// alone as h1, an optional status badge, an optional lead and the quick facts.
// Pure markup: works in server and client components.

import Link from 'next/link'

const INK = '#0E1726', MUTED = '#566173', LINE = '#E3E7ED', STRONG = '#C9D0DA', BRAND = '#2448D8', SUNKEN = '#EEF1F5'

function Breadcrumb({ items }) {
  return (
    <nav aria-label="Breadcrumb" style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', fontSize: '13px', color: MUTED }}>
      {items.map((it, i) => (
        <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          {it.href
            ? <Link prefetch={false} href={it.href} style={{ color: BRAND, fontWeight: 600, textDecoration: 'none' }}>{it.label}</Link>
            : <span style={{ color: INK, fontWeight: 600 }}>{it.label}</span>}
          {i < items.length - 1 && <span aria-hidden="true">›</span>}
        </span>
      ))}
    </nav>
  )
}

export function ReportButton({ onClick, label, compact = false }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="kf-report-btn"
      style={{ flexShrink: 0, minHeight: compact ? '36px' : '40px', padding: compact ? '0 10px' : '0 14px', display: 'inline-flex', alignItems: 'center', gap: '7px', borderRadius: '10px', border: `1px solid ${STRONG}`, backgroundColor: '#FFFFFF', color: INK, fontSize: '13px', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', transition: 'background-color 0.12s ease' }}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></svg>
      {!compact && label}
    </button>
  )
}

export default function DetailHero({ isMobile, breadcrumb = [], meta = [], name, badge = null, lead = null, flag, facts = [], onReport, reportLabel, credit = null }) {
  const metaLine = (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', minHeight: '40px' }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontFamily: 'var(--font-mono), ui-monospace, monospace', fontSize: '13px', color: MUTED }}>
        {meta.filter(Boolean).map((m, i) => (
          <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
            {i > 0 && <span aria-hidden="true" style={{ width: '1px', height: '14px', backgroundColor: STRONG }} />}
            {m}
          </span>
        ))}
      </span>
      {onReport && <ReportButton onClick={onReport} label={reportLabel} compact={isMobile} />}
    </div>
  )

  const factsGrid = facts.length > 0 && (
    <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: `repeat(${isMobile ? 2 : 3}, minmax(0, 1fr))`, gap: '1px', backgroundColor: LINE, border: `1px solid ${LINE}`, borderRadius: '12px', overflow: 'hidden' }}>
      {facts.map((f, i) => (
        <div key={i} style={{ backgroundColor: '#FFFFFF', padding: isMobile ? '10px 12px' : '12px 14px', minWidth: 0 }}>
          <dt style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: MUTED }}>{f.label}</dt>
          <dd style={{ margin: '2px 0 0', fontSize: isMobile ? '14px' : '15px', fontWeight: 700, color: INK, lineHeight: 1.35, overflowWrap: 'anywhere' }}>{f.value}</dd>
        </div>
      ))}
      {/* Fill the last row so the grid keeps clean borders */}
      {Array.from({ length: (isMobile ? 2 : 3) - (facts.length % (isMobile ? 2 : 3) || (isMobile ? 2 : 3)) }, (_, i) => (
        <div key={'pad' + i} style={{ backgroundColor: '#FFFFFF' }} />
      ))}
    </dl>
  )

  const flagFrame = (
    <div style={{ position: 'relative', borderRadius: '16px', overflow: 'hidden', backgroundColor: SUNKEN }}>
      {flag}
    </div>
  )

  return (
    <section style={{ backgroundColor: '#FFFFFF', borderBottom: `1px solid ${LINE}` }}>
      <div style={{
        maxWidth: '1200px', margin: '0 auto', padding: isMobile ? '14px 16px 20px' : '24px 24px 32px',
        display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0, 1fr)' : 'minmax(0, 1.05fr) minmax(0, 1fr)',
        gap: isMobile ? '14px' : '40px', alignItems: 'center',
      }}>
        {isMobile ? (
          <>
            <Breadcrumb items={breadcrumb} />
            {metaLine}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '-6px' }}>
              <h1 style={{ margin: 0, fontSize: '34px', fontWeight: 800, letterSpacing: '-0.035em', lineHeight: 1.05, color: INK }}>{name}</h1>
              {badge}
            </div>
            {flagFrame}
            {lead && <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.6, color: MUTED }}>{lead}</p>}
            {factsGrid}
            {credit}
          </>
        ) : (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
              <Breadcrumb items={breadcrumb} />
              {flagFrame}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', minWidth: 0 }}>
              {metaLine}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <h1 style={{ margin: 0, fontSize: 'clamp(40px, 4.6vw, 56px)', fontWeight: 800, letterSpacing: '-0.035em', lineHeight: 1, color: INK }}>{name}</h1>
                {badge}
              </div>
              {lead && <p style={{ margin: 0, fontSize: '17px', lineHeight: 1.6, color: MUTED }}>{lead}</p>}
              {factsGrid}
              {credit}
            </div>
          </>
        )}
      </div>
      <style>{`.kf-report-btn:hover{background-color:#F6F7F9!important}`}</style>
    </section>
  )
}
