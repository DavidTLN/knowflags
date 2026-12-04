'use client'

// components/home/FlagFinder.js
//
// Home "Find a flag by how it looks" module (version A of the redesign):
// filters on the left (type, colours, symbols, shape), live results on the
// right. Every result says what kind of flag it is under its name.
//
// Data: rows from the `countries` table (server props), then every other flag of
// the base, loaded in the browser after the first paint: regions, cities,
// thematic and historical flags. Their colours come from public/data/flag-colors.json
// (worked out from the images by scripts/games/build_flag_index.mjs); only countries
// have symbols (thematic flags too) and shapes, so a symbol filter keeps
// countries and thematic flags, a shape filter keeps countries only.

import { useEffect, useMemo, useRef, useState } from 'react'
import { track } from '@/lib/track'
import Link from 'next/link'
import { createClient } from '@/lib/supabase-client'
import { flagHref } from '@/lib/thematicFlags'

const INK = '#0E1726', MUTED = '#566173', LINE = '#E3E7ED', STRONG = '#C9D0DA', SUNKEN = '#EEF1F5', BRAND = '#2448D8'

const TYPES = [
  { key: 'all', en: 'All flags', fr: 'Tous les drapeaux' },
  { key: 'sovereign', en: 'Countries', fr: 'Pays' },
  { key: 'other', en: 'Territories', fr: 'Territoires' },
  { key: 'sub', en: 'Regions and cities', fr: 'Régions et villes' },
  { key: 'thematic', en: 'Thematic', fr: 'Thématiques' },
  { key: 'history', en: 'Historical', fr: 'Historiques' },
]

const COLORS = [
  { key: 'red', en: 'Red', fr: 'Rouge', hex: '#CE1126' },
  { key: 'white', en: 'White', fr: 'Blanc', hex: '#FFFFFF' },
  { key: 'blue', en: 'Blue', fr: 'Bleu', hex: '#0033A0' },
  { key: 'green', en: 'Green', fr: 'Vert', hex: '#007A3D' },
  { key: 'yellow', en: 'Yellow', fr: 'Jaune', hex: '#FCD116' },
  { key: 'black', en: 'Black', fr: 'Noir', hex: '#000000' },
  { key: 'orange', en: 'Orange', fr: 'Orange', hex: '#FF8200' },
  { key: 'purple', en: 'Purple', fr: 'Violet', hex: '#6B2D8F' },
]

const SYMBOLS = [
  { key: 'Star', en: 'Star', fr: 'Étoile' },
  { key: 'Cross', en: 'Cross', fr: 'Croix' },
  { key: 'Crescent', en: 'Crescent', fr: 'Croissant' },
  { key: 'Sun', en: 'Sun', fr: 'Soleil' },
  { key: 'Eagle', en: 'Eagle', fr: 'Aigle' },
  { key: 'Bird', en: 'Bird', fr: 'Oiseau' },
  { key: 'Coat of arms', en: 'Coat of arms', fr: 'Blason' },
  { key: 'Triangle', en: 'Triangle', fr: 'Triangle' },
  { key: 'Union Jack', en: 'Union Jack', fr: 'Union Jack' },
  { key: 'Map', en: 'Map', fr: 'Carte' },
]

const SHAPES = [
  { key: 'rectangle', en: 'Rectangle', fr: 'Rectangle', path: 'M1 3h20v13H1z' },
  { key: 'square', en: 'Square', fr: 'Carré', path: 'M4 2h15v15H4z' },
  { key: 'pennant', en: 'Pennant', fr: 'Pennon', path: 'M3 1v17h16l-11-9 9-1-14-6' },
]

const KIND = {
  sovereign: { en: 'Country', fr: 'Pays' },
  constituent_country: { en: 'Constituent country', fr: 'Nation constitutive' },
  dependent_territory: { en: 'Territory', fr: 'Territoire' },
  autonomous_region: { en: 'Autonomous region', fr: 'Région autonome' },
  partially_recognized: { en: 'Partially recognised state', fr: 'État partiellement reconnu' },
  region: { en: 'Region', fr: 'Région' },
  city: { en: 'City', fr: 'Ville' },
  thematic: { en: 'Thematic flag', fr: 'Drapeau thématique' },
  history: { en: 'Former flag', fr: 'Ancien drapeau' },
}
const GROUP_OF = (kind) => kind === 'sovereign' ? 'sovereign' : kind === 'region' || kind === 'city' ? 'sub' : kind === 'thematic' ? 'thematic' : kind === 'history' ? 'history' : 'other'
const ORDER = { sovereign: 0, other: 1, sub: 2, thematic: 3, history: 4 }
const PAGE = 24

