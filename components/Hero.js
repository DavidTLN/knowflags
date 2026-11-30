'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useLocale } from 'next-intl'
import { createClient } from '@/lib/supabase-client'

// ── DS Tokens ─────────────────────────────────────────────────────────────────
const DS = {
  navy:    '#0E1726',
  navyL:   '#1A3A6B',
  bg:      '#FFFFFF',
  bgAlt:   '#FAFBFC',
  border:  '#E3E7ED',
  muted:   '#6B7587',
  gold:    '#F4B400',
  green:   '#12804A',
}

// Fallback if the DB fetch fails — South Africa (striking flag)
const FALLBACK = { code: 'za', name_en: 'South Africa', name_fr: 'Afrique du Sud' }

// Deterministic daily pick: stable shuffle (seeded) + index by day → no repeat
// until every flag has been shown once, same flag for everyone on a given day.
function seededShuffle(arr, seed) {
  let a = seed >>> 0
  const rng = () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function pickDailyFlag(countries) {
  if (!countries || countries.length === 0) return FALLBACK
  const sorted = [...countries].sort((x, y) => x.code.localeCompare(y.code))
  const shuffled = seededShuffle(sorted, 0x4B6E0F)   // constant seed → fixed order
  const dayIndex = Math.floor(Date.now() / 86400000)
  return shuffled[dayIndex % shuffled.length]
}

// ── Skeleton ──────────────────────────────────────────────────────────────────
function Skeleton({ isMobile }) {
  return (
    <div style={{
      display: 'flex', flexDirection: isMobile ? 'column' : 'row',
      gap: isMobile ? '24px' : '56px', alignItems: isMobile ? 'stretch' : 'center',
      animation: 'pulse 1.5s ease-in-out infinite',
    }}>
      <div style={{ flex: '0 0 auto', width: isMobile ? '100%' : 'min(440px, 48%)', aspectRatio: '3/2', backgroundColor: DS.border, borderRadius: '16px', opacity: 0.5 }} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ width: '120px', height: '10px', backgroundColor: DS.border, borderRadius: '99px' }} />
        <div style={{ width: '75%', height: '36px', backgroundColor: DS.border, borderRadius: '8px' }} />
        <div style={{ width: '55%', height: '36px', backgroundColor: DS.border, borderRadius: '8px' }} />
        <div style={{ width: '90%', height: '14px', backgroundColor: DS.border, borderRadius: '6px' }} />
        <div style={{ width: '140px', height: '46px', backgroundColor: DS.border, borderRadius: '12px', marginTop: '6px' }} />
      </div>
      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }`}</style>
    </div>
  )
}

// Highlighted country name — gold marker, stands out from the navy title
function FlagName({ children }) {
  return (
    <span style={{
      color: DS.navy,
      backgroundColor: 'rgba(244,180,0,0.30)',
      padding: '0 8px', borderRadius: '8px',
      boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone',
      whiteSpace: 'nowrap',
    }}>{children}</span>
  )
}

// ── Main Hero component ───────────────────────────────────────────────────────
export default function Hero() {
  const locale = useLocale()
  const isFr   = locale === 'fr'

  const [flag,     setFlag]     = useState(null)
  const [loading,  setLoading]  = useState(true)
  const [isMobile, setIsMobile] = useState(false)
  const [imgHover, setImgHover] = useState(false)
  const [btnHover, setBtnHover] = useState(false)

  useEffect(() => {
    function check() { setIsMobile(window.innerWidth < 768) }
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const supabase = await createClient()
        const { data } = await supabase.from('countries').select('iso_code, name_en, name_fr')
        if (cancelled) return
        const list = (data || []).map(c => ({ code: c.iso_code, name_en: c.name_en, name_fr: c.name_fr }))
        setFlag(pickDailyFlag(list))
      } catch {
        if (!cancelled) setFlag(FALLBACK)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [])

  const name       = flag ? (isFr ? (flag.name_fr || flag.name_en) : flag.name_en) : ''
  const detailLink = flag ? `/${locale}/countries/${flag.code}` : `/${locale}/countries`
  const imageUrl   = flag ? `https://flagcdn.com/w640/${flag.code}.png` : null

  // Featured flag card — sits under the home hero (the hero itself now carries
  // the headline, the search and the Flag of the day game).
  return (
    <section style={{ backgroundColor: '#F6F7F9', padding: isMobile ? '0 16px 40px' : '0 24px 64px' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        {loading ? (
          <Skeleton isMobile={isMobile} />
        ) : (
          <div style={{
            backgroundColor: '#FFFFFF', border: '1px solid #E3E7ED', borderRadius: '20px',
            padding: isMobile ? '16px' : '24px', display: 'grid',
            gridTemplateColumns: isMobile ? '1fr' : '360px minmax(0, 1fr)', gap: isMobile ? '16px' : '32px', alignItems: 'center',
          }}>
            <Link prefetch={false} href={detailLink} aria-label={name}
              onMouseEnter={() => setImgHover(true)} onMouseLeave={() => setImgHover(false)}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', aspectRatio: '3 / 2', borderRadius: '14px', backgroundColor: '#EEF1F5' }}>
              <img src={imageUrl} alt={name} style={{
                maxWidth: '82%', maxHeight: '78%', display: 'block', borderRadius: '3px',
                boxShadow: imgHover ? '0 16px 40px rgba(14,23,38,0.22)' : '0 8px 24px rgba(14,23,38,0.16)',
                transform: imgHover ? 'translateY(-3px)' : 'none', transition: 'box-shadow 0.2s ease, transform 0.2s ease',
              }} />
            </Link>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
              <span style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#566173' }}>
                {isFr ? 'Drapeau à la une' : 'Featured flag'}
              </span>
              <h2 style={{ margin: 0, fontSize: isMobile ? '26px' : '34px', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.1, color: '#0E1726' }}>
                {isFr ? <>Découvrez le drapeau <FlagName>{name}</FlagName></> : <>Discover <FlagName>{name}</FlagName>{"'s flag"}</>}
              </h2>
              <p style={{ margin: 0, maxWidth: '560px', fontSize: '16px', lineHeight: 1.6, color: '#566173' }}>
                {isFr
                  ? 'Un nouveau drapeau chaque jour — découvrez son histoire, son symbolisme et ses récits.'
                  : 'A new flag every day — explore its history, symbolism and the stories behind it.'}
              </p>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '6px' }}>
                <Link prefetch={false} href={detailLink}
                  onMouseEnter={() => setBtnHover(true)} onMouseLeave={() => setBtnHover(false)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', height: '46px', padding: '0 20px', borderRadius: '10px', backgroundColor: btnHover ? '#1F2B40' : '#0E1726', color: '#FFFFFF', fontSize: '15px', fontWeight: 600, textDecoration: 'none', transition: 'background-color 0.12s ease' }}>
                  {isFr ? 'Explorer ce drapeau' : 'Explore this flag'}
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                </Link>
                <Link prefetch={false} href={`/${locale}/countries`}
                  style={{ display: 'inline-flex', alignItems: 'center', height: '46px', padding: '0 18px', borderRadius: '10px', border: '1px solid #C9D0DA', color: '#0E1726', fontSize: '15px', fontWeight: 600, textDecoration: 'none' }}>
                  {isFr ? 'Voir tous les drapeaux' : 'See all flags'}
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
