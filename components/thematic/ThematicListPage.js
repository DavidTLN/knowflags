'use client'

// components/thematic/ThematicListPage.js
//
// Listing of one thematic umbrella, laid out like the country list
// (CountryListingPage): title, category switch, a sticky "Filters" sidebar on
// desktop (search, A-Z, accordion sections) and a drawer on mobile, a results
// bar with removable pills, then the grid.
// Filters: type, franchise (fiction), source (fiction), what it represents
// (fiction) and colours. They are kept in the URL so a view can be shared:
// ?category=&type=&franchise=&source=&entity=&colors=&q=&sort=

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Footer from '@/components/Footer'
import { FlagPlaceholder } from '@/components/thematic/FlagThumb'
import { GROUPS, CATEGORIES, SUBTYPES, MEDIA, ENTITIES, groupByKey, pick, subtypeLabel, flagHref } from '@/lib/thematicFlags'

const INK = '#0E1726', MUTED = '#566173', LINE = '#E3E7ED', SUNKEN = '#EEF1F5', BRAND = '#2448D8', LIGHT = '#8A94A6'

const COLOR_OPTIONS = [
  { key: 'red', en: 'Red', fr: 'Rouge', hex: '#ef4444' }, { key: 'blue', en: 'Blue', fr: 'Bleu', hex: '#3b82f6' },
  { key: 'green', en: 'Green', fr: 'Vert', hex: '#22c55e' }, { key: 'yellow', en: 'Yellow', fr: 'Jaune', hex: '#eab308' },
  { key: 'white', en: 'White', fr: 'Blanc', hex: '#E3E7ED' }, { key: 'black', en: 'Black', fr: 'Noir', hex: '#1f2937' },
  { key: 'orange', en: 'Orange', fr: 'Orange', hex: '#f97316' }, { key: 'purple', en: 'Purple', fr: 'Violet', hex: '#7c3aed' },
  { key: 'pink', en: 'Pink', fr: 'Rose', hex: '#F5A9B8' }, { key: 'grey', en: 'Grey', fr: 'Gris', hex: '#9AA3AE' },
  { key: 'brown', en: 'Brown', fr: 'Brun', hex: '#8B5A2B' },
]
const FRANCHISE_PREVIEW = 14
const PARAMS = ['type', 'franchise', 'source', 'entity', 'colors']

const chipStyle = (active) => ({
  minHeight: '34px', padding: '0 13px', display: 'inline-flex', alignItems: 'center', gap: '7px',
  borderRadius: '9999px', fontSize: '13px', fontWeight: 600, cursor: 'pointer', transition: 'background-color 0.15s, color 0.15s',
  whiteSpace: 'nowrap', lineHeight: 1, border: 'none', backgroundColor: active ? INK : SUNKEN, color: active ? '#FFFFFF' : INK,
})

