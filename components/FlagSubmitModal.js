'use client'

import { useState, useEffect, useRef } from 'react'
import { useLocale } from 'next-intl'
import { createClient } from '@/lib/supabase-client'
import { track } from '@/lib/track'
import { GROUPS, CATEGORIES, SUBTYPES as TH_SUBTYPES, MEDIA, ENTITIES, CANONICITY, STATUS } from '@/lib/thematicFlags'

const C = {
  navy: '#0E1726', blue: '#A9B4C6', cream: '#F6F7F9', green: '#426A5A',
  border: '#E3E7ED', muted: '#6B7587', red: '#ef4444', bg: '#F7F5EF',
}
const LABEL = { display: 'block', fontSize: '11px', fontWeight: '700', color: '#6B7587', marginBottom: '5px', textTransform: 'uppercase', letterSpacing: '0.05em' }
const INPUT = { width: '100%', boxSizing: 'border-box', padding: '9px 13px', borderRadius: '8px', border: '1.5px solid #E3E7ED', fontSize: '14px', color: '#0E1726', backgroundColor: 'white', outline: 'none', fontFamily: 'inherit' }


// ── Icones SVG (trait, pas d'emoji) ───────────────────────────────────────────
const ICON_PATHS = {
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z',
  globe:    'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20',
  map:      'M9 3 3 5v16l6-2 6 2 6-2V3l-6 2-6-2zM9 3v16M15 5v16',
  city:     'M3 21h18M5 21V7l6-3v17M11 21V9l8 3v9M8 9v.01M8 12v.01M8 15v.01M15 14v.01M15 17v.01',
  landmark: 'M3 21h18M4 10h16M12 3 4 7v3h16V7l-8-4zM6 10v8M10 10v8M14 10v8M18 10v8',
  scroll:   'M8 21h10a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2H6M8 21a2 2 0 0 1-2-2V5a2 2 0 1 0-4 0v2h4M8 21a2 2 0 0 0 2-2v-2H6M10 8h6M10 12h6',
  flag:     'M4 22V4M4 4h12l-2 4 2 4H4',
  plus:     'M12 5v14M5 12h14',
  pencil:   'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z',
  sparkle:  'M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8',
  upload:   'M12 16V4M7 9l5-5 5 5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
  check:    'M20 6 9 17l-5-5',
  checkCircle: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M8 12l3 3 5-6',
  x:        'M18 6 6 18M6 6l12 12',
}
function Icon({ name, size = 18, color = 'currentColor', strokeWidth = 2, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, ...style }}>
      <path d={ICON_PATHS[name]} />
    </svg>
  )
}

// Les 4 familles de drapeaux thématiques (lib/thematicFlags.js GROUPS) sont proposées
// directement, pour que les drapeaux politiques, religieux, etc. soient visibles.
const FLAG_TYPES = [
  { key: 'country',  icon: 'globe', en: 'Country or territory', fr: 'Pays ou territoire',
    hintEn: 'Sovereign states, dependent and autonomous territories', hintFr: 'États, territoires dépendants et autonomes' },
  { key: 'region',   icon: 'map', en: 'Region', fr: 'Région',
    hintEn: 'States, provinces, cantons, departments…', hintFr: 'États fédérés, provinces, cantons, départements…' },
  { key: 'city',     icon: 'city', en: 'City or municipality', fr: 'Ville ou commune',
    hintEn: 'Cities, towns and villages', hintFr: 'Villes, communes et villages' },
  { key: 'historic', icon: 'scroll', en: 'Former flag of a country', fr: 'Ancien drapeau d’un pays',
    hintEn: 'A flag a country used in the past', hintFr: 'Un drapeau qu’un pays a utilisé par le passé' },
  { key: 'thematic:beliefs', icon: 'users', en: 'Political, community or religious', fr: 'Politique, communauté ou religion',
    hintEn: 'Parties, movements, peoples, LGBTQ+, faiths…', hintFr: 'Partis, mouvements, peuples, LGBTQ+, religions…' },
  { key: 'thematic:institutions', icon: 'shield', en: 'Organisation, military or sport', fr: 'Organisation, armée ou sport',
    hintEn: 'International bodies, ensigns, standards, clubs, companies…', hintFr: 'Organisations, pavillons, étendards, clubs, entreprises…' },
  { key: 'thematic:special', icon: 'flag', en: 'Signal or ceremonial flag', fr: 'Signalisation ou cérémonie',
    hintEn: 'Maritime signals, racing, heraldic and personal flags…', hintFr: 'Signaux maritimes, course, héraldique, drapeaux personnels…' },
  { key: 'thematic:fictional', icon: 'book', en: 'Fiction or micronation', fr: 'Fiction ou micronation',
    hintEn: 'Films, series, games, books, micronations, concepts', hintFr: 'Films, séries, jeux, livres, micronations, concepts' },
]
const typeLabel = (flagType, thUmbrella, locale) => {
  const ft = FLAG_TYPES.find(f => f.key === (flagType === 'thematic' ? `thematic:${thUmbrella}` : flagType))
  return ft ? (locale === 'fr' ? ft.fr : ft.en) : flagType
}

const SUBTYPES = [
  { key: 'new_flag',   icon: 'sparkle', en: 'New official flag',        fr: 'Nouveau drapeau officiel',      desc_en: 'A new flag was officially adopted. The current one will be archived.',     desc_fr: 'Un nouveau drapeau a été adopté. L\'actuel sera archivé.' },
  { key: 'correction', icon: 'pencil', en: 'Correction / wrong image', fr: 'Correction / image incorrecte', desc_en: 'The current image is wrong or poor quality. The old will be kept in archive.', desc_fr: 'L\'image actuelle est incorrecte. L\'ancienne sera archivée.' },
  { key: 'info',       icon: 'scroll', en: 'Correct information', fr: 'Corriger une information', desc_en: 'A name, date, description or fact is wrong. No image needed.', desc_fr: 'Un nom, une date, une description ou une anecdote est faux. Pas besoin d’image.' },
]

const slugify = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
const TH_ORG = ['international', 'governmental', 'sports']

const MODAL_STYLE = `
  .flag-submit-modal {
    background: white;
    width: 100%;
    height: 100dvh;
    border-radius: 20px 20px 0 0;
    display: flex;
    flex-direction: column;
    position: relative;
    box-shadow: 0 -8px 40px rgba(0,0,0,0.2);
  }
  @media (min-width: 640px) {
    .flag-submit-overlay { align-items: center !important; padding: 24px; }
    .flag-submit-modal {
      max-width: 680px; height: auto;
      min-height: 600px; max-height: 88vh;
      border-radius: 20px;
    }
  }
`

// ── Reusable entity picker ────────────────────────────────────────────────────
const fold = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

function EntityPicker({ value, onChange, items, getLabel, getKey, locale, placeholder, allowNew, newLabel, extra }) {
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const filtered = items.filter(i => fold(getLabel(i)).includes(fold(search))).slice(0, 20)
  const selected = items.find(i => getKey(i) === value)

  if (value) return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '9px 13px', backgroundColor: value === '__new__' ? '#f0f9ff' : '#f0fdf4', borderRadius: '8px', border: `1px solid ${value === '__new__' ? '#bae6fd' : '#bbf7d0'}` }}>
      {value === '__new__' ? <Icon name="plus" size={16} color={C.navy} /> : null}
      <span style={{ fontSize: '13px', fontWeight: '700', color: C.navy, flex: 1 }}>
        {value === '__new__' ? newLabel : extra && value === extra.key ? extra.label : (selected ? getLabel(selected) : value)}
      </span>
      <button onClick={() => { onChange(''); setSearch('') }} aria-label="Clear" style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.muted, display: 'flex', minWidth: '28px', minHeight: '28px', alignItems: 'center', justifyContent: 'center' }}><Icon name="x" size={16} /></button>
    </div>
  )

  return (
    <div style={{ position: 'relative' }}>
      <input value={search} onChange={e => setSearch(e.target.value)} placeholder={placeholder} style={INPUT}
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} />
      {(search || open) && (
        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, backgroundColor: 'white', border: `1px solid ${C.border}`, borderRadius: '10px', boxShadow: '0 8px 24px rgba(0,0,0,0.1)', zIndex: 20, overflow: 'hidden', marginTop: '4px', maxHeight: '220px', overflowY: 'auto' }}>
          {allowNew && (
            <button onMouseDown={e => { e.preventDefault(); onChange('__new__'); setSearch('') }}
              style={{ width: '100%', padding: '10px 14px', textAlign: 'left', border: 'none', borderBottom: `1px solid ${C.border}`, backgroundColor: '#f0f9ff', cursor: 'pointer', fontSize: '13px', fontWeight: '700', color: C.navy, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Icon name="plus" size={16} /> {newLabel.replace(/^\+\s*/, '')}
            </button>
          )}
          {extra && !search && (
            <button onMouseDown={e => { e.preventDefault(); onChange(extra.key); setSearch('') }}
              style={{ width: '100%', padding: '10px 14px', textAlign: 'left', border: 'none', borderBottom: `1px solid ${C.border}`, backgroundColor: '#F6F7F9', cursor: 'pointer', fontSize: '13px', fontWeight: 600, color: C.navy }}>
              {extra.label}
            </button>
          )}
          {filtered.map(item => (
            <button key={getKey(item)} onMouseDown={e => { e.preventDefault(); onChange(getKey(item)); setSearch('') }}
              style={{ width: '100%', padding: '10px 14px', textAlign: 'left', border: 'none', borderBottom: `1px solid ${C.border}`, backgroundColor: 'transparent', cursor: 'pointer', fontSize: '13px', color: C.navy, display: 'flex', alignItems: 'center', gap: '10px' }}>
              {getLabel(item)}
            </button>
          ))}
          {filtered.length === 0 && <div style={{ padding: '12px', fontSize: '13px', color: C.muted, textAlign: 'center' }}>{locale === 'fr' ? 'Aucun résultat' : 'No results'}</div>}
        </div>
      )}
    </div>
  )
}

