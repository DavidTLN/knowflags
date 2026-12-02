'use client'

/*
 * AvatarFlagPicker — lets a member choose the flag shown in the corner of their
 * avatar (profiles.country). Any Knowflags flag can be chosen: countries (stored
 * as their ISO code), regions and cities, thematic flags and historical flags
 * (stored as their image path or URL; see flagSrc in UserAvatar).
 * Saved at once; the header listens to the 'kf:avatar-flag' event so it updates
 * without a reload.
 */

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-client'
import { flagSrc } from '@/components/UserAvatar'

const C = { ink: '#0E1726', muted: '#566173', line: '#E3E7ED', sunken: '#EEF1F5', brand: '#2448D8', brandTint: '#EBF0FF', red: '#D62828' }
const MAX_SHOWN = 150

const fold = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const year = (d) => d ? String(d).slice(0, 4) : ''

export default function AvatarFlagPicker({ userId, value, locale, onChange }) {
  const t = (en, fr) => locale === 'fr' ? fr : en
  const [items, setItems] = useState(null)
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('all')
  const [saving, setSaving] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const sb = createClient()
    const fr = locale === 'fr'
    const nm = (r) => (fr ? r.name_fr : r.name_en) || r.name_en || r.name_fr || ''
    Promise.all([
      sb.from('countries').select('iso_code, name_en, name_fr'),
      sb.from('subnational_flags').select('slug, name_en, name_fr, image_path, iso_code').not('image_path', 'is', null),
      sb.from('thematic_flags').select('slug, name_en, name_fr, image_url').eq('is_published', true).not('image_url', 'is', null),
      sb.from('country_flag_history').select('iso_code, image_url, date_start, date_end, label_en, label_fr').not('image_url', 'is', null).not('image_url', 'like', 'https://flagcdn.com%'),
    ]).then(([co, sub, th, hi]) => {
      const countryName = {}
      ;(co.data || []).forEach(c => { countryName[c.iso_code] = nm(c) })
      const list = []
      ;(co.data || []).forEach(c => list.push({ key: c.iso_code, kind: 'country', name: nm(c), extra: '' }))
      ;(sub.data || []).forEach(s => list.push({ key: s.image_path, kind: 'sub', name: nm(s), extra: countryName[s.iso_code?.slice(0, 2)] || '' }))
      ;(th.data || []).forEach(f => list.push({ key: f.image_url, kind: 'thematic', name: nm(f), extra: '' }))
      // flagcdn entries are current flags, already listed as countries (filtered in the query: rows cap at 1000)
      ;(hi.data || []).forEach(h => {
          const span = [year(h.date_start), year(h.date_end)].filter(Boolean).join('-')
          list.push({ key: h.image_url, kind: 'history', name: countryName[h.iso_code] || (fr ? h.label_fr : h.label_en) || '', extra: [span, fr ? h.label_fr : h.label_en].filter(Boolean).join(' | ') })
        })
      const seen = new Set()
      const unique = list.filter(i => i.key && i.name && !seen.has(i.key) && seen.add(i.key))
      unique.sort((a, b) => a.name.localeCompare(b.name, locale) || a.extra.localeCompare(b.extra, locale))
      setItems(unique)
    })
  }, [locale])

  const KINDS = [
    ['all', t('All', 'Tous')],
    ['country', t('Countries', 'Pays')],
    ['sub', t('Regions and cities', 'Régions et villes')],
    ['thematic', t('Thematic', 'Thématiques')],
    ['history', t('Historical', 'Historiques')],
  ]

  const f = fold(q.trim())
  const filtered = (items || []).filter(i =>
    (kind === 'all' || i.kind === kind) &&
    (!f || fold(i.name).includes(f) || fold(i.extra).includes(f) || (i.kind === 'country' && i.key === f)))
  const shown = filtered.slice(0, MAX_SHOWN)

  async function pick(ref) {
    if (ref === value || saving) return
    setSaving(ref ?? 'none'); setError('')
    const { error: err } = await createClient().from('profiles').update({ country: ref, updated_at: new Date().toISOString() }).eq('user_id', userId)
    setSaving(null)
    if (err) { setError(t('Could not save. Try again in a moment.', 'Enregistrement impossible. Réessaie dans un instant.')); return }
    onChange?.(ref)
    window.dispatchEvent(new CustomEvent('kf:avatar-flag', { detail: ref }))
  }

  const chip = (active) => ({
    padding: '0 14px', minHeight: '36px', borderRadius: '9999px', fontSize: '13px', fontWeight: 600, whiteSpace: 'nowrap',
    border: `1.5px solid ${active ? C.ink : C.line}`, backgroundColor: active ? C.ink : '#FFFFFF', color: active ? '#FFFFFF' : C.muted,
    cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s',
  })
  const tile = (active) => ({
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', padding: '10px 6px', minHeight: '44px',
    borderRadius: '10px', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'center',
    backgroundColor: active ? C.brandTint : '#FFFFFF', border: `1.5px solid ${active ? C.brand : C.line}`,
  })
  const clamp = (n) => ({ overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: n, WebkitBoxOrient: 'vertical' })
  const label = { fontSize: '12px', fontWeight: 600, color: C.ink, lineHeight: 1.25, ...clamp(2) }
  const sub = { fontSize: '11px', color: C.muted, lineHeight: 1.25, ...clamp(1) }

  return (
    <div>
      <label htmlFor="pf-flag-search" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{t('Search a flag', 'Rechercher un drapeau')}</label>
      <input id="pf-flag-search" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t('Search a flag', 'Rechercher un drapeau')}
        style={{ width: '100%', boxSizing: 'border-box', height: '44px', padding: '0 14px', borderRadius: '10px', border: `1.5px solid ${C.line}`, fontSize: '16px', color: C.ink, outline: 'none', marginBottom: '10px', fontFamily: 'inherit' }} />
      <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '10px' }}>
        {KINDS.map(([k, l]) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} style={chip(kind === k)}>{l}</button>
        ))}
      </div>
      {error && <p role="alert" style={{ margin: '0 0 8px', fontSize: '13px', color: C.red }}>{error}</p>}
      {!items ? (
        <p style={{ margin: '8px 0', fontSize: '13px', color: C.muted }}>{t('Loading flags…', 'Chargement des drapeaux…')}</p>
      ) : (
        <div role="radiogroup" aria-label={t('Avatar flag', 'Drapeau de l’avatar')}
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: '8px', maxHeight: '340px', overflowY: 'auto', padding: '2px' }}>
          {!q && kind === 'all' && (
            <button type="button" role="radio" aria-checked={!value} onClick={() => pick(null)} style={tile(!value)}>
              <img src="/logo-square.svg" alt="" style={{ width: '40px', height: '28px', objectFit: 'contain' }} />
              <span style={label}>{saving === 'none' ? t('Saving…', 'Enregistrement…') : t('Knowflags (default)', 'Knowflags (par défaut)')}</span>
            </button>
          )}
          {shown.map(i => {
            const active = value === i.key
            return (
              <button key={i.key} type="button" role="radio" aria-checked={active} onClick={() => pick(i.key)} style={tile(active)}>
                <img src={flagSrc(i.key, 80)} alt="" loading="lazy" decoding="async" style={{ width: '40px', height: '28px', objectFit: 'contain', borderRadius: '3px' }} />
                <span style={label}>{saving === i.key ? t('Saving…', 'Enregistrement…') : i.name}</span>
                {i.extra && <span style={sub}>{i.extra}</span>}
              </button>
            )
          })}
          {filtered.length === 0 && (
            <p style={{ gridColumn: '1 / -1', margin: '8px 0', fontSize: '13px', color: C.muted }}>{t('No flag matches this search.', 'Aucun drapeau ne correspond à cette recherche.')}</p>
          )}
          {filtered.length > MAX_SHOWN && (
            <p style={{ gridColumn: '1 / -1', margin: '8px 0', fontSize: '13px', color: C.muted }}>
              {t(`${MAX_SHOWN} of ${filtered.length} flags shown. Type a name to narrow the list.`, `${MAX_SHOWN} drapeaux affichés sur ${filtered.length}. Tape un nom pour affiner.`)}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