function norm(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export default function ThematicListPage({ groupKey, rows, locale }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const g = groupByKey(groupKey)
  const [cat, setCat] = useState('')
  const [sel, setSel] = useState({ type: [], franchise: [], source: [], entity: [], colors: [] })
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('az')
  const [open, setOpen] = useState({ type: true, franchise: true, source: true, entity: false, colors: false })
  const [allFranchises, setAllFranchises] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 1024)
    check(); window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  // Read the filters from the URL once, then keep the URL in sync.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    setCat(g.categories.includes(p.get('category')) ? p.get('category') : '')
    setSel(Object.fromEntries(PARAMS.map(k => [k, (p.get(k) || '').split(',').filter(Boolean)])))
    setQ(p.get('q') || ''); setSort(p.get('sort') === 'za' ? 'za' : 'az')
    setReady(true)
  }, [g.categories])
  useEffect(() => {
    if (!ready) return
    const p = new URLSearchParams()
    if (cat) p.set('category', cat)
    PARAMS.forEach(k => { if (sel[k].length) p.set(k, sel[k].join(',')) })
    if (q) p.set('q', q)
    if (sort === 'za') p.set('sort', 'za')
    const s = p.toString()
    window.history.replaceState(null, '', window.location.pathname + (s ? '?' + s : ''))
  }, [cat, sel, q, sort, ready])

  const name = (r) => t(r.name_en, r.name_fr)
  const byCat = useMemo(() => Object.fromEntries(g.categories.map(c => [c, rows.filter(r => r.category === c)])), [rows, g.categories])
  const scope = cat ? byCat[cat] : rows

  // Options present in the current category, with counts
  const count = (fn) => {
    const m = {}
    scope.forEach(r => [].concat(fn(r) || []).forEach(k => { if (k) m[k] = (m[k] || 0) + 1 }))
    return m
  }
  const typeCounts = count(r => (r.category === 'fictional' ? null : r.subtype))
  const typeOptions = g.categories.flatMap(c => Object.keys(SUBTYPES[c] || {}).filter(k => c !== 'fictional' && typeCounts[k] && (!cat || cat === c))
    .map(k => ({ key: k, label: subtypeLabel(c, k, locale), n: typeCounts[k] })))
    .filter((o, i, a) => a.findIndex(x => x.key === o.key) === i)
  const franchiseCounts = count(r => r.fiction_universe)
  const franchiseOptions = Object.entries(franchiseCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k, n]) => ({ key: k, label: k, n }))
  const sourceCounts = count(r => (r.category === 'fictional' ? [...(r.fiction_media || []), (r.subtype === 'micronation' || r.subtype === 'conceptual') ? r.subtype : null] : null))
  const sourceOptions = Object.keys(SUBTYPES.fictional).filter(k => sourceCounts[k]).map(k => ({ key: k, label: subtypeLabel('fictional', k, locale), n: sourceCounts[k] }))
  const entityCounts = count(r => r.fiction_entity)
  const entityOptions = Object.keys(ENTITIES).filter(k => entityCounts[k]).map(k => ({ key: k, label: pick(ENTITIES[k], locale), n: entityCounts[k] }))
  const colorCounts = count(r => r.colors)
  const colorOptions = COLOR_OPTIONS.filter(c => colorCounts[c.key])

  const filtered = useMemo(() => {
    const nq = norm(q)
    const list = scope.filter(r => {
      if (sel.type.length && !sel.type.includes(r.subtype)) return false
      if (sel.franchise.length && !sel.franchise.includes(r.fiction_universe)) return false
      if (sel.source.length && !sel.source.some(s => (r.fiction_media || []).includes(s) || r.subtype === s)) return false
      if (sel.entity.length && !sel.entity.includes(r.fiction_entity)) return false
      if (sel.colors.length && !sel.colors.every(c => (r.colors || []).includes(c))) return false
      if (nq && !(norm(r.name_en).includes(nq) || norm(r.name_fr).includes(nq) || norm(r.fiction_universe).includes(nq))) return false
      return true
    })
    list.sort((a, b) => {
      const c = name(a).localeCompare(name(b), locale)
      return sort === 'az' ? c : -c
    })
    return list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, sel, q, sort, locale])

  const toggle = (k, v) => setSel(s => ({ ...s, [k]: s[k].includes(v) ? s[k].filter(x => x !== v) : [...s[k], v] }))
  const clearAll = () => { setSel({ type: [], franchise: [], source: [], entity: [], colors: [] }); setQ('') }
  const pickCat = (c) => { setCat(c); setSel({ type: [], franchise: [], source: [], entity: [], colors: [] }) }
  const activeCount = PARAMS.reduce((n, k) => n + sel[k].length, 0)
  const hasFilters = activeCount > 0 || !!q

  const labelFor = (k, v) => {
    if (k === 'type') return typeOptions.find(o => o.key === v)?.label || v
    if (k === 'source') return subtypeLabel('fictional', v, locale) || v
    if (k === 'entity') return pick(ENTITIES[v], locale) || v
    if (k === 'colors') { const c = COLOR_OPTIONS.find(o => o.key === v); return c ? t(c.en, c.fr) : v }
    return v
  }
  const pills = PARAMS.flatMap(k => sel[k].map(v => ({ id: k + v, label: labelFor(k, v), off: () => toggle(k, v) })))

  const kindOf = (r) => {
    if (r.reality === 'fictional') return [r.fiction_universe, pick(MEDIA[(r.fiction_media || [])[0]], locale)].filter(Boolean).join(' | ')
    return subtypeLabel(r.category, r.subtype, locale) || t(CATEGORIES[r.category]?.en, CATEGORIES[r.category]?.fr)
  }

  // ── Building blocks ────────────────────────────────────────────────────────
  const section = (key, label, body) => (
    <div key={key} style={{ marginBottom: '4px', borderBottom: `1px solid ${LINE}` }}>
      <button type="button" onClick={() => setOpen(o => ({ ...o, [key]: !o[key] }))} aria-expanded={!!open[key]}
        style={{ width: '100%', minHeight: '44px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', background: 'none', border: 'none', cursor: 'pointer' }}>
        <span style={{ fontSize: '12px', fontWeight: 600, color: MUTED, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          {label}{sel[key]?.length ? <span style={{ color: BRAND }}> | {sel[key].length}</span> : null}
        </span>
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke={MUTED} strokeWidth="2.2" strokeLinecap="round"
          style={{ transform: open[key] ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', flexShrink: 0 }}><polyline points="2,4 7,10 12,4" /></svg>
      </button>
      {open[key] && <div style={{ paddingBottom: '16px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>{body}</div>}
    </div>
  )
  const chips = (key, options) => options.map(o => (
    <button key={o.key} type="button" onClick={() => toggle(key, o.key)} aria-pressed={sel[key].includes(o.key)}
      style={{ ...chipStyle(sel[key].includes(o.key)), whiteSpace: 'normal', textAlign: 'left', lineHeight: 1.25, padding: '7px 13px', maxWidth: '100%' }}>
      {o.label}<span style={{ fontFamily: 'var(--font-mono), ui-monospace, monospace', fontSize: '11px', opacity: 0.65 }}>{o.n}</span>
    </button>
  ))

  const filterContent = (
    <>
      {typeOptions.length > 1 && section('type', t('Type', 'Type'), chips('type', typeOptions))}
      {franchiseOptions.length > 0 && section('franchise', t('Franchise', 'Franchise'), (
        <>
          {chips('franchise', allFranchises ? franchiseOptions : franchiseOptions.filter((o, i) => i < FRANCHISE_PREVIEW || sel.franchise.includes(o.key)))}
          {franchiseOptions.length > FRANCHISE_PREVIEW && (
            <button type="button" onClick={() => setAllFranchises(v => !v)}
              style={{ minHeight: '34px', padding: '0 4px', border: 'none', background: 'none', cursor: 'pointer', fontSize: '13px', fontWeight: 600, color: BRAND }}>
              {allFranchises ? t('Show fewer', 'Voir moins') : t(`Show all ${franchiseOptions.length}`, `Voir les ${franchiseOptions.length}`)}
            </button>
          )}
        </>
      ))}
      {sourceOptions.length > 1 && section('source', t('Source', 'Source'), chips('source', sourceOptions))}
      {entityOptions.length > 1 && section('entity', t('What it represents', 'Ce qu’il représente'), chips('entity', entityOptions))}
      {colorOptions.length > 1 && section('colors', t('Colours', 'Couleurs'), colorOptions.map(c => (
        <button key={c.key} type="button" onClick={() => toggle('colors', c.key)} style={chipStyle(sel.colors.includes(c.key))} aria-pressed={sel.colors.includes(c.key)}>
          <span style={{ width: '14px', height: '14px', borderRadius: '50%', backgroundColor: c.hex, flexShrink: 0, boxShadow: 'inset 0 0 0 1px rgba(14,23,38,0.18)' }} />
          {t(c.en, c.fr)}
        </button>
      )))}
    </>
  )

  const searchBox = (big) => (
    <div style={{ position: 'relative', flex: 1 }}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={LIGHT} strokeWidth="2" strokeLinecap="round"
        style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
      <input type="search" value={q} onChange={e => setQ(e.target.value)} aria-label={t('Search', 'Rechercher')}
        placeholder={franchiseOptions.length ? t('Search a flag or a franchise…', 'Rechercher un drapeau ou une franchise…') : t('Search…', 'Rechercher…')}
        style={{ width: '100%', padding: big ? '11px 14px 11px 38px' : '10px 14px 10px 36px', borderRadius: '10px', border: '1px solid #C9D0DA', backgroundColor: '#FFFFFF', fontSize: big ? '16px' : '14px', color: INK, outline: 'none', boxSizing: 'border-box' }} />
    </div>
  )
  const sortButtons = (wide) => (
    <div style={{ display: 'flex', gap: '6px' }}>
      {[['az', 'A→Z'], ['za', 'Z→A']].map(([k, l]) => (
        <button key={k} type="button" onClick={() => setSort(k)} style={{ ...chipStyle(sort === k), padding: wide ? '6px 14px' : '5px 12px', fontSize: '12px', flex: wide ? 1 : 'none', justifyContent: 'center' }}>{l}</button>
      ))}
    </div>
  )

  const resultsBar = (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
      <span style={{ fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: isMobile ? '17px' : '20px', fontWeight: 700, color: INK, marginRight: '4px' }}>
        {filtered.length} {filtered.length === 1 ? t('flag', 'drapeau') : t('flags', 'drapeaux')}
      </span>
      {pills.map(p => (
        <button key={p.id} type="button" onClick={p.off} aria-label={t(`Remove ${p.label}`, `Retirer ${p.label}`)}
          style={{ minHeight: '32px', padding: '0 10px 0 12px', display: 'inline-flex', alignItems: 'center', gap: '6px', borderRadius: '9999px', border: 'none', cursor: 'pointer', backgroundColor: INK, color: '#FFFFFF', fontSize: '13px', fontWeight: 600 }}>
          {p.label}
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      ))}
      {pills.length > 0 && (
        <button type="button" onClick={clearAll} style={{ marginLeft: 'auto', minHeight: '32px', border: 'none', background: 'none', cursor: 'pointer', fontSize: '14px', fontWeight: 600, color: BRAND }}>
          {t('Clear all', 'Tout effacer')}
        </button>
      )}
    </div>
  )

  const tile = (r) => (
    <Link prefetch={false} key={r.slug} href={flagHref(locale, r)} className="kf-ctile"
      style={{ textDecoration: 'none', display: 'flex', flexDirection: 'column', backgroundColor: '#FFFFFF', borderRadius: isMobile ? '12px' : '14px', overflow: 'hidden', border: `1px solid ${LINE}` }}>
      <div style={{ position: 'relative', aspectRatio: '3/2', backgroundColor: SUNKEN, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {r.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.image_url} alt={name(r)} loading="lazy" decoding="async"
            style={{ position: 'absolute', inset: isMobile ? '12px' : '16px', width: isMobile ? 'calc(100% - 24px)' : 'calc(100% - 32px)', height: isMobile ? 'calc(100% - 24px)' : 'calc(100% - 32px)', objectFit: 'contain', display: 'block', filter: 'drop-shadow(0 0 0.6px rgba(14,23,38,0.45))' }} />
        ) : <FlagPlaceholder size={36} />}
      </div>
      <div style={{ padding: isMobile ? '9px 10px 11px' : '11px 14px 13px', display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: isMobile ? '14px' : '15px', fontWeight: 700, color: INK, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name(r)}</p>
        <p style={{ margin: 0, fontSize: isMobile ? '11px' : '12px', color: MUTED, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{kindOf(r)}</p>
      </div>
    </Link>
  )

  // One franchise selected: split its flags by episode (first appearance), oldest first
  const yearOf = (s) => { const m = String(s || '').match(/\((\d{4})\)/); return m ? Number(m[1]) : 9999 }
  const episodes = (() => {
    if (sel.franchise.length !== 1) return null
    const m = new Map()
    filtered.forEach(r => { const k = r.first_appearance || ''; if (!m.has(k)) m.set(k, []); m.get(k).push(r) })
    if (m.size < 2) return null
    return [...m.entries()].sort((a, b) => (yearOf(a[0]) - yearOf(b[0])) || a[0].localeCompare(b[0]))
  })()
  const cards = (list) => (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${isMobile ? 2 : 4}, minmax(0, 1fr))`, gap: isMobile ? '12px' : '16px', alignItems: 'stretch', gridAutoRows: '1fr' }}>
      {list.map(tile)}
    </div>
  )

  const grid = filtered.length === 0 ? (
    <div style={{ textAlign: 'center', padding: '56px 0', color: LIGHT }}>
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke={LIGHT} strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" style={{ margin: '0 auto 12px', display: 'block' }}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
      <p style={{ fontSize: '15px', fontWeight: 600 }}>{t('No flag matches these filters', 'Aucun drapeau ne correspond à ces filtres')}</p>
    </div>
  ) : episodes ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? '24px' : '32px' }}>
      {episodes.map(([ep, list]) => (
        <section key={ep || 'other'}>
          <h2 style={{ display: 'flex', alignItems: 'baseline', gap: '10px', margin: '0 0 12px', fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: isMobile ? '18px' : '20px', fontWeight: 700, color: INK }}>
            {ep || t('Other appearances', 'Autres apparitions')}
            <span style={{ fontFamily: 'var(--font-mono), ui-monospace, monospace', fontSize: '12px', fontWeight: 500, color: MUTED }}>{list.length}</span>
          </h2>
          {cards(list)}
        </section>
      ))}
    </div>
  ) : cards(filtered)

  return (
    <>
      <div style={{ backgroundColor: '#F6F7F9', minHeight: '100vh', fontFamily: 'var(--font-body), system-ui, sans-serif' }}>
        <div style={{ maxWidth: '1240px', margin: '0 auto', padding: isMobile ? '20px 16px 40px' : '36px 24px 64px' }}>

          {/* Title */}
          <nav aria-label="Breadcrumb" style={{ fontSize: '13px', color: MUTED, display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
            <Link prefetch={false} href={`/${locale}/countries`} style={{ color: BRAND, fontWeight: 600, textDecoration: 'none' }}>{t('Flags', 'Drapeaux')}</Link>
            <span aria-hidden="true">›</span><span style={{ color: INK, fontWeight: 600 }}>{t(g.en, g.fr)}</span>
          </nav>
          <div style={{ marginBottom: '16px' }}>
            <h1 style={{ fontSize: isMobile ? '32px' : '44px', fontWeight: 800, color: INK, margin: '0 0 6px', letterSpacing: '-0.035em', lineHeight: 1.05 }}>{t(g.en, g.fr)}</h1>
            <p style={{ margin: 0, fontSize: isMobile ? '15px' : '17px', color: MUTED }}>{cat ? t(CATEGORIES[cat].descEn, CATEGORIES[cat].descFr) : t(g.descEn, g.descFr)}</p>
          </div>

          {/* Category switch (same pattern as Countries / Nations & territories); hidden when the page has one category */}
          {g.categories.length > 1 && <div role="tablist" className="kf-th-tabs" style={{ display: 'inline-flex', gap: '4px', padding: '4px', marginBottom: '20px', borderRadius: '9999px', backgroundColor: SUNKEN, maxWidth: '100%', overflowX: 'auto' }}>
            {[['', t('All', 'Tout'), rows.length], ...g.categories.map(c => [c, t(CATEGORIES[c].en, CATEGORIES[c].fr), byCat[c].length])].map(([val, label, n]) => (
              <button key={val || 'all'} type="button" role="tab" aria-selected={cat === val} onClick={() => pickCat(val)}
                style={{ minHeight: '38px', padding: '0 16px', borderRadius: '9999px', fontSize: '14px', fontWeight: cat === val ? 700 : 600, cursor: 'pointer', whiteSpace: 'nowrap', border: 'none', display: 'inline-flex', alignItems: 'center', gap: '7px',
                  backgroundColor: cat === val ? INK : 'transparent', color: cat === val ? '#FFFFFF' : MUTED, transition: 'all 0.15s' }}>
                {label}<span style={{ fontFamily: 'var(--font-mono), ui-monospace, monospace', fontSize: '11px', opacity: 0.7 }}>{n}</span>
              </button>
            ))}
          </div>}

          {isMobile ? (
            <div>
              <div style={{ position: 'sticky', top: '60px', zIndex: 40, backgroundColor: '#F6F7F9', paddingBottom: '12px', paddingTop: '4px' }}>
                <div style={{ display: 'flex', gap: '10px' }}>
                  {searchBox(true)}
                  <button type="button" onClick={() => setDrawer(true)}
                    style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '0 16px', minHeight: '44px', borderRadius: '10px', cursor: 'pointer', whiteSpace: 'nowrap', fontSize: '14px', fontWeight: 700,
                      border: activeCount ? `2px solid ${INK}` : `1px solid ${LINE}`, backgroundColor: activeCount ? INK : '#FFFFFF', color: activeCount ? '#FFFFFF' : MUTED }}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><line x1="4" y1="6" x2="20" y2="6" /><line x1="7" y1="12" x2="17" y2="12" /><line x1="10" y1="18" x2="14" y2="18" /></svg>
                    {t('Filters', 'Filtres')}
                    {activeCount > 0 && <span style={{ backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: '9999px', fontSize: '11px', fontWeight: 800, padding: '1px 6px' }}>{activeCount}</span>}
                  </button>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>{sortButtons(false)}</div>
              </div>

              {drawer && (
                <div style={{ position: 'fixed', inset: 0, zIndex: 1000 }}>
                  <div onClick={() => setDrawer(false)} style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(2px)' }} />
                  <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 'min(88vw, 380px)', backgroundColor: '#FFFFFF', display: 'flex', flexDirection: 'column', boxShadow: '-8px 0 32px rgba(14,23,38,0.18)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 20px 16px', borderBottom: `1px solid ${LINE}`, flexShrink: 0 }}>
                      <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: INK }}>{t('Filters', 'Filtres')}</h2>
                      <button type="button" onClick={() => setDrawer(false)} aria-label={t('Close', 'Fermer')} style={{ width: '44px', height: '44px', background: 'none', border: 'none', cursor: 'pointer', color: MUTED }}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                      </button>
                    </div>
                    <div style={{ flex: 1, overflowY: 'auto', padding: '8px 20px' }}>{filterContent}</div>
                    <div style={{ padding: '16px 20px', borderTop: `1px solid ${LINE}`, flexShrink: 0, display: 'flex', gap: '10px' }}>
                      {hasFilters && (
                        <button type="button" onClick={() => { clearAll(); setDrawer(false) }}
                          style={{ flex: 1, padding: '13px', borderRadius: '10px', border: `1px solid ${LINE}`, backgroundColor: 'transparent', color: MUTED, fontSize: '14px', fontWeight: 700, cursor: 'pointer' }}>
                          {t('Clear all', 'Tout effacer')}
                        </button>
                      )}
                      <button type="button" onClick={() => setDrawer(false)}
                        style={{ flex: 2, padding: '13px', borderRadius: '10px', border: 'none', backgroundColor: INK, color: '#FFFFFF', fontSize: '14px', fontWeight: 700, cursor: 'pointer' }}>
                        {t(`Show ${filtered.length} flags`, `Voir ${filtered.length} drapeaux`)}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {resultsBar}
              {grid}
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '32px', alignItems: 'flex-start' }}>
              <aside style={{ width: 'min(300px, 100%)', flexShrink: 0, position: 'sticky', top: '76px', alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderRadius: '18px', border: `1px solid ${LINE}`, padding: '24px 20px', maxHeight: 'calc(100vh - 100px)', overflowY: 'auto' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '20px', paddingBottom: '16px', borderBottom: `1px solid ${LINE}` }}>
                  <span style={{ fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: '18px', fontWeight: 700, color: INK }}>{t('Filters', 'Filtres')}</span>
                  {hasFilters && <button type="button" onClick={clearAll} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '13px', color: BRAND, fontWeight: 600 }}>{t('Clear all', 'Tout effacer')}</button>}
                </div>
                <div style={{ display: 'flex', marginBottom: '16px' }}>{searchBox(false)}</div>
                <div style={{ marginBottom: '16px' }}>{sortButtons(true)}</div>
                {filterContent}
              </aside>
              <div style={{ flex: 1, minWidth: 0 }}>
                {resultsBar}
                {grid}
              </div>
            </div>
          )}

          {/* Other families */}
          <div style={{ marginTop: '40px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: INK }}>{t('Other flag families', 'Autres familles de drapeaux')}</h2>
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
              {GROUPS.filter(o => o.key !== g.key).map(o => (
                <Link prefetch={false} key={o.key} href={`/${locale}/flags/${o.key}`} className="kf-ctile"
                  style={{ padding: '16px 18px', borderRadius: '14px', border: `1px solid ${LINE}`, backgroundColor: '#FFFFFF', textDecoration: 'none', color: INK, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: '17px', fontWeight: 700 }}>{t(o.en, o.fr)} →</span>
                  <span style={{ fontSize: '13px', color: MUTED, lineHeight: 1.5 }}>{t(o.descEn, o.descFr)}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
      <style>{`.kf-ctile{transition:transform .2s ease,box-shadow .2s ease}.kf-ctile:hover{transform:translateY(-3px);box-shadow:0 8px 24px rgba(14,23,38,0.12)}.kf-th-tabs::-webkit-scrollbar{display:none}`}</style>
      <Footer />
    </>
  )
}
