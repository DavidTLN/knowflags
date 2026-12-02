'use client'

/*
 * AvatarFlagPicker — lets a member choose the flag shown in the corner of their
 * avatar (profiles.country). Saved at once; the header listens to the
 * 'kf:avatar-flag' event so it updates without a reload.
 */

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-client'
import { flagUrl } from '@/components/UserAvatar'

const C = { ink: '#0E1726', muted: '#566173', line: '#E3E7ED', sunken: '#EEF1F5', brand: '#2448D8', brandTint: '#EBF0FF', green: '#12804A', red: '#D62828' }

const fold = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function AvatarFlagPicker({ userId, value, locale, onChange }) {
  const t = (en, fr) => locale === 'fr' ? fr : en
  const [countries, setCountries] = useState([])
  const [q, setQ] = useState('')
  const [saving, setSaving] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    createClient().from('countries').select('iso_code, name_en, name_fr').order(locale === 'fr' ? 'name_fr' : 'name_en')
      .then(({ data }) => setCountries(data || []))
  }, [locale])

  const name = (c) => (locale === 'fr' ? c.name_fr : c.name_en) || c.name_en
  const f = fold(q.trim())
  const list = f ? countries.filter(c => fold(name(c)).includes(f) || c.iso_code === f) : countries

  async function pick(code) {
    if (code === value || saving) return
    setSaving(code ?? 'none'); setError('')
    const { error: err } = await createClient().from('profiles').update({ country: code, updated_at: new Date().toISOString() }).eq('user_id', userId)
    setSaving(null)
    if (err) { setError(t('Could not save. Try again in a moment.', 'Enregistrement impossible. Réessaie dans un instant.')); return }
    onChange?.(code)
    window.dispatchEvent(new CustomEvent('kf:avatar-flag', { detail: code }))
  }

  const tile = (active) => ({
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', padding: '10px 6px', minHeight: '44px',
    borderRadius: '10px', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'center',
    backgroundColor: active ? C.brandTint : '#FFFFFF', border: `1.5px solid ${active ? C.brand : C.line}`,
  })
  const label = { fontSize: '12px', fontWeight: 600, color: C.ink, lineHeight: 1.25, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }

  return (
    <div>
      <label htmlFor="pf-flag-search" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{t('Search a country', 'Rechercher un pays')}</label>
      <input id="pf-flag-search" type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t('Search a country', 'Rechercher un pays')}
        style={{ width: '100%', boxSizing: 'border-box', height: '44px', padding: '0 14px', borderRadius: '10px', border: `1.5px solid ${C.line}`, fontSize: '16px', color: C.ink, outline: 'none', marginBottom: '10px', fontFamily: 'inherit' }} />
      {error && <p role="alert" style={{ margin: '0 0 8px', fontSize: '13px', color: C.red }}>{error}</p>}
      <div role="radiogroup" aria-label={t('Avatar flag', 'Drapeau de l’avatar')}
        style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))', gap: '8px', maxHeight: '320px', overflowY: 'auto', padding: '2px' }}>
        {!q && (
          <button type="button" role="radio" aria-checked={!value} onClick={() => pick(null)} style={tile(!value)}>
            <img src="/logo-square.svg" alt="" style={{ width: '40px', height: '28px', objectFit: 'contain' }} />
            <span style={label}>{saving === 'none' ? t('Saving…', 'Enregistrement…') : t('Knowflags (default)', 'Knowflags (par défaut)')}</span>
          </button>
        )}
        {list.map(c => {
          const active = value === c.iso_code
          return (
            <button key={c.iso_code} type="button" role="radio" aria-checked={active} onClick={() => pick(c.iso_code)} style={tile(active)}>
              <img src={flagUrl(c.iso_code, 80)} alt="" loading="lazy" style={{ width: '40px', height: '28px', objectFit: 'cover', borderRadius: '3px', boxShadow: '0 0 0 1px rgba(14,23,38,0.12)' }} />
              <span style={label}>{saving === c.iso_code ? t('Saving…', 'Enregistrement…') : name(c)}</span>
            </button>
          )
        })}
        {q && list.length === 0 && (
          <p style={{ gridColumn: '1 / -1', margin: '8px 0', fontSize: '13px', color: C.muted }}>{t('No country matches this search.', 'Aucun pays ne correspond à cette recherche.')}</p>
        )}
      </div>
    </div>
  )
}