// ── Country picker with flag ──────────────────────────────────────────────────
function CountryPicker({ value, onChange, countries, locale, placeholder, allowNew, newLabel }) {
  const getName = c => locale === 'fr' ? c.name_fr : c.name_en
  const [search, setSearch] = useState('')
  const filtered = countries.filter(c =>
    getName(c).toLowerCase().includes(search.toLowerCase()) ||
    c.iso_code.toLowerCase().includes(search.toLowerCase())
  ).slice(0, 8)
  const selected = countries.find(c => c.iso_code === value)

  if (value) return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '9px 13px', backgroundColor: value === '__new__' ? '#f0f9ff' : '#f0fdf4', borderRadius: '8px', border: `1px solid ${value === '__new__' ? '#bae6fd' : '#bbf7d0'}` }}>
      {value !== '__new__' && selected && <img src={`https://flagcdn.com/w40/${value.toLowerCase()}.png`} width="24" height="16" style={{ borderRadius: '2px' }} />}
      {value === '__new__' && <Icon name="plus" size={16} color={C.navy} />}
      <span style={{ fontSize: '13px', fontWeight: '700', color: C.navy, flex: 1 }}>
        {value === '__new__' ? newLabel : (selected ? getName(selected) : value)}
      </span>
      <button onClick={() => { onChange(''); setSearch('') }} aria-label="Clear" style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.muted, display: 'flex', minWidth: '28px', minHeight: '28px', alignItems: 'center', justifyContent: 'center' }}><Icon name="x" size={16} /></button>
    </div>
  )

  return (
    <div style={{ position: 'relative' }}>
      <input value={search} onChange={e => setSearch(e.target.value)} placeholder={placeholder} style={INPUT} />
      {search && (
        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, backgroundColor: 'white', border: `1px solid ${C.border}`, borderRadius: '10px', boxShadow: '0 8px 24px rgba(0,0,0,0.1)', zIndex: 20, overflow: 'hidden', marginTop: '4px', maxHeight: '220px', overflowY: 'auto' }}>
          {allowNew && (
            <button onMouseDown={e => { e.preventDefault(); onChange('__new__'); setSearch('') }}
              style={{ width: '100%', padding: '10px 14px', textAlign: 'left', border: 'none', borderBottom: `1px solid ${C.border}`, backgroundColor: '#f0f9ff', cursor: 'pointer', fontSize: '13px', fontWeight: '700', color: C.navy, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Icon name="plus" size={16} /> {newLabel.replace(/^\+\s*/, '')}
            </button>
          )}
          {filtered.map(c => (
            <button key={c.iso_code} onMouseDown={e => { e.preventDefault(); onChange(c.iso_code); setSearch('') }}
              style={{ width: '100%', padding: '10px 14px', textAlign: 'left', border: 'none', borderBottom: `1px solid ${C.border}`, backgroundColor: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: C.navy }}>
              <img src={`https://flagcdn.com/w40/${c.iso_code.toLowerCase()}.png`} width="24" height="16" style={{ borderRadius: '2px', flexShrink: 0 }} />
              {getName(c)} <span style={{ color: C.muted, fontSize: '11px' }}>({c.iso_code.toUpperCase()})</span>
            </button>
          ))}
          {filtered.length === 0 && <div style={{ padding: '12px', fontSize: '13px', color: C.muted, textAlign: 'center' }}>{locale === 'fr' ? 'Aucun résultat' : 'No results'}</div>}
        </div>
      )}
    </div>
  )
}