const lower = (a) => (a || []).map(x => String(x).toLowerCase())

function Chip({ on, children, onClick, label }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} aria-label={label}
      style={{
        minHeight: '36px', padding: '0 13px', display: 'inline-flex', alignItems: 'center', gap: '7px',
        borderRadius: '9999px', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap',
        fontSize: '13px', fontWeight: 600, transition: 'background-color 0.15s ease, color 0.15s ease',
        backgroundColor: on ? INK : SUNKEN, color: on ? '#FFFFFF' : INK,
      }}>{children}</button>
  )
}

export default function FlagFinder({ rows = [], locale = 'en' }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const L = (o) => (locale === 'fr' ? o.fr : o.en)

  const [type, setType] = useState('all')
  const [colors, setColors] = useState(['red', 'white'])
  const [symbols, setSymbols] = useState(['Cross'])
  const [shapes, setShapes] = useState([])
  const [showAll, setShowAll] = useState(false)
  const [limit, setLimit] = useState(PAGE)
  const [extra, setExtra] = useState([])

  // Pays : depuis les props du serveur
  const base = useMemo(() => rows.map(r => ({
    key: `c:${r.iso_code}`, kind: r.entity_type || 'sovereign', name_en: r.name_en, name_fr: r.name_fr, colors: r.colors, symbols: r.symbols || [], shape: r.shape,
    href: `/${locale}/countries/${r.iso_code}`, img: r.flag_url || `https://flagcdn.com/w320/${r.iso_code}.png`, contentType: 'country', contentId: String(r.iso_code).toLowerCase(),
  })), [rows, locale])

  // Tous les autres drapeaux de la base, chargés après le premier affichage
  useEffect(() => {
    let alive = true
    const id = setTimeout(async () => {
      try {
        const sb = createClient()
        const [cols, sub, th, hi] = await Promise.all([
          fetch('/data/flag-colors.json').then(r => r.json()),
          sb.from('subnational_flags').select('slug, name_en, name_fr, flag_type, image_path').not('image_path', 'is', null),
          sb.from('thematic_flags').select('slug, name_en, name_fr, umbrella, image_url, colors, symbols').eq('is_published', true).not('image_url', 'is', null),
          sb.from('country_flag_history').select('iso_code, image_url, date_start, date_end').not('image_url', 'is', null).not('image_url', 'like', 'https://flagcdn.com%'),
        ])
        const names = Object.fromEntries(rows.map(r => [r.iso_code, r]))
        const split = (s) => (s ? s.split(',') : [])
        const list = []
        for (const s of sub.data || []) list.push({ key: s.image_path, kind: s.flag_type === 'city' ? 'city' : 'region', name_en: s.name_en, name_fr: s.name_fr, colors: split(cols[s.image_path]), symbols: null, shape: 'rectangle',
          href: `/${locale}/flags/${s.flag_type === 'city' ? 'cities' : 'regions'}/${s.slug}`, img: s.image_path, contentType: s.flag_type || 'region', contentId: s.slug })
        for (const r of th.data || []) list.push({ key: r.image_url, kind: 'thematic', name_en: r.name_en, name_fr: r.name_fr, colors: r.colors?.length ? r.colors : split(cols[r.image_url]), symbols: r.symbols?.length ? r.symbols : null, shape: 'rectangle',
          href: flagHref(locale, r), img: r.image_url, contentType: 'thematic', contentId: r.slug })
        for (const h of hi.data || []) {
          const c = names[h.iso_code]
          if (!c) continue
          const span = [h.date_start, h.date_end].map(d => d ? String(d).slice(0, 4) : '').filter(Boolean).join('-')
          list.push({ key: h.image_url, kind: 'history', name_en: `${c.name_en}${span ? ` (${span})` : ''}`, name_fr: `${c.name_fr || c.name_en}${span ? ` (${span})` : ''}`, colors: split(cols[h.image_url]), symbols: null, shape: 'rectangle',
            href: `/${locale}/countries/${h.iso_code}`, img: h.image_url, contentType: 'history', contentId: h.image_url })
        }
        if (alive) setExtra(list.filter(x => x.colors.length))
      } catch { /* les pays restent disponibles */ }
    }, 800)
    return () => { alive = false; clearTimeout(id) }
  }, [rows, locale])

  // filter_apply : un evenement par changement, regroupes sur 500 ms. Le nombre
  // de resultats est lu apres la mise a jour (voir l'effet plus bas).
  const pendingFilter = useRef(null)
  const noteFilter = (group, value) => { pendingFilter.current = { group, value, at: Date.now() } }

  const toggle = (setter, group) => (key) => {
    setShowAll(false)
    setter(prev => {
      const has = prev.includes(key)
      noteFilter(group, has ? `removed:${key}` : key)
      return has ? prev.filter(k => k !== key) : [...prev, key]
    })
  }
  const clear = () => { setColors([]); setSymbols([]); setShapes([]); setType('all'); setShowAll(false); setLimit(PAGE) }

  const results = useMemo(() => {
    const list = [...base, ...extra].filter(r => {
      if (type !== 'all' && GROUP_OF(r.kind) !== type) return false
      const cs = lower(r.colors)
      if (!colors.every(c => cs.includes(c))) return false
      if (symbols.length && !r.symbols) return false
      const ss = lower(r.symbols)
      if (!symbols.every(s => ss.some(x => x.includes(s.toLowerCase())))) return false
      if (shapes.length && !shapes.includes(r.shape)) return false
      return true
    })
    list.sort((a, b) => {
      const ka = ORDER[GROUP_OF(a.kind)], kb = ORDER[GROUP_OF(b.kind)]
      if (ka !== kb) return ka - kb
      const na = locale === 'fr' ? (a.name_fr || a.name_en) : a.name_en
      const nb = locale === 'fr' ? (b.name_fr || b.name_en) : b.name_en
      return (na || '').localeCompare(nb || '')
    })
    return list
  }, [base, extra, type, colors, symbols, shapes, locale])

  useEffect(() => {
    const f = pendingFilter.current
    if (!f) return
    pendingFilter.current = null
    const id = setTimeout(() => track('filter_apply', { filter_group: f.group, filter_value: String(f.value), surface: 'home_finder', results_count: results.length }), 500)
    return () => clearTimeout(id)
  }, [results])

  const active = [
    ...colors.map(k => ({ k, label: L(COLORS.find(c => c.key === k)), off: () => toggle(setColors, 'colors')(k) })),
    ...symbols.map(k => ({ k, label: L(SYMBOLS.find(s => s.key === k)), off: () => toggle(setSymbols, 'symbols')(k) })),
    ...shapes.map(k => ({ k, label: L(SHAPES.find(s => s.key === k)), off: () => toggle(setShapes, 'shape')(k) })),
  ]
  const shown = showAll ? results.slice(0, limit) : results.slice(0, 6)

  const label = (text) => (
    <span style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: MUTED }}>{text}</span>
  )

  return (
    <section className="kf-finder" aria-labelledby="kf-finder-title">
      <div className="kf-finder-in">
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <h2 id="kf-finder-title" className="kf-h2">{t('Find a flag by how it looks', 'Trouver un drapeau par son apparence')}</h2>
            <p style={{ margin: 0, fontSize: '16px', color: MUTED }}>
              {t('Pick colours, symbols or a shape: results update as you go.', 'Choisissez des couleurs, des symboles ou une forme : les résultats suivent.')}
            </p>
          </div>
          <Link prefetch={false} href={`/${locale}/countries`} style={{ fontSize: '14px', fontWeight: 600, color: BRAND, textDecoration: 'none' }}>
            {t('All flags →', 'Tous les drapeaux →')}
          </Link>
        </div>

        <div className="kf-finder-card">
          <div className="kf-finder-filters">
            <div className="kf-fgroup">
              {label(t('Type of flag', 'Type de drapeau'))}
              <div className="kf-frow">
                {TYPES.map(o => <Chip key={o.key} on={type === o.key} onClick={() => { noteFilter('flag_type', o.key); setType(o.key); setShowAll(false); setLimit(PAGE) }}>{L(o)}</Chip>)}
              </div>
            </div>
            <div className="kf-fgroup">
              {label(t('Colours', 'Couleurs'))}
              <div className="kf-frow" style={{ gap: '10px' }}>
                {COLORS.map(c => {
                  const on = colors.includes(c.key)
                  return (
                    <button key={c.key} type="button" onClick={() => toggle(setColors, 'colors')(c.key)} aria-pressed={on} aria-label={L(c)} title={L(c)}
                      style={{
                        width: '34px', height: '34px', flexShrink: 0, borderRadius: '9999px', border: 'none', cursor: 'pointer', backgroundColor: c.hex,
                        boxShadow: `inset 0 0 0 1px rgba(14,23,38,0.14)${on ? ', 0 0 0 2px #FFFFFF, 0 0 0 4px ' + INK : ''}`,
                      }} />
                  )
                })}
              </div>
            </div>
            <div className="kf-fgroup">
              {label(t('Symbols', 'Symboles'))}
              <div className="kf-frow">
                {SYMBOLS.map(s => <Chip key={s.key} on={symbols.includes(s.key)} onClick={() => toggle(setSymbols, 'symbols')(s.key)}>{L(s)}</Chip>)}
              </div>
            </div>
            <div className="kf-fgroup">
              {label(t('Shape', 'Forme'))}
              <div className="kf-frow">
                {SHAPES.map(s => (
                  <Chip key={s.key} on={shapes.includes(s.key)} onClick={() => toggle(setShapes, 'shape')(s.key)}>
                    <svg width="20" height="18" viewBox="0 0 22 19" aria-hidden="true"><path d={s.path} fill="currentColor" opacity="0.75" /></svg>
                    {L(s)}
                  </Chip>
                ))}
              </div>
            </div>
          </div>

          <div className="kf-finder-results">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: '22px', fontWeight: 700, color: INK, marginRight: '4px' }}>
                {results.length} {results.length === 1 ? t('flag', 'drapeau') : t('flags', 'drapeaux')}
              </span>
              {active.map(a => (
                <button key={a.k} type="button" onClick={a.off} aria-label={t(`Remove ${a.label}`, `Retirer ${a.label}`)}
                  style={{ height: '32px', padding: '0 10px 0 12px', display: 'inline-flex', alignItems: 'center', gap: '6px', borderRadius: '9999px', border: 'none', cursor: 'pointer', backgroundColor: INK, color: '#FFFFFF', fontSize: '13px', fontWeight: 600 }}>
                  {a.label}
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              ))}
              {(active.length > 0 || type !== 'all') && (
                <button type="button" onClick={clear} style={{ marginLeft: 'auto', border: 'none', background: 'none', cursor: 'pointer', fontSize: '14px', fontWeight: 600, color: BRAND, minHeight: '36px' }}>
                  {t('Clear all', 'Tout effacer')}
                </button>
              )}
            </div>

            {(symbols.length > 0 || shapes.length > 0) && extra.length > 0 && (
              <p style={{ margin: 0, fontSize: '13px', color: MUTED }}>{t('Symbols are known for countries, territories and thematic flags. Shapes for countries only.', 'Les symboles sont connus pour les pays, territoires et drapeaux thématiques. Les formes pour les pays seulement.')}</p>
            )}
            {results.length === 0 ? (
              <div style={{ padding: '40px 16px', textAlign: 'center', borderRadius: '14px', backgroundColor: SUNKEN, color: MUTED, fontSize: '15px' }}>
                {t('No flag matches all of these. Remove a filter to see more.', 'Aucun drapeau ne correspond à tout cela. Retirez un filtre pour en voir plus.')}
              </div>
            ) : (
              <div className="kf-finder-grid">
                {shown.map(r => {
                  const name = locale === 'fr' ? (r.name_fr || r.name_en) : r.name_en
                  const kind = KIND[r.kind] || KIND.sovereign
                  return (
                    <Link prefetch={false} key={r.key} href={r.href} className="kf-finder-item" onClick={() => track('select_content', { content_type: r.contentType, content_id: r.contentId, surface: 'home_finder', position: shown.indexOf(r) + 1 })}>
                      <span className="kf-finder-frame">
                        <img src={r.img} alt="" loading="lazy" />
                      </span>
                      <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                        <span style={{ fontSize: '14px', fontWeight: 700, color: INK, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
                        <span style={{ fontSize: '12px', color: MUTED }}>{L(kind)}</span>
                      </span>
                    </Link>
                  )
                })}
              </div>
            )}

            {results.length > 6 && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {(!showAll || limit < results.length) && (
                  <button type="button" onClick={() => { if (showAll) setLimit(l => l + PAGE); else setShowAll(true) }}
                    style={{ height: '44px', padding: '0 18px', borderRadius: '10px', border: 'none', cursor: 'pointer', backgroundColor: INK, color: '#FFFFFF', fontSize: '14px', fontWeight: 600 }}>
                    {showAll ? t(`Show more (${results.length - shown.length} left)`, `Voir plus (${results.length - shown.length} restants)`) : t(`Show all ${results.length} matches`, `Voir les ${results.length} résultats`)}
                  </button>
                )}
                {showAll && (
                  <button type="button" onClick={() => { setShowAll(false); setLimit(PAGE) }}
                    style={{ height: '44px', padding: '0 18px', borderRadius: '10px', border: `1.5px solid ${LINE}`, cursor: 'pointer', backgroundColor: '#FFFFFF', color: INK, fontSize: '14px', fontWeight: 600 }}>
                    {t('Show fewer', 'Afficher moins')}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        .kf-finder { background: #F6F7F9; padding: 0 24px 64px; }
        .kf-finder-in { max-width: 1200px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; }
        .kf-h2 { margin: 0; font-size: 28px; font-weight: 700; letter-spacing: -0.02em; color: ${INK}; }
        .kf-finder-card { background: #FFFFFF; border: 1px solid ${LINE}; border-radius: 20px; display: grid; grid-template-columns: 340px minmax(0, 1fr); overflow: hidden; }
        .kf-finder-filters { min-width: 0; padding: 24px; border-right: 1px solid ${LINE}; background: #FAFBFC; display: flex; flex-direction: column; gap: 22px; }
        .kf-fgroup { display: flex; flex-direction: column; gap: 10px; }
        .kf-frow { display: flex; flex-wrap: wrap; gap: 6px; }
        .kf-finder-results { padding: 24px; display: flex; flex-direction: column; gap: 18px; min-width: 0; }
        .kf-finder-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
        .kf-finder-item { display: flex; flex-direction: column; gap: 10px; padding: 12px; border: 1px solid ${LINE}; border-radius: 14px; background: #FFFFFF; text-decoration: none; transition: transform 0.2s ease, box-shadow 0.2s ease; }
        .kf-finder-item:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(14,23,38,0.10); }
        .kf-finder-frame { aspect-ratio: 3 / 2; border-radius: 10px; background: ${SUNKEN}; display: flex; align-items: center; justify-content: center; }
        .kf-finder-frame img { max-width: 80%; max-height: 72%; border-radius: 2px; box-shadow: 0 0 0 1px rgba(14,23,38,0.10); }
        @media (max-width: 899px) {
          .kf-finder { padding: 0 16px 40px; }
          .kf-h2 { font-size: 24px; }
          .kf-finder-card { grid-template-columns: minmax(0, 1fr); }
          .kf-finder-filters { border-right: none; border-bottom: 1px solid ${LINE}; padding: 16px; gap: 16px; }
          .kf-frow { flex-wrap: nowrap; overflow-x: auto; margin: 0 -16px; padding: 2px 16px 4px; scrollbar-width: none; }
          .kf-frow::-webkit-scrollbar { display: none; }
          .kf-finder-results { padding: 16px; }
          .kf-finder-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
        }
      `}</style>
    </section>
  )
}
