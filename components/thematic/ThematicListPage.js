'use client'

// components/thematic/ThematicListPage.js
//
// Listing of one thematic umbrella (3 categories). Filters: category tabs,
// subtype chips, and for fictional flags the source (film, series, game, book...)
// and the kind of entity. Filters live in the URL (?category=&type=&source=&entity=&q=)
// so a filtered view can be shared.

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Footer from '@/components/Footer'
import FlagThumb from '@/components/thematic/FlagThumb'
import { GROUPS, CATEGORIES, SUBTYPES, MEDIA, ENTITIES, groupByKey, pick, subtypeLabel, flagHref } from '@/lib/thematicFlags'

const INK = '#0E1726', MUTED = '#566173', LINE = '#E3E7ED', SUNKEN = '#EEF1F5', BRAND = '#2448D8'

function Chip({ on, onClick, children, count }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      style={{ height: '36px', padding: '0 14px', display: 'inline-flex', alignItems: 'center', gap: '6px', borderRadius: '9999px', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap', fontSize: '13px', fontWeight: 600, backgroundColor: on ? INK : SUNKEN, color: on ? '#FFFFFF' : INK, transition: 'background-color 0.15s ease' }}>
      {children}
      {count != null && <span style={{ fontFamily: 'var(--font-mono), ui-monospace, monospace', fontSize: '11px', opacity: 0.7 }}>{count}</span>}
    </button>
  )
}

function norm(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export default function ThematicListPage({ groupKey, rows, locale }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const g = groupByKey(groupKey)
  const [cat, setCat] = useState('')
  const [type, setType] = useState('')
  const [source, setSource] = useState('')
  const [entity, setEntity] = useState('')
  const [q, setQ] = useState('')
  const [ready, setReady] = useState(false)

  // Read the filters from the URL once, then keep the URL in sync.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    /* eslint-disable react-hooks/set-state-in-effect */
    setCat(g.categories.includes(p.get('category')) ? p.get('category') : '')
    setType(p.get('type') || ''); setSource(p.get('source') || ''); setEntity(p.get('entity') || ''); setQ(p.get('q') || '')
    setReady(true)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [g.categories])
  useEffect(() => {
    if (!ready) return
    const p = new URLSearchParams()
    if (cat) p.set('category', cat); if (type) p.set('type', type); if (source) p.set('source', source); if (entity) p.set('entity', entity); if (q) p.set('q', q)
    const s = p.toString()
    window.history.replaceState(null, '', window.location.pathname + (s ? '?' + s : ''))
  }, [cat, type, source, entity, q, ready])

  const byCat = useMemo(() => Object.fromEntries(g.categories.map(c => [c, rows.filter(r => r.category === c)])), [rows, g.categories])
  const inCat = cat ? byCat[cat] : rows
  const isFiction = cat === 'fictional'

  const typeOptions = useMemo(() => {
    if (!cat || isFiction) return []
    const counts = {}
    inCat.forEach(r => { if (r.subtype) counts[r.subtype] = (counts[r.subtype] || 0) + 1 })
    return Object.keys(SUBTYPES[cat] || {}).filter(k => counts[k]).map(k => ({ key: k, label: subtypeLabel(cat, k, locale), count: counts[k] }))
  }, [cat, inCat, isFiction, locale])

  const sourceOptions = useMemo(() => {
    if (!isFiction) return []
    const counts = {}
    inCat.forEach(r => {
      (r.fiction_media || []).forEach(m => { counts[m] = (counts[m] || 0) + 1 })
      if (r.subtype === 'micronation' || r.subtype === 'conceptual') counts[r.subtype] = (counts[r.subtype] || 0) + 1
    })
    return Object.keys(SUBTYPES.fictional).filter(k => counts[k]).map(k => ({ key: k, label: subtypeLabel('fictional', k, locale), count: counts[k] }))
  }, [inCat, isFiction, locale])

  const entityOptions = useMemo(() => {
    if (!isFiction) return []
    const counts = {}
    inCat.forEach(r => { if (r.fiction_entity) counts[r.fiction_entity] = (counts[r.fiction_entity] || 0) + 1 })
    return Object.keys(ENTITIES).filter(k => counts[k]).map(k => ({ key: k, label: pick(ENTITIES[k], locale), count: counts[k] }))
  }, [inCat, isFiction, locale])

  const shown = useMemo(() => {
    const nq = norm(q)
    return inCat.filter(r => {
      if (type && !isFiction && r.subtype !== type) return false
      if (source && isFiction && !((r.fiction_media || []).includes(source) || r.subtype === source)) return false
      if (entity && isFiction && r.fiction_entity !== entity) return false
      if (nq && !(norm(r.name_en).includes(nq) || norm(r.name_fr).includes(nq) || norm(r.fiction_universe).includes(nq))) return false
      return true
    })
      // Flags with an image first, then the original order
      .sort((a, b) => Number(!!b.image_url) - Number(!!a.image_url))
  }, [inCat, type, source, entity, q, isFiction])

  const pickCat = (c) => { setCat(c); setType(''); setSource(''); setEntity('') }
  const kindOf = (r) => {
    if (r.reality === 'fictional') return [r.fiction_universe, pick(MEDIA[(r.fiction_media || [])[0]], locale)].filter(Boolean).join(' | ')
    return subtypeLabel(r.category, r.subtype, locale) || pick([CATEGORIES[r.category]?.en, CATEGORIES[r.category]?.fr], locale)
  }

  return (
    <>
      <div style={{ backgroundColor: '#F6F7F9', minHeight: '100vh' }}>
        <section style={{ backgroundColor: '#FFFFFF', borderBottom: `1px solid ${LINE}` }}>
          <div style={{ maxWidth: '1200px', margin: '0 auto', padding: 'clamp(20px, 4vw, 36px) clamp(16px, 3vw, 24px) 24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <nav aria-label="Breadcrumb" style={{ fontSize: '13px', color: MUTED, display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <Link prefetch={false} href={`/${locale}/countries`} style={{ color: BRAND, fontWeight: 600, textDecoration: 'none' }}>{t('Flags', 'Drapeaux')}</Link>
              <span aria-hidden="true">›</span><span style={{ color: INK, fontWeight: 600 }}>{t(g.en, g.fr)}</span>
            </nav>
            <h1 style={{ margin: 0, fontSize: 'clamp(30px, 4.4vw, 48px)', fontWeight: 800, letterSpacing: '-0.035em', lineHeight: 1.05, color: INK }}>{t(g.en, g.fr)}</h1>
            <p style={{ margin: 0, maxWidth: '640px', fontSize: '16px', lineHeight: 1.6, color: MUTED }}>{t(g.descEn, g.descFr)}</p>

            {/* Category cards */}
            <div className="kf-th-cats" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px', marginTop: '6px' }}>
              {g.categories.map(c => {
                const on = cat === c
                return (
                  <button key={c} type="button" onClick={() => pickCat(on ? '' : c)} aria-pressed={on}
                    style={{ textAlign: 'left', padding: '14px 16px', minHeight: '44px', borderRadius: '12px', cursor: 'pointer', border: `1px solid ${on ? INK : LINE}`, backgroundColor: on ? INK : '#FFFFFF', color: on ? '#FFFFFF' : INK, display: 'flex', flexDirection: 'column', gap: '4px', transition: 'background-color 0.15s ease' }}>
                    <span style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'baseline' }}>
                      <span style={{ fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: '16px', fontWeight: 700 }}>{t(CATEGORIES[c].en, CATEGORIES[c].fr)}</span>
                      <span style={{ fontFamily: 'var(--font-mono), ui-monospace, monospace', fontSize: '12px', opacity: 0.7 }}>{byCat[c].length}</span>
                    </span>
                    <span className="kf-th-cat-desc" style={{ fontSize: '13px', lineHeight: 1.45, color: on ? 'rgba(255,255,255,0.72)' : MUTED }}>{t(CATEGORIES[c].descEn, CATEGORIES[c].descFr)}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </section>

        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '20px clamp(16px, 3vw, 24px) 56px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Search + filters */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', height: '48px', padding: '0 14px', borderRadius: '12px', backgroundColor: '#FFFFFF', border: '1px solid #C9D0DA', maxWidth: '480px' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={MUTED} strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <input type="search" value={q} onChange={e => setQ(e.target.value)} aria-label={t('Search', 'Rechercher')}
                placeholder={isFiction ? t('Search a flag or a universe', 'Rechercher un drapeau ou un univers') : t('Search a flag', 'Rechercher un drapeau')}
                style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontSize: '15px', color: INK }} />
            </label>

            {typeOptions.length > 1 && (
              <div className="kf-th-row">
                <Chip on={!type} onClick={() => setType('')}>{t('All', 'Tous')}</Chip>
                {typeOptions.map(o => <Chip key={o.key} on={type === o.key} onClick={() => setType(type === o.key ? '' : o.key)} count={o.count}>{o.label}</Chip>)}
              </div>
            )}
            {sourceOptions.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: MUTED }}>{t('Source', 'Source')}</span>
                <div className="kf-th-row">
                  <Chip on={!source} onClick={() => setSource('')}>{t('All', 'Toutes')}</Chip>
                  {sourceOptions.map(o => <Chip key={o.key} on={source === o.key} onClick={() => setSource(source === o.key ? '' : o.key)} count={o.count}>{o.label}</Chip>)}
                </div>
              </div>
            )}
            {entityOptions.length > 1 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: MUTED }}>{t('What it represents', 'Ce qu’il représente')}</span>
                <div className="kf-th-row">
                  <Chip on={!entity} onClick={() => setEntity('')}>{t('All', 'Tous')}</Chip>
                  {entityOptions.map(o => <Chip key={o.key} on={entity === o.key} onClick={() => setEntity(entity === o.key ? '' : o.key)} count={o.count}>{o.label}</Chip>)}
                </div>
              </div>
            )}
          </div>

          <p style={{ margin: 0, fontSize: '14px', color: MUTED }}>
            {t(`${shown.length} flag${shown.length > 1 ? 's' : ''}`, `${shown.length} drapeau${shown.length > 1 ? 'x' : ''}`)}
          </p>

          {shown.length === 0 ? (
            <div style={{ padding: '48px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', backgroundColor: '#FFFFFF', border: `1px solid ${LINE}`, borderRadius: '16px', color: MUTED, textAlign: 'center' }}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#8A94A6" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <span style={{ fontSize: '15px' }}>{t('No flag matches these filters yet.', 'Aucun drapeau ne correspond encore à ces filtres.')}</span>
            </div>
          ) : (
            <div className="kf-th-grid">
              {shown.map(r => (
                <Link prefetch={false} key={r.slug} href={flagHref(locale, r)} className="kf-th-tile"
                  style={{ display: 'flex', flexDirection: 'column', textDecoration: 'none', backgroundColor: '#FFFFFF', border: `1px solid ${LINE}`, borderRadius: '14px', overflow: 'hidden', color: INK }}>
                  <FlagThumb src={r.image_url} alt={t(r.name_en, r.name_fr)} />
                  <span style={{ padding: '10px 12px 12px', display: 'flex', flexDirection: 'column', gap: '3px', minWidth: 0 }}>
                    <span style={{ fontSize: '14px', fontWeight: 700, lineHeight: 1.3 }}>{t(r.name_en, r.name_fr)}</span>
                    <span style={{ fontSize: '12px', color: MUTED, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{kindOf(r)}</span>
                  </span>
                </Link>
              ))}
            </div>
          )}

          {/* Other umbrellas */}
          <div style={{ marginTop: '24px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: INK }}>{t('Other flag families', 'Autres familles de drapeaux')}</h2>
            <div className="kf-th-other">
              {GROUPS.filter(o => o.key !== g.key).map(o => (
                <Link prefetch={false} key={o.key} href={`/${locale}/flags/${o.key}`} className="kf-th-tile"
                  style={{ padding: '16px 18px', borderRadius: '14px', border: `1px solid ${LINE}`, backgroundColor: '#FFFFFF', textDecoration: 'none', color: INK, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: '17px', fontWeight: 700 }}>{t(o.en, o.fr)} →</span>
                  <span style={{ fontSize: '13px', color: MUTED, lineHeight: 1.5 }}>{t(o.descEn, o.descFr)}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
      <style>{`
        .kf-th-row{display:flex;flex-wrap:wrap;gap:8px}
        .kf-th-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px}
        .kf-th-other{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
        .kf-th-tile{transition:transform .15s ease,box-shadow .15s ease}
        .kf-th-tile:hover{transform:translateY(-3px);box-shadow:0 8px 20px rgba(14,23,38,0.10)}
        @media (max-width:767px){
          .kf-th-cats{grid-template-columns:1fr!important}
          .kf-th-cat-desc{display:none}
          .kf-th-row{flex-wrap:nowrap;overflow-x:auto;margin:0 -16px;padding:0 16px;scrollbar-width:none}
          .kf-th-row::-webkit-scrollbar{display:none}
          .kf-th-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
          .kf-th-other{grid-template-columns:1fr}
        }
      `}</style>
      <Footer />
    </>
  )
}