// ── Subtype selector ──────────────────────────────────────────────────────────
function SubtypeSelector({ value, onChange, changeDate, onChangeDate, t }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {SUBTYPES.map(st => (
        <button key={st.key} onClick={() => onChange(st.key)}
          style={{ display: 'flex', gap: '12px', padding: '12px 16px', borderRadius: '12px', border: `2px solid ${value === st.key ? C.navy : C.border}`, backgroundColor: value === st.key ? '#f0f4ff' : 'white', cursor: 'pointer', textAlign: 'left' }}>
          <Icon name={st.icon} size={20} color={C.navy} />
          <div>
            <div style={{ fontSize: '13px', fontWeight: '700', color: C.navy }}>{t(st.en, st.fr)}</div>
            <div style={{ fontSize: '11px', color: C.muted, marginTop: '2px', lineHeight: 1.4 }}>{t(st.desc_en, st.desc_fr)}</div>
          </div>
          {value === st.key && <Icon name="check" size={18} color={C.navy} style={{ marginLeft: 'auto' }} />}
        </button>
      ))}
      {value === 'new_flag' && (
        <div style={{ marginTop: '4px' }}>
          <label style={LABEL}>{t('Date of flag change', 'Date du changement')} *</label>
          <input type="date" value={changeDate} onChange={e => onChangeDate(e.target.value)} style={INPUT} />
          <p style={{ margin: '5px 0 0', fontSize: '11px', color: C.muted }}>
            {t('The previous flag will be archived with this end date.', 'L\'ancien drapeau sera archivé avec cette date de fin.')}
          </p>
        </div>
      )}
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export default function FlagSubmitModal({ onClose, defaultCountry = '', initialFile = null, initialPreview = null }) {
  useEffect(() => { track('flag_submission_start', { flag_type: null, country_iso: defaultCountry ? String(defaultCountry).toLowerCase() : null, has_source_url: null }) }, [])
  const locale = useLocale()
  const t = (en, fr) => locale === 'fr' ? fr : en

  const [user, setUser]             = useState(null)
  const [step, setStep]             = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted]   = useState(false)
  const [error, setError]           = useState('')

  // Data
  const [countries,     setCountries]     = useState([])
  const [regions,       setRegions]       = useState([])
  const [cities,        setCities]        = useState([])

  // Entity selection
  const [flagType,    setFlagType]    = useState('')
  const [subtype,     setSubtype]     = useState('') // new_flag | correction | new_entity
  const [countryCode, setCountryCode] = useState(defaultCountry)
  const [regionSlug,  setRegionSlug]  = useState('')
  const [entitySlug,  setEntitySlug]  = useState(defaultCountry) // for country: iso_code, for others: slug
  const [changeDate,  setChangeDate]  = useState('')

  // New entity fields
  const [newIso,      setNewIso]      = useState('')
  const [newNameEn,   setNewNameEn]   = useState('')
  const [newNameFr,   setNewNameFr]   = useState('')
  const [newCapital,  setNewCapital]  = useState('')
  const [newRegion,   setNewRegion]   = useState('')
  const [newEntityType, setNewEntityType] = useState('sovereign')
  const [newParentIso,  setNewParentIso]  = useState('')
  const [newOrgType,  setNewOrgType]  = useState('intergovernmental')
  const [newFounded,  setNewFounded]  = useState('')
  const [newWebsite,  setNewWebsite]  = useState('')

  // Thematic flags (movements, communities, organisations, fiction...)
  const [thUmbrella, setThUmbrella] = useState('')
  const [thCategory, setThCategory] = useState('')
  const [thSubtype,  setThSubtype]  = useState('')
  const [thItems,    setThItems]    = useState([])
  const [th, setTh] = useState({ adopted_year: '', designer: '', country_code: '', official_status: 'unofficial', geo_scope: '', temporal_status: 'current',
    founded_year: '', website_url: '', headquarters: '', fiction_media: [], fiction_universe: '', fiction_entity: '', first_appearance: '', canonicity: 'canonical', history: '' })
  const setThF = (k, v) => setTh(prev => ({ ...prev, [k]: v }))

  // Pays absent de la liste, pour une region ou une ville
  const [newCountryIso,    setNewCountryIso]    = useState('')
  const [newCountryNameEn, setNewCountryNameEn] = useState('')
  const [newCountryNameFr, setNewCountryNameFr] = useState('')

  // Région absente de la liste, pour une ville (séparée des champs de la ville)
  const [newRegionNameEn, setNewRegionNameEn] = useState('')
  const [newRegionNameFr, setNewRegionNameFr] = useState('')
  const [countryTaxo, setCountryTaxo] = useState(null)  // ligne « country » de flag_taxonomy
  // Ancien drapeau : d'un pays, d'une région ou d'une ville
  const [histLevel, setHistLevel] = useState('country')

  // Details
  const [labelEn,     setLabelEn]     = useState('')
  const [labelFr,     setLabelFr]     = useState('')
  const [description, setDescription] = useState('')
  const [sourceUrl,   setSourceUrl]   = useState('')
  const [facts,       setFacts]       = useState([''])
  // City / region extras (published on the flag page, 'Go further')
  const [ci, setCi] = useState({ adopted_year: '', designer: '', town_notes: '', source2: '', source3: '' })
  const setCiF = (k, v) => setCi(p => ({ ...p, [k]: v }))
  const isPlace = flagType === 'city' || flagType === 'region'
  const [validFrom,   setValidFrom]   = useState('')
  const [validTo,     setValidTo]     = useState('')
  const [isPermanent, setIsPermanent] = useState(true)

  // File
  const [file,        setFile]        = useState(initialFile)          // photo jointe depuis « Identifier un drapeau »
  const [filePreview, setFilePreview] = useState(initialPreview)
  const fileRef = useRef(null)

  const isNewEntity   = entitySlug === '__new__'
  const isInfo        = subtype === 'info' && entitySlug !== '__new__'
  const isNewRegion   = regionSlug === '__new__'
  const noRegion      = regionSlug === '__none__'
  // Identifiants déduits des noms (plus de champ « slug » à remplir)
  const countryKey    = countryCode === '__new__' ? slugify(newCountryIso) : (countryTaxo?.slug || String(countryCode || '').toLowerCase())
  const newRegionSlug = flagType === 'city'
    ? (isNewRegion && newRegionNameEn.trim() ? `${countryKey}-${slugify(newRegionNameEn)}` : '')
    : (newNameEn.trim() ? `${countryKey}-${slugify(newNameEn)}` : '')
  const parentKey     = isNewRegion ? newRegionSlug : (noRegion || !regionSlug ? countryKey : regionSlug)
  const newCitySlug   = newNameEn.trim() ? `${parentKey}-${slugify(newNameEn)}` : ''
  const sameName = (list) => newNameEn.trim() && list.find(i => fold(i.name_en) === fold(newNameEn) || fold(i.name_fr) === fold(newNameEn))
  const isNewCountry  = countryCode === '__new__' && (flagType === 'region' || flagType === 'city')
  const newCountryOk  = !isNewCountry || (newCountryIso.length >= 2 && !!newCountryNameEn.trim())
  const getName = c => locale === 'fr' ? c.name_fr : c.name_en

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(({ data: { session } }) => setUser(session?.user ?? null))
    supabase.from('countries').select('iso_code, name_en, name_fr').order('name_en')
      .then(({ data }) => { if (data) setCountries(data) })
  }, [])

  // Existing thematic flags of the chosen category (to update one instead of creating a duplicate)
  useEffect(() => {
    if (!thCategory) return
    const supabase = createClient()
    supabase.from('thematic_flags').select('slug, name_en, name_fr').eq('category', thCategory).order('name_en')
      .then(({ data }) => setThItems(data || []))
  }, [thCategory])

  // Régions et villes : flag_taxonomy, la table que lisent les pages publiques
  // (subnational_flags n'en contient qu'une petite partie).
  useEffect(() => {
    setCountryTaxo(null); setRegions([])
    if (!countryCode || countryCode === '__new__') return
    const supabase = createClient()
    let live = true
    ;(async () => {
      const { data: c } = await supabase.from('flag_taxonomy').select('id, slug')
        .eq('flag_type', 'country').eq('iso_code', countryCode.toLowerCase()).maybeSingle()
      if (!live || !c) return
      setCountryTaxo(c)
      const { data } = await supabase.from('flag_taxonomy').select('id, slug, name_en, name_fr')
        .eq('flag_type', 'region').eq('parent_id', c.id).order('name_en').limit(2000)
      if (live && data) setRegions(data)
    })()
    return () => { live = false }
  }, [countryCode])

  useEffect(() => {
    setCities([])
    if (!regionSlug || regionSlug === '__new__') return
    const parentId = regionSlug === '__none__' ? countryTaxo?.id : regions.find(r => r.slug === regionSlug)?.id
    if (!parentId) return
    const supabase = createClient()
    supabase.from('flag_taxonomy').select('slug, name_en, name_fr')
      .eq('flag_type', 'city').eq('parent_id', parentId).order('name_en').limit(2000)
      .then(({ data }) => { if (data) setCities(data) })
  }, [regionSlug, regions, countryTaxo])

  useEffect(() => {
    const handler = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  function handleFile(e) {
    const f = e.target.files?.[0]
    if (!f) return
    if (!['image/svg+xml', 'image/png'].includes(f.type)) { setError(t('SVG or PNG only.', 'SVG ou PNG uniquement.')); return }
    if (f.size > 5 * 1024 * 1024) { setError(t('Max 5MB.', 'Max 5Mo.')); return }
    setFile(f); setError('')
    const reader = new FileReader()
    reader.onload = ev => setFilePreview(ev.target.result)
    reader.readAsDataURL(f)
  }

  // ── Reset cascade when type changes ──
  function handleTypeChange(key) {
    const [type, group] = key.split(':')
    setFlagType(type)
    setNewNameEn(''); setNewNameFr(''); setNewIso(''); setNewRegionNameEn(''); setNewRegionNameFr('')
    setSubtype('')
    setEntitySlug('')
    setCountryCode(defaultCountry)
    setRegionSlug('')
    setChangeDate('')
    setThUmbrella(group || ''); setThSubtype('')
    const cats = GROUPS.find(g => g.key === group)?.categories || []
    setThCategory(cats.length === 1 ? cats[0] : '')
  }

  // ── Reset region/city cascade when country changes ──
  function handleCountryChange(code) {
    setCountryCode(code)
    setRegionSlug('')
    setEntitySlug('')
  }

  function handleRegionChange(slug) {
    setRegionSlug(slug)
    setEntitySlug('')
    setNewRegionNameEn(''); setNewRegionNameFr('')
  }

  // Nom prérempli à l'étape des détails, à partir de l'entité choisie
  useEffect(() => {
    if (step !== 2 || labelEn) return
    const find = (list, key) => list.find(i => (i.slug || i.iso_code) === key)
    let en = '', fr = ''
    if (isNewEntity) { en = newNameEn; fr = newNameFr }
    else if (flagType === 'country') { const c = countries.find(x => x.iso_code === entitySlug); en = c?.name_en; fr = c?.name_fr }
    else if (flagType === 'region') { const r = find(regions, entitySlug); en = r?.name_en; fr = r?.name_fr }
    else if (flagType === 'city') { const c = find(cities, entitySlug); en = c?.name_en; fr = c?.name_fr }
    else if (flagType === 'thematic') { const o = find(thItems, entitySlug); en = o?.name_en; fr = o?.name_fr }
    if (en) { setLabelEn(en); if (!labelFr) setLabelFr(fr || '') }
  }, [step]) // eslint-disable-line react-hooks/exhaustive-deps

  function canProceed() {
    if (step === 0) return !!flagType
    if (step === 1) {
      if (flagType === 'country') {
        if (!entitySlug) return false
        if (isNewEntity) return newIso.length >= 2 && !!newNameEn.trim() && !countries.some(c => c.iso_code === newIso)
          && (!['constituent_country', 'dependent_territory', 'autonomous_region'].includes(newEntityType) || !!newParentIso)
        return !!subtype && (subtype !== 'new_flag' || !!changeDate)
      }
      if (flagType === 'region') {
        if (!countryCode || !newCountryOk) return false
        if (!entitySlug) return false
        if (entitySlug === '__new__') return !!newNameEn.trim() && !sameName(regions)
        return !!subtype && (subtype !== 'new_flag' || !!changeDate)
      }
      if (flagType === 'city') {
        if (!countryCode || !newCountryOk) return false
        // Région existante, nouvelle région (nom), ou « pas de région »
        if (!regionSlug) return false
        if (isNewRegion && !newRegionNameEn.trim()) return false
        if (!entitySlug) return false
        if (entitySlug === '__new__') return !!newNameEn.trim() && !sameName(cities)
        return !!subtype && (subtype !== 'new_flag' || !!changeDate)
      }
      if (flagType === 'thematic') {
        if (!thCategory || !thSubtype || !entitySlug) return false
        if (isNewEntity) return thCategory !== 'fictional' || thSubtype === 'micronation' || thSubtype === 'conceptual' || (th.fiction_media.length > 0 && !!th.fiction_universe.trim())
        return !!subtype && (subtype !== 'new_flag' || !!changeDate)
      }
      if (flagType === 'historic') {
        if (!countryCode || countryCode === '__new__' || !validFrom) return false
        if (histLevel === 'region') return !!entitySlug
        if (histLevel === 'city') return !!regionSlug && !!entitySlug
        return true
      }
      return true
    }
    if (step === 2) return isInfo ? description.trim().length >= 10 : !!labelEn
    if (step === 3) return !!file || isInfo
    return true
  }

  async function handleSubmit() {
    if (!user) return
    setSubmitting(true); setError('')
    try {
      const supabase = createClient()
      const ext = file ? file.name.split('.').pop() : null
      const entityKey = flagType === 'thematic'
        ? (isNewEntity ? (slugify(newIso) || slugify(labelEn)) : entitySlug)
        : flagType === 'region' && isNewEntity ? newRegionSlug
        : flagType === 'city' && isNewEntity ? newCitySlug
        : (isNewEntity ? (newIso || slugify(newNameEn)) : entitySlug)
      // Correction d'information : pas d'image
      const fileName = file ? `${flagType}_${entityKey || countryCode}_${Date.now()}.${ext}` : null
      if (file) {
        const { error: uploadError } = await supabase.storage.from('flag-submissions').upload(fileName, file)
        if (uploadError) throw uploadError
      }

      const { error: insertError } = await supabase.from('submissions').insert({
        user_id:            user.id,
        name:               labelEn,
        description,
        flag_type:          flagType,
        submission_subtype: isNewEntity ? 'new_entity' : subtype,
        entity_code:        entityKey,
        country_code:       flagType === 'country' ? entityKey : flagType === 'thematic' ? (th.country_code || null) : (isNewCountry ? newCountryIso : countryCode),
        file_path:          fileName,
        file_type:          ext,
        label_en:           labelEn,
        label_fr:           labelFr,
        source_url:         sourceUrl,
        facts:              facts.filter(f => f.trim()),
        valid_from:         validFrom || changeDate || null,
        valid_to:           isPermanent ? null : (validTo || null),
        is_permanent:       isPermanent,
        status:             'pending',
        metadata: {
          thematic: flagType === 'thematic' ? {
            umbrella: GROUPS.find(g => g.key === thUmbrella)?.umbrella || null, category: thCategory, subtype: thSubtype,
            adopted_year: th.adopted_year ? parseInt(th.adopted_year, 10) : null, designer: th.designer || null,
            official_status: th.official_status, geo_scope: th.geo_scope || null, temporal_status: th.temporal_status,
            founded_year: th.founded_year ? parseInt(th.founded_year, 10) : null, website_url: th.website_url || null, headquarters: th.headquarters || null,
            reality: thCategory === 'fictional' ? ((thSubtype === 'micronation' || thSubtype === 'conceptual') ? 'conceptual' : 'fictional') : 'real',
            fiction_media: thCategory === 'fictional' ? th.fiction_media : [], fiction_universe: th.fiction_universe || null,
            fiction_entity: th.fiction_entity || null, first_appearance: th.first_appearance || null,
            canonicity: thCategory === 'fictional' && th.fiction_media.length ? th.canonicity : null,
            history: th.history || null,
          } : null,
          region_slug:       flagType !== 'city' || noRegion ? null : isNewRegion ? newRegionSlug : (regionSlug || null),
          no_region:         flagType === 'city' && noRegion ? true : null,
          city_info: isPlace && subtype !== 'info' ? {
            adopted_year: ci.adopted_year && /^\d{4}$/.test(ci.adopted_year.trim()) ? parseInt(ci.adopted_year, 10) : null,
            designer:     ci.designer.trim() || null,
            town_notes:   ci.town_notes.trim() || null,
            extra_sources: [ci.source2, ci.source3].map(u => u.trim()).filter(u => /^https?:\/\//i.test(u)),
          } : null,
          change_date:       changeDate  || null,
          history_level:     flagType === 'historic' ? histLevel : null,
          history_region:    flagType === 'historic' && histLevel === 'city' && regionSlug !== '__none__' ? regionSlug : null,
          new_iso:           newIso      || null,
          new_name_en:       newNameEn   || null,
          new_name_fr:       newNameFr   || null,
          new_capital:       newCapital  || null,
          new_region:        newRegion   || null,
          new_entity_type:   newEntityType || 'sovereign',
          new_parent_iso:    (newEntityType === 'constituent_country' || newEntityType === 'dependent_territory' || newEntityType === 'autonomous_region') ? (newParentIso || null) : null,
          new_org_type:      newOrgType  || null,
          new_founded:       newFounded  || null,
          new_website:       newWebsite  || null,
          new_country_iso:     isNewCountry ? newCountryIso : null,
          new_country_name_en: isNewCountry ? newCountryNameEn.trim() : null,
          new_country_name_fr: isNewCountry ? (newCountryNameFr.trim() || null) : null,
          // If region is also new for a city submission
          new_region_slug:   flagType === 'city' && isNewRegion ? newRegionSlug : null,
          new_region_name_en: flagType === 'city' && isNewRegion ? newRegionNameEn.trim() : null,
          new_region_name_fr: flagType === 'city' && isNewRegion ? (newRegionNameFr.trim() || null) : null,
        },
      })
      if (insertError) throw insertError
      track('flag_submission_complete', { flag_type: flagType, country_iso: isNewCountry ? (newCountryIso ? String(newCountryIso).toLowerCase() : null) : (countryCode && countryCode !== '__new__' ? String(countryCode).toLowerCase() : (flagType === 'country' ? String(entityKey).toLowerCase() : null)), has_source_url: !!(sourceUrl && String(sourceUrl).trim()) })
      setSubmitted(true)
    } catch (e) {
      console.error(e)
      setError(t('An error occurred. Please try again.', 'Une erreur est survenue.'))
    }
    setSubmitting(false)
  }

  // ── Not logged in ──────────────────────────────────────────────────────────
  if (!user) return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(14,23,38,0.7)', backdropFilter: 'blur(4px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }} onClick={onClose}>
      <style>{MODAL_STYLE}</style>
      <div style={{ background: 'white', borderRadius: '20px', maxWidth: '480px', width: '100%', padding: '40px 24px', textAlign: 'center', position: 'relative' }} onClick={e => e.stopPropagation()}>
        <button onClick={onClose} style={CLOSE_BTN} aria-label="Close"><Icon name="x" size={16} /></button>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}><Icon name="flag" size={44} color={C.navy} strokeWidth={1.6} /></div>
        <h2 style={{ margin: '0 0 12px', fontSize: '20px', fontWeight: '800', color: C.navy }}>{t('Sign in to submit a flag', 'Connectez-vous pour soumettre')}</h2>
        <p style={{ margin: '0 0 24px', fontSize: '14px', color: C.muted, lineHeight: 1.6 }}>{t('You need an account to contribute.', 'Vous avez besoin d\'un compte.')}</p>
        <a href={`/${locale}/auth/login`} style={{ display: 'inline-block', padding: '12px 28px', backgroundColor: C.navy, color: C.cream, borderRadius: '10px', textDecoration: 'none', fontWeight: '700', fontSize: '14px', marginRight: '10px' }}>{t('Sign in', 'Se connecter')}</a>
        <button onClick={onClose} style={{ padding: '12px 20px', backgroundColor: 'transparent', color: C.muted, border: `1px solid ${C.border}`, borderRadius: '10px', fontSize: '14px', cursor: 'pointer' }}>{t('Cancel', 'Annuler')}</button>
      </div>
    </div>
  )

  if (submitted) return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(14,23,38,0.7)', backdropFilter: 'blur(4px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }} onClick={onClose}>
      <style>{MODAL_STYLE}</style>
      <div style={{ background: 'white', borderRadius: '20px', maxWidth: '480px', width: '100%', padding: '40px 24px', textAlign: 'center', position: 'relative' }} onClick={e => e.stopPropagation()}>
        <button onClick={onClose} style={CLOSE_BTN} aria-label="Close"><Icon name="x" size={16} /></button>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}><Icon name="checkCircle" size={52} color="#12804A" strokeWidth={1.6} /></div>
        <h2 style={{ margin: '0 0 12px', fontSize: '20px', fontWeight: '800', color: C.navy }}>{t('Submission received!', 'Soumission reçue !')}</h2>
        <p style={{ margin: '0 0 8px', fontSize: '14px', color: C.muted, lineHeight: 1.6 }}>{t('Our team will review your flag and notify you by email.', 'Notre équipe va examiner votre drapeau et vous notifier par e-mail.')}</p>
        <button onClick={onClose} style={{ marginTop: '20px', padding: '12px 28px', backgroundColor: C.navy, color: C.cream, border: 'none', borderRadius: '10px', fontSize: '14px', fontWeight: '700', cursor: 'pointer' }}>{t('Close', 'Fermer')}</button>
      </div>
    </div>
  )

  const STEPS = ['type', 'entity', 'details', 'file', 'review']

  return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(14,23,38,0.7)', backdropFilter: 'blur(4px)', zIndex: 1000, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }} className="flag-submit-overlay" onClick={onClose}>
      <style>{MODAL_STYLE}</style>
      <div className="flag-submit-modal" onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div style={{ padding: '20px 24px 0', flexShrink: 0 }}>
          <button onClick={onClose} style={CLOSE_BTN} aria-label="Close"><Icon name="x" size={16} /></button>
          <h2 style={{ margin: '0 0 4px', fontSize: '20px', fontWeight: '800', color: C.navy, display: 'flex', alignItems: 'center', gap: '10px' }}><Icon name="flag" size={22} color={C.navy} /> {t('Submit a Flag', 'Soumettre un Drapeau')}</h2>
          <p style={{ margin: '0 0 14px', fontSize: '13px', color: C.muted }}>{t('Contribute a flag to Knowflags.', 'Contribuez un drapeau à Knowflags.')}</p>
          <div style={{ display: 'flex', gap: '4px', marginBottom: '20px' }}>
            {STEPS.map((s, i) => (
              <div key={s} style={{ flex: 1, height: '4px', borderRadius: '99px', backgroundColor: i <= step ? C.navy : C.border, transition: 'background-color 0.2s' }} />
            ))}
          </div>
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '0 24px 8px' }}>

          {/* STEP 0 — Type */}
          {step === 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <p style={{ margin: '0 0 10px', fontSize: '13px', fontWeight: '700', color: C.navy }}>{t('What type of flag are you submitting?', 'Quel type de drapeau soumettez-vous ?')}</p>
              {FLAG_TYPES.map((ft, i) => {
                const on = (flagType === 'thematic' ? `thematic:${thUmbrella}` : flagType) === ft.key
                return (<div key={ft.key}>
                  {i === 4 && <p style={{ margin: '10px 0 8px', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: C.muted }}>{t('Other flags', 'Autres drapeaux')}</p>}
                  <button onClick={() => handleTypeChange(ft.key)}
                    style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '12px', padding: '11px 16px', minHeight: '56px', borderRadius: '12px', border: `2px solid ${on ? C.navy : C.border}`, backgroundColor: on ? C.navy : 'white', cursor: 'pointer', textAlign: 'left' }}>
                    <Icon name={ft.icon} size={22} color={on ? 'white' : C.navy} />
                    <span style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                      <span style={{ fontWeight: '700', fontSize: '14px', color: on ? 'white' : C.navy }}>{t(ft.en, ft.fr)}</span>
                      <span style={{ fontSize: '12px', color: on ? 'rgba(255,255,255,0.75)' : C.muted }}>{t(ft.hintEn, ft.hintFr)}</span>
                    </span>
                    {on && <Icon name="check" size={18} color="white" style={{ marginLeft: 'auto' }} />}
                  </button>
                </div>)
              })}
            </div>
          )}

          {/* STEP 1 — Entity */}
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

              {/* ── COUNTRY ── */}
              {flagType === 'country' && (<>
                <div>
                  <label style={LABEL}>{t('Select country', 'Sélectionner le pays')} *</label>
                  <CountryPicker value={entitySlug} onChange={v => { setEntitySlug(v); setSubtype(''); setChangeDate('') }}
                    countries={countries} locale={locale}
                    placeholder={t('Search a country…', 'Chercher un pays…')}
                    allowNew newLabel={t('+ New country (not in list)', '+ Nouveau pays (absent de la liste)')} />
                </div>
                {entitySlug && !isNewEntity && (
                  <div>
                    <label style={LABEL}>{t('Type of submission', 'Type de soumission')} *</label>
                    <SubtypeSelector value={subtype} onChange={setSubtype} changeDate={changeDate} onChangeDate={setChangeDate} t={t} />
                  </div>
                )}
                {isNewEntity && (
                  <div style={{ padding: '14px', backgroundColor: '#f0f9ff', borderRadius: '12px', border: '1px solid #bae6fd', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <p style={{ margin: 0, fontSize: '12px', fontWeight: '700', color: '#0369a1' }}>{t('New country information', 'Informations du nouveau pays')}</p>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div><label style={LABEL}>ISO code *</label><input value={newIso} onChange={e => setNewIso(e.target.value.toLowerCase().slice(0,3))} placeholder="xx" maxLength={3} style={INPUT} /></div>
                      <div><label style={LABEL}>{t('Region', 'Région')}</label>
                        <select value={newRegion} onChange={e => setNewRegion(e.target.value)} style={{ ...INPUT, appearance: 'none' }}>
                          <option value="">-</option>
                          {['Africa','Americas','Asia','Europe','Oceania'].map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div><label style={LABEL}>{t('Name EN', 'Nom EN')} *</label><input value={newNameEn} onChange={e => setNewNameEn(e.target.value)} style={INPUT} /></div>
                      <div><label style={LABEL}>{t('Name FR', 'Nom FR')}</label><input value={newNameFr} onChange={e => setNewNameFr(e.target.value)} style={INPUT} /></div>
                    </div>
                    <div><label style={LABEL}>{t('Capital', 'Capitale')}</label><input value={newCapital} onChange={e => setNewCapital(e.target.value)} style={INPUT} /></div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div><label style={LABEL}>{t('Type', 'Type')}</label>
                        <select value={newEntityType} onChange={e => { setNewEntityType(e.target.value); if (e.target.value === 'sovereign' || e.target.value === 'partially_recognized') setNewParentIso('') }} style={{ ...INPUT, appearance: 'none' }}>
                          <option value="sovereign">{t('Sovereign country', 'Pays souverain')}</option>
                          <option value="constituent_country">{t('Constituent country', 'Nation constitutive')}</option>
                          <option value="dependent_territory">{t('Dependent territory', 'Territoire dépendant')}</option>
                          <option value="autonomous_region">{t('Autonomous region', 'Région autonome')}</option>
                          <option value="partially_recognized">{t('Limited recognition', 'Reconnaissance limitée')}</option>
                        </select>
                      </div>
                      {(newEntityType === 'constituent_country' || newEntityType === 'dependent_territory' || newEntityType === 'autonomous_region') && (
                        <div><label style={LABEL}>{t('Parent country', 'Pays parent')} *</label>
                          <CountryPicker value={newParentIso} onChange={setNewParentIso} countries={countries} locale={locale} placeholder={t('Choose…', 'Choisir…')} allowNew={false} />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>)}

              {/* ── REGION ── */}
              {flagType === 'region' && (<>
                <div>
                  <label style={LABEL}>{t('Country', 'Pays')} *</label>
                  <CountryPicker value={countryCode} onChange={handleCountryChange}
                    countries={countries} locale={locale}
                    placeholder={t('Which country?', 'Quel pays ?')}
                    allowNew newLabel={t('+ New country (not in list)', '+ Nouveau pays (absent de la liste)')} />
                </div>

                {countryCode === '__new__' && (
                  <div style={{ padding: '14px', backgroundColor: '#f0f9ff', borderRadius: '12px', border: '1px solid #bae6fd', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <p style={{ margin: 0, fontSize: '12px', fontWeight: '700', color: '#0369a1' }}>{t('New country', 'Nouveau pays')}</p>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '10px' }}>
                      <div><label style={LABEL}>ISO code *</label><input value={newCountryIso} onChange={e => setNewCountryIso(e.target.value.toLowerCase().replace(/[^a-z-]/g, '').slice(0, 6))} placeholder="xx" style={INPUT} /></div>
                      <div><label style={LABEL}>{t('Name EN', 'Nom EN')} *</label><input value={newCountryNameEn} onChange={e => setNewCountryNameEn(e.target.value)} style={INPUT} /></div>
                    </div>
                    <div><label style={LABEL}>{t('Name FR', 'Nom FR')}</label><input value={newCountryNameFr} onChange={e => setNewCountryNameFr(e.target.value)} style={INPUT} /></div>
                  </div>
                )}

                {countryCode && newCountryOk && (
                  <div>
                    <label style={LABEL}>{t('Region', 'Région')} *</label>
                    <EntityPicker value={entitySlug} onChange={v => { setEntitySlug(v); setSubtype(''); setChangeDate('') }}
                      items={regions} getLabel={r => locale === 'fr' ? r.name_fr : r.name_en} getKey={r => r.slug}
                      locale={locale} placeholder={t('Search a region…', 'Chercher une région…')}
                      allowNew newLabel={t('+ New region (not in list)', '+ Nouvelle région (absente de la liste)')} />
                  </div>
                )}

                {/* New region inline form */}
                {entitySlug === '__new__' && (
                  <div style={{ padding: '14px', backgroundColor: '#F6F7F9', borderRadius: '12px', border: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <p style={{ margin: 0, fontSize: '12px', fontWeight: '700', color: C.navy }}>{t('New region', 'Nouvelle région')}</p>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div><label style={LABEL}>{t('Name EN', 'Nom EN')} *</label>
                        <input value={newNameEn} onChange={e => setNewNameEn(e.target.value)} placeholder="Brittany" style={INPUT} /></div>
                      <div><label style={LABEL}>{t('Name FR', 'Nom FR')}</label>
                        <input value={newNameFr} onChange={e => setNewNameFr(e.target.value)} placeholder="Bretagne" style={INPUT} /></div>
                    </div>
                    {sameName(regions) && (
                      <p style={{ margin: 0, fontSize: '12px', color: C.red }}>{t('This region is already on Knowflags: pick it in the list above.', 'Cette région existe déjà sur Knowflags : choisissez-la dans la liste ci-dessus.')}</p>
                    )}
                  </div>
                )}

                {/* Subtype for existing region */}
                {entitySlug && entitySlug !== '__new__' && (
                  <div>
                    <label style={LABEL}>{t('Type of submission', 'Type de soumission')} *</label>
                    <SubtypeSelector value={subtype} onChange={setSubtype} changeDate={changeDate} onChangeDate={setChangeDate} t={t} />
                  </div>
                )}
              </>)}

              {/* ── CITY ── */}
              {flagType === 'city' && (<>

                {/* 1. Country */}
                <div>
                  <label style={LABEL}>{t('Country', 'Pays')} *</label>
                  <CountryPicker value={countryCode} onChange={handleCountryChange}
                    countries={countries} locale={locale}
                    placeholder={t('Select country…', 'Sélectionner un pays…')}
                    allowNew newLabel={t('+ New country (not in list)', '+ Nouveau pays (absent de la liste)')} />
                </div>

                {countryCode === '__new__' && (
                  <div style={{ padding: '14px', backgroundColor: '#f0f9ff', borderRadius: '12px', border: '1px solid #bae6fd', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <p style={{ margin: 0, fontSize: '12px', fontWeight: '700', color: '#0369a1' }}>{t('New country', 'Nouveau pays')}</p>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '10px' }}>
                      <div><label style={LABEL}>ISO code *</label><input value={newCountryIso} onChange={e => setNewCountryIso(e.target.value.toLowerCase().replace(/[^a-z-]/g, '').slice(0, 6))} placeholder="xx" style={INPUT} /></div>
                      <div><label style={LABEL}>{t('Name EN', 'Nom EN')} *</label><input value={newCountryNameEn} onChange={e => setNewCountryNameEn(e.target.value)} style={INPUT} /></div>
                    </div>
                    <div><label style={LABEL}>{t('Name FR', 'Nom FR')}</label><input value={newCountryNameFr} onChange={e => setNewCountryNameFr(e.target.value)} style={INPUT} /></div>
                  </div>
                )}

                {/* 2. Région : existante, nouvelle, ou aucune */}
                {countryCode && newCountryOk && (
                  <div>
                    <label style={LABEL}>{t('Region', 'Région')} *</label>
                    <EntityPicker value={regionSlug} onChange={handleRegionChange}
                      items={regions} getLabel={r => locale === 'fr' ? r.name_fr : r.name_en} getKey={r => r.slug}
                      locale={locale} placeholder={t('Search a region…', 'Chercher une région…')}
                      extra={{ key: '__none__', label: t('No region / I don’t know', 'Pas de région / je ne sais pas') }}
                      allowNew newLabel={t('+ New region (not in list)', '+ Nouvelle région (absente de la liste)')} />
                  </div>
                )}

                {/* 2b. Nouvelle région */}
                {isNewRegion && (
                  <div style={{ padding: '14px', backgroundColor: '#F6F7F9', borderRadius: '12px', border: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <p style={{ margin: 0, fontSize: '12px', fontWeight: '700', color: C.navy }}>{t('New region', 'Nouvelle région')}</p>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div><label style={LABEL}>{t('Region name EN', 'Nom de la région EN')} *</label>
                        <input value={newRegionNameEn} onChange={e => setNewRegionNameEn(e.target.value)} placeholder="Brittany" style={INPUT} /></div>
                      <div><label style={LABEL}>{t('Region name FR', 'Nom de la région FR')}</label>
                        <input value={newRegionNameFr} onChange={e => setNewRegionNameFr(e.target.value)} placeholder="Bretagne" style={INPUT} /></div>
                    </div>
                    <p style={{ margin: 0, fontSize: '11px', color: C.muted }}>{t('The region is created without a flag; you can suggest its flag afterwards.', 'La région est créée sans drapeau ; vous pourrez proposer son drapeau ensuite.')}</p>
                  </div>
                )}

                {/* 3. Ville */}
                {countryCode && regionSlug && (!isNewRegion || newRegionNameEn.trim()) && (
                  <div>
                    <label style={LABEL}>{t('City', 'Ville')} *</label>
                    <EntityPicker value={entitySlug} onChange={v => { setEntitySlug(v); setSubtype(''); setChangeDate('') }}
                      items={cities} getLabel={c => locale === 'fr' ? c.name_fr : c.name_en} getKey={c => c.slug}
                      locale={locale} placeholder={t('Search a city…', 'Chercher une ville…')}
                      allowNew newLabel={t('+ New city (not in list)', '+ Nouvelle ville (absente de la liste)')} />
                  </div>
                )}

                {/* 3b. Nouvelle ville */}
                {entitySlug === '__new__' && (
                  <div style={{ padding: '14px', backgroundColor: '#F6F7F9', borderRadius: '12px', border: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <p style={{ margin: 0, fontSize: '12px', fontWeight: '700', color: C.navy }}>{t('New city', 'Nouvelle ville')}</p>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div><label style={LABEL}>{t('City name EN', 'Nom de la ville EN')} *</label>
                        <input value={newNameEn} onChange={e => setNewNameEn(e.target.value)} placeholder="Geneva" style={INPUT} /></div>
                      <div><label style={LABEL}>{t('City name FR', 'Nom de la ville FR')}</label>
                        <input value={newNameFr} onChange={e => setNewNameFr(e.target.value)} placeholder="Genève" style={INPUT} /></div>
                    </div>
                    {sameName(cities) && (
                      <p style={{ margin: 0, fontSize: '12px', color: C.red }}>{t('This city is already on Knowflags: pick it in the list above.', 'Cette ville existe déjà sur Knowflags : choisissez-la dans la liste ci-dessus.')}</p>
                    )}
                  </div>
                )}

                {/* Subtype for existing city */}
                {entitySlug && entitySlug !== '__new__' && (
                  <div>
                    <label style={LABEL}>{t('Type of submission', 'Type de soumission')} *</label>
                    <SubtypeSelector value={subtype} onChange={setSubtype} changeDate={changeDate} onChangeDate={setChangeDate} t={t} />
                  </div>
                )}
              </>)}

              {/* ── THEMATIC (movements, communities, organisations, fiction...) ── */}
              {flagType === 'thematic' && (<>
                {!thUmbrella && <div>
                  <label style={LABEL}>{t('Family', 'Famille')} *</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {GROUPS.map(g => {
                      const on = thUmbrella === g.key
                      return (
                        <button key={g.key} type="button" onClick={() => { setThUmbrella(g.key); setThCategory(''); setThSubtype(''); setEntitySlug('') }}
                          style={{ textAlign: 'left', padding: '11px 14px', borderRadius: '12px', border: `2px solid ${on ? C.navy : C.border}`, backgroundColor: on ? C.navy : 'white', color: on ? 'white' : C.navy, cursor: 'pointer' }}>
                          <span style={{ display: 'block', fontSize: '14px', fontWeight: 700 }}>{t(g.en, g.fr)}</span>
                          <span style={{ display: 'block', fontSize: '12px', opacity: 0.75, marginTop: '2px' }}>{t(g.descEn, g.descFr)}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>}
                {thUmbrella && (
                  <div>
                    <label style={LABEL}>{t('Category', 'Catégorie')} *</label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {GROUPS.find(g => g.key === thUmbrella).categories.map(c => (
                        <button key={c} type="button" onClick={() => { setThCategory(c); setThSubtype(''); setEntitySlug('') }}
                          style={{ minHeight: '40px', padding: '0 14px', borderRadius: '9999px', border: 'none', cursor: 'pointer', fontSize: '13px', fontWeight: 600, backgroundColor: thCategory === c ? C.navy : '#EEF1F5', color: thCategory === c ? 'white' : C.navy }}>
                          {t(CATEGORIES[c].en, CATEGORIES[c].fr)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {thCategory && (
                  <div>
                    <label style={LABEL}>{thCategory === 'fictional' ? t('Kind', 'Genre') : t('Type', 'Type')} *</label>
                    <select value={thSubtype} onChange={e => setThSubtype(e.target.value)} style={{ ...INPUT, minHeight: '44px' }}>
                      <option value="">{t('Choose…', 'Choisir…')}</option>
                      {(thCategory === 'fictional'
                        ? [['fiction', [t('From a work of fiction', 'Tiré d’une œuvre de fiction'), t('From a work of fiction', 'Tiré d’une œuvre de fiction')]], ['micronation', TH_SUBTYPES.fictional.micronation], ['conceptual', TH_SUBTYPES.fictional.conceptual]]
                        : Object.entries(TH_SUBTYPES[thCategory] || {})
                      ).map(([k, v]) => <option key={k} value={k}>{locale === 'fr' ? v[1] : v[0]}</option>)}
                    </select>
                  </div>
                )}
                {thCategory && thSubtype && (
                  <div>
                    <label style={LABEL}>{t('Flag', 'Drapeau')} *</label>
                    <EntityPicker value={entitySlug} onChange={v => { setEntitySlug(v); setSubtype(''); setChangeDate('') }}
                      items={thItems} getLabel={o => locale === 'fr' ? o.name_fr : o.name_en} getKey={o => o.slug}
                      locale={locale} placeholder={t('Search the existing flags…', 'Chercher parmi les drapeaux existants…')}
                      allowNew newLabel={t('+ New flag (not on Knowflags yet)', '+ Nouveau drapeau (pas encore sur Knowflags)')} />
                  </div>
                )}
                {thCategory && thSubtype && entitySlug && !isNewEntity && (
                  <div>
                    <label style={LABEL}>{t('Type of submission', 'Type de soumission')} *</label>
                    <SubtypeSelector value={subtype} onChange={setSubtype} changeDate={changeDate} onChangeDate={setChangeDate} t={t} />
                  </div>
                )}
                {thCategory && thSubtype && isNewEntity && (
                  <div style={{ padding: '14px', backgroundColor: '#F6F7F9', borderRadius: '12px', border: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <p style={{ margin: 0, fontSize: '12px', fontWeight: '700', color: C.navy }}>{t('About this flag', 'À propos de ce drapeau')}</p>
                    {thCategory === 'fictional' && thSubtype === 'fiction' && (<>
                      <div>
                        <label style={LABEL}>{t('Source', 'Source')} *</label>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {Object.entries(MEDIA).map(([k, v]) => {
                            const on = th.fiction_media.includes(k)
                            return (
                              <button key={k} type="button" onClick={() => setThF('fiction_media', on ? th.fiction_media.filter(x => x !== k) : [...th.fiction_media, k])}
                                style={{ minHeight: '36px', padding: '0 12px', borderRadius: '9999px', border: 'none', cursor: 'pointer', fontSize: '12px', fontWeight: 600, backgroundColor: on ? C.navy : '#EEF1F5', color: on ? 'white' : C.navy }}>
                                {locale === 'fr' ? v[1] : v[0]}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                        <div><label style={LABEL}>{t('Universe / work', 'Univers / œuvre')} *</label><input value={th.fiction_universe} onChange={e => setThF('fiction_universe', e.target.value)} placeholder="Star Wars" style={INPUT} /></div>
                        <div><label style={LABEL}>{t('First appearance', 'Première apparition')}</label><input value={th.first_appearance} onChange={e => setThF('first_appearance', e.target.value)} placeholder="Star Wars (1977)" style={INPUT} /></div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                        <div>
                          <label style={LABEL}>{t('It represents', 'Il représente')}</label>
                          <select value={th.fiction_entity} onChange={e => setThF('fiction_entity', e.target.value)} style={INPUT}>
                            <option value="">{t('Choose…', 'Choisir…')}</option>
                            {Object.entries(ENTITIES).map(([k, v]) => <option key={k} value={k}>{locale === 'fr' ? v[1] : v[0]}</option>)}
                          </select>
                        </div>
                        <div>
                          <label style={LABEL}>{t('Canon', 'Canonicité')}</label>
                          <select value={th.canonicity} onChange={e => setThF('canonicity', e.target.value)} style={INPUT}>
                            {Object.entries(CANONICITY).map(([k, v]) => <option key={k} value={k}>{locale === 'fr' ? v[1] : v[0]}</option>)}
                          </select>
                        </div>
                      </div>
                    </>)}
                    {TH_ORG.includes(thCategory) && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                        <div><label style={LABEL}>{t('Founded', 'Fondation')}</label><input type="number" value={th.founded_year} onChange={e => setThF('founded_year', e.target.value)} placeholder="1945" style={INPUT} /></div>
                        <div><label style={LABEL}>{t('Headquarters', 'Siège')}</label><input value={th.headquarters} onChange={e => setThF('headquarters', e.target.value)} style={INPUT} /></div>
                        <div style={{ gridColumn: '1 / -1' }}><label style={LABEL}>{t('Website', 'Site web')}</label><input value={th.website_url} onChange={e => setThF('website_url', e.target.value)} placeholder="https://…" style={INPUT} /></div>
                      </div>
                    )}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div><label style={LABEL}>{t('Flag adopted (year)', 'Drapeau adopté (année)')}</label><input type="number" value={th.adopted_year} onChange={e => setThF('adopted_year', e.target.value)} style={INPUT} /></div>
                      <div><label style={LABEL}>{t('Designed by', 'Conçu par')}</label><input value={th.designer} onChange={e => setThF('designer', e.target.value)} style={INPUT} /></div>
                    </div>
                    {thCategory !== 'fictional' && (<>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                        {[['official_status', t('Status', 'Statut')], ['geo_scope', t('Scope', 'Portée')], ['temporal_status', t('Period', 'Période')]].map(([k, label]) => (
                          <div key={k}>
                            <label style={LABEL}>{label}</label>
                            <select value={th[k]} onChange={e => setThF(k, e.target.value)} style={INPUT}>
                              {k === 'geo_scope' && <option value="">-</option>}
                              {Object.entries(STATUS[k]).map(([v, l]) => <option key={v} value={v}>{locale === 'fr' ? l[1] : l[0]}</option>)}
                            </select>
                          </div>
                        ))}
                      </div>
                      <div>
                        <label style={LABEL}>{t('Linked country (optional)', 'Pays lié (facultatif)')}</label>
                        <CountryPicker value={th.country_code} onChange={v => setThF('country_code', v)} countries={countries} locale={locale}
                          placeholder={t('Search a country…', 'Chercher un pays…')} />
                      </div>
                    </>)}
                  </div>
                )}
              </>)}

              {/* ── HISTORIC ── */}
              {flagType === 'historic' && (<>
                <div>
                  <label style={LABEL}>{t('Former flag of', 'Ancien drapeau de')} *</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {[['country', t('A country', 'Un pays')], ['region', t('A region', 'Une région')], ['city', t('A city', 'Une ville')]].map(([k, l]) => (
                      <button key={k} type="button" onClick={() => { setHistLevel(k); setRegionSlug(''); setEntitySlug('') }}
                        style={{ minHeight: '40px', padding: '0 14px', borderRadius: '9999px', border: 'none', cursor: 'pointer', fontSize: '13px', fontWeight: 600, backgroundColor: histLevel === k ? C.navy : '#EEF1F5', color: histLevel === k ? 'white' : C.navy }}>
                        {l}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label style={LABEL}>{histLevel === 'country' ? t('Country this flag belongs to', 'Pays auquel appartient ce drapeau') : t('Country', 'Pays')} *</label>
                  <CountryPicker value={countryCode} onChange={handleCountryChange}
                    countries={countries} locale={locale}
                    placeholder={t('Select country…', 'Sélectionner un pays…')} />
                </div>
                {histLevel === 'region' && countryCode && (
                  <div>
                    <label style={LABEL}>{t('Region', 'Région')} *</label>
                    <EntityPicker value={entitySlug} onChange={setEntitySlug}
                      items={regions} getLabel={r => locale === 'fr' ? r.name_fr : r.name_en} getKey={r => r.slug}
                      locale={locale} placeholder={t('Search a region…', 'Chercher une région…')} />
                    <p style={{ margin: '4px 0 0', fontSize: '11px', color: C.muted }}>{t('The region must already be on Knowflags.', 'La région doit déjà exister sur Knowflags.')}</p>
                  </div>
                )}
                {histLevel === 'city' && countryCode && (<>
                  <div>
                    <label style={LABEL}>{t('Region', 'Région')} *</label>
                    <EntityPicker value={regionSlug} onChange={handleRegionChange}
                      items={regions} getLabel={r => locale === 'fr' ? r.name_fr : r.name_en} getKey={r => r.slug}
                      extra={{ key: '__none__', label: t('No region / I don’t know', 'Pas de région / je ne sais pas') }}
                      locale={locale} placeholder={t('Search a region…', 'Chercher une région…')} />
                  </div>
                  {regionSlug && (
                    <div>
                      <label style={LABEL}>{t('City', 'Ville')} *</label>
                      <EntityPicker value={entitySlug} onChange={setEntitySlug}
                        items={cities} getLabel={c => locale === 'fr' ? c.name_fr : c.name_en} getKey={c => c.slug}
                        locale={locale} placeholder={t('Search a city…', 'Chercher une ville…')} />
                      <p style={{ margin: '4px 0 0', fontSize: '11px', color: C.muted }}>{t('The city must already be on Knowflags.', 'La ville doit déjà exister sur Knowflags.')}</p>
                    </div>
                  )}
                </>)}
                {countryCode && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div><label style={LABEL}>{t('Used from', 'Utilisé depuis')} *</label><input type="date" value={validFrom} onChange={e => setValidFrom(e.target.value)} style={INPUT} /></div>
                    <div><label style={LABEL}>{t('Used until', "Utilisé jusqu'au")}</label><input type="date" value={validTo} onChange={e => { setValidTo(e.target.value); setIsPermanent(!e.target.value) }} style={INPUT} /></div>
                  </div>
                )}
              </>)}
            </div>
          )}

          {/* STEP 2 — Details */}
          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {isInfo ? (
                <div>
                  <label style={LABEL}>{t('What is wrong, and what is correct?', 'Qu’est-ce qui est faux, et quelle est la bonne information ?')} *</label>
                  <textarea value={description} onChange={e => setDescription(e.target.value)} rows={5}
                    placeholder={t('Example: the flag was adopted in 1989, not 1991.', 'Exemple : le drapeau a été adopté en 1989, pas en 1991.')} style={{ ...INPUT, resize: 'vertical' }} />
                  <p style={{ margin: '4px 0 0', fontSize: '11px', color: C.muted }}>{t('Add a source below so we can check it quickly.', 'Ajoutez une source ci-dessous pour que nous puissions vérifier rapidement.')}</p>
                </div>
              ) : (
              <p style={{ margin: 0, fontSize: '12px', color: C.muted, lineHeight: 1.5 }}>{t('Name of the place, group or organisation, without the word "flag".', 'Nom du lieu, du groupe ou de l’organisation, sans le mot « drapeau ».')}</p>
              )}
              {!isInfo && (<>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div><label style={LABEL}>{t('Name EN', 'Nom EN')} *</label><input value={labelEn} onChange={e => setLabelEn(e.target.value)} placeholder="France" style={INPUT} /></div>
                <div><label style={LABEL}>{t('Name FR', 'Nom FR')}</label><input value={labelFr} onChange={e => setLabelFr(e.target.value)} placeholder="France" style={INPUT} /></div>
              </div>
              <div>
                <label style={LABEL}>{t('Description', 'Description')}</label>
                <textarea value={description} onChange={e => setDescription(e.target.value)} rows={3}
                  placeholder={t('History and symbolism…', 'Histoire et symbolisme…')} style={{ ...INPUT, resize: 'vertical' }} />
              </div>
              {flagType === 'thematic' && (
                <div>
                  <label style={LABEL}>{thCategory === 'fictional' ? t('Origin of the flag', 'Origine du drapeau') : t('History (how the movement or flag was created)', 'Histoire (création du mouvement ou du drapeau)')}</label>
                  <textarea value={th.history} onChange={e => setThF('history', e.target.value)} rows={4}
                    placeholder={t('Who created it, when, why, and how it spread…', 'Qui l’a créé, quand, pourquoi, et comment il s’est diffusé…')} style={{ ...INPUT, resize: 'vertical' }} />
                </div>
              )}
              </>)}
              <div>
                <label style={LABEL}>{t('Source URL', 'URL source')}</label>
                <input value={sourceUrl} onChange={e => setSourceUrl(e.target.value)} placeholder="https://wikipedia.org/…" style={INPUT} />
              </div>
              {!isInfo && (
              <div>
                <label style={LABEL}>{t('Fun facts', 'Anecdotes')}</label>
                {facts.map((f, i) => (
                  <div key={i} style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                    <input value={f} onChange={e => setFacts(prev => prev.map((x, j) => j === i ? e.target.value : x))}
                      placeholder={t(`Fact ${i+1}…`, `Anecdote ${i+1}…`)} style={{ ...INPUT, flex: 1 }} />
                    {facts.length > 1 && (
                      <button onClick={() => setFacts(prev => prev.filter((_, j) => j !== i))}
                        aria-label="Remove" style={{ padding: '0 10px', background: 'transparent', border: `1px solid ${C.border}`, borderRadius: '8px', cursor: 'pointer', color: C.muted, display: 'flex', alignItems: 'center' }}><Icon name="x" size={16} /></button>
                    )}
                  </div>
                ))}
                {facts.length < 5 && (
                  <button onClick={() => setFacts(p => [...p, ''])}
                    style={{ fontSize: '12px', color: C.navy, background: 'none', border: `1px dashed ${C.border}`, borderRadius: '8px', padding: '7px 14px', cursor: 'pointer', width: '100%', fontWeight: '600' }}>
                    + {t('Add a fact', 'Ajouter une anecdote')}
                  </button>
                )}
              </div>
              )}
              {!isInfo && isPlace && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '14px', borderRadius: '12px', backgroundColor: C.secondary }}>
                <p style={{ margin: 0, fontSize: '12px', fontWeight: 700, color: C.navy }}>{t('More about this place and its flag (optional)', 'Plus sur ce lieu et son drapeau (facultatif)')}</p>
                <p style={{ margin: 0, fontSize: '12px', color: C.muted, lineHeight: 1.5 }}>{t('These details are shown on the page with their sources. The more you add, the less we have to look up.', 'Ces informations sont affichées sur la page avec leurs sources. Plus vous en ajoutez, moins nous aurons à les chercher.')}</p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '12px' }}>
                  <div><label style={LABEL}>{t('Year adopted', 'Année d’adoption')}</label><input inputMode="numeric" maxLength={4} value={ci.adopted_year} onChange={e => setCiF('adopted_year', e.target.value.replace(/\D/g, ''))} placeholder="2021" style={INPUT} /></div>
                  <div><label style={LABEL}>{t('Designed by', 'Conçu par')}</label><input value={ci.designer} onChange={e => setCiF('designer', e.target.value)} placeholder={t('Person, committee or contest', 'Personne, comité ou concours')} style={INPUT} /></div>
                </div>
                <div>
                  <label style={LABEL}>{t('About the place', 'À propos du lieu')}</label>
                  <textarea value={ci.town_notes} onChange={e => setCiF('town_notes', e.target.value)} rows={3}
                    placeholder={t('History, population, landmarks…', 'Histoire, population, lieux marquants…')} style={{ ...INPUT, resize: 'vertical' }} />
                </div>
                <div>
                  <label style={LABEL}>{t('More sources', 'Autres sources')}</label>
                  <input value={ci.source2} onChange={e => setCiF('source2', e.target.value)} placeholder="https://…" style={{ ...INPUT, marginBottom: '8px' }} />
                  <input value={ci.source3} onChange={e => setCiF('source3', e.target.value)} placeholder="https://…" style={INPUT} />
                </div>
              </div>
              )}            </div>
          )}

          {/* STEP 3 — File */}
          {step === 3 && (
            <div>
              <p style={{ margin: '0 0 16px', fontSize: '13px', color: C.muted }}>{t('Upload the flag image. SVG preferred.', 'Téléchargez l\'image. SVG préféré.')}</p>
              {flagType === 'thematic' && (
                <p style={{ margin: '-8px 0 16px', fontSize: '12px', color: C.muted, lineHeight: 1.5 }}>
                  {t('Only upload an image you are allowed to share: your own drawing, a public-domain design or a free licence. Logos and artwork from films, series or games usually belong to their studios.',
                     'N’envoyez qu’une image que vous avez le droit de partager : votre propre dessin, un dessin du domaine public ou sous licence libre. Les logos et visuels de films, séries ou jeux appartiennent généralement à leurs studios.')}
                </p>
              )}
              <input ref={fileRef} type="file" accept=".svg,.png" style={{ display: 'none' }} onChange={handleFile} />
              {!file ? (
                <button onClick={() => fileRef.current?.click()}
                  style={{ width: '100%', padding: '40px 20px', border: `2px dashed ${C.border}`, borderRadius: '14px', backgroundColor: C.bg, cursor: 'pointer', textAlign: 'center' }}>
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}><Icon name="upload" size={32} color={C.navy} strokeWidth={1.6} /></div>
                  <div style={{ fontSize: '14px', fontWeight: '700', color: C.navy, marginBottom: '4px' }}>{t('Click to upload', 'Cliquer pour téléverser')}</div>
                  <div style={{ fontSize: '12px', color: C.muted }}>{t('SVG or PNG | max 5 MB', 'SVG ou PNG | max 5 Mo')}</div>
                </button>
              ) : (
                <div style={{ border: '2px solid #12804A', borderRadius: '14px', overflow: 'hidden', backgroundColor: '#f0fdf4' }}>
                  {filePreview && (
                    <div style={{ padding: '20px', display: 'flex', justifyContent: 'center', backgroundColor: 'white' }}>
                      <img src={filePreview} alt="preview" style={{ maxHeight: '160px', maxWidth: '100%', objectFit: 'contain', borderRadius: '6px' }} />
                    </div>
                  )}
                  <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Icon name="checkCircle" size={20} color="#12804A" />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '13px', fontWeight: '700', color: C.navy }}>{file.name}</div>
                      <div style={{ fontSize: '11px', color: C.muted }}>{(file.size / 1024).toFixed(1)} KB</div>
                    </div>
                    <button onClick={() => { setFile(null); setFilePreview(null) }}
                      style={{ padding: '6px 12px', backgroundColor: 'transparent', border: `1px solid ${C.border}`, borderRadius: '8px', cursor: 'pointer', fontSize: '12px', color: C.muted }}>
                      {t('Change', 'Changer')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 4 — Review */}
          {step === 4 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <p style={{ margin: '0 0 8px', fontSize: '13px', color: C.muted }}>{t('Review before submitting.', 'Vérifiez avant d\'envoyer.')}</p>
              {[
                [t('Type', 'Type'),        typeLabel(flagType, thUmbrella, locale)],
                [t('Subtype', 'Sous-type'), isNewEntity ? t('New entity', 'Nouvelle entité') : (subtype || '-')],
                [t('Entity', 'Entité'),    flagType === 'thematic' ? (isNewEntity ? (newNameEn || labelEn || t('New', 'Nouveau')) : (thItems.find(o => o.slug === entitySlug)?.[locale === 'fr' ? 'name_fr' : 'name_en'] || entitySlug))
                  : flagType === 'region' ? (isNewEntity ? `${newNameEn} (${t('new', 'nouvelle')})` : (regions.find(r => r.slug === entitySlug)?.[locale === 'fr' ? 'name_fr' : 'name_en'] || entitySlug))
                  : flagType === 'city' ? (isNewEntity ? `${newNameEn} (${t('new', 'nouvelle')})` : (cities.find(c => c.slug === entitySlug)?.[locale === 'fr' ? 'name_fr' : 'name_en'] || entitySlug))
                  : flagType === 'historic' ? null
                  : (isNewEntity ? `${newNameEn} (${newIso})` : entitySlug)],
                [t('Country', 'Pays'),     flagType !== 'country' ? (isNewCountry ? `${newCountryNameEn} (${newCountryIso})` : countries.find(c => c.iso_code === countryCode)?.[locale === 'fr' ? 'name_fr' : 'name_en'] || countryCode) : null],
                [t('Category', 'Catégorie'), flagType === 'thematic' && thCategory ? t(CATEGORIES[thCategory].en, CATEGORIES[thCategory].fr) : null],
                [t('Universe', 'Univers'), flagType === 'thematic' ? th.fiction_universe : null],
                [t('Region', 'Région'),    flagType === 'city' ? (noRegion ? t('No region', 'Sans région') : isNewRegion ? `${newRegionNameEn} (${t('new', 'nouvelle')})` : (regions.find(r => r.slug === regionSlug)?.[locale === 'fr' ? 'name_fr' : 'name_en'] || regionSlug)) : null],
                ['Name EN',               isInfo ? null : labelEn],
                [t('Correction', 'Correction'), isInfo ? description : null],
                [t('Period', 'Période'),  flagType === 'historic' ? `${validFrom || '?'} | ${validTo || t('today', 'aujourd’hui')}` : null],
                [t('File', 'Fichier'),    file?.name],
              ].filter(([, v]) => v).map(([label, value]) => (
                <div key={label} style={{ display: 'flex', gap: '12px', padding: '9px 12px', backgroundColor: C.bg, borderRadius: '8px', border: `1px solid ${C.border}` }}>
                  <span style={{ fontSize: '11px', fontWeight: '700', color: C.muted, minWidth: '70px' }}>{label}</span>
                  <span style={{ fontSize: '12px', color: C.navy, fontWeight: '600' }}>{value}</span>
                </div>
              ))}
              {filePreview && (
                <div style={{ border: `1px solid ${C.border}`, borderRadius: '10px', overflow: 'hidden', marginTop: '4px' }}>
                  <img src={filePreview} alt="preview" style={{ width: '100%', maxHeight: '100px', objectFit: 'contain', backgroundColor: 'white', padding: '10px' }} />
                </div>
              )}
            </div>
          )}

          {error && (
            <div style={{ margin: '12px 0', padding: '10px 14px', backgroundColor: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '10px', fontSize: '13px', color: C.red }}>
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: '16px 24px', paddingBottom: 'max(16px, env(safe-area-inset-bottom))', borderTop: `1px solid ${C.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
          <button onClick={() => step === 0 ? onClose() : setStep(s => (s === 4 && isInfo ? 2 : s - 1))}
            style={{ padding: '10px 18px', backgroundColor: 'transparent', color: C.muted, border: `1px solid ${C.border}`, borderRadius: '10px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>
            {step === 0 ? t('Cancel', 'Annuler') : t('← Back', '← Retour')}
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '12px', color: C.muted }}>{t(`Step ${step + 1} of ${STEPS.length}`, `Étape ${step + 1} sur ${STEPS.length}`)}</span>
            {step < STEPS.length - 1 ? (
              <button onClick={() => setStep(s => (s === 2 && isInfo ? 4 : s + 1))} disabled={!canProceed()}
                style={{ padding: '10px 22px', backgroundColor: canProceed() ? C.navy : C.border, color: canProceed() ? 'white' : C.muted, border: 'none', borderRadius: '10px', fontSize: '13px', fontWeight: '700', cursor: canProceed() ? 'pointer' : 'not-allowed' }}>
                {t('Next →', 'Suivant →')}
              </button>
            ) : (
              <button onClick={handleSubmit} disabled={submitting}
                style={{ padding: '10px 22px', backgroundColor: C.green, color: 'white', border: 'none', borderRadius: '10px', fontSize: '13px', fontWeight: '700', cursor: submitting ? 'not-allowed' : 'pointer', opacity: submitting ? 0.7 : 1 }}>
                {submitting ? t('Submitting…', 'Envoi…') : t('Submit', 'Soumettre')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

const CLOSE_BTN = {
  position: 'absolute', top: '16px', right: '16px',
  width: '32px', height: '32px', borderRadius: '50%',
  backgroundColor: '#EEF1F5', border: 'none', cursor: 'pointer', fontSize: '14px', color: '#566173',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
}