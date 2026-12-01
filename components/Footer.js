'use client'

import { useState, useRef, useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useLocale } from 'next-intl'
import { switchLocale } from '@/lib/locale'
import { track } from '@/lib/track'

// Drapeaux SVG (repris du header pour un style identique).
function FlagFR() { return (<svg width="18" height="12" viewBox="0 0 3 2" style={{ borderRadius: '2px', flexShrink: 0 }}><rect width="1" height="2" fill="#002395"/><rect x="1" width="1" height="2" fill="#fff"/><rect x="2" width="1" height="2" fill="#ED2939"/></svg>) }
function FlagGB() { return (<svg width="18" height="12" viewBox="0 0 60 40" style={{ borderRadius: '2px', flexShrink: 0 }}><rect width="60" height="40" fill="#012169"/><line x1="0" y1="0" x2="60" y2="40" stroke="#fff" strokeWidth="8"/><line x1="60" y1="0" x2="0" y2="40" stroke="#fff" strokeWidth="8"/><line x1="0" y1="0" x2="60" y2="40" stroke="#C8102E" strokeWidth="4"/><line x1="60" y1="0" x2="0" y2="40" stroke="#C8102E" strokeWidth="4"/><rect x="0" y="15" width="60" height="10" fill="#fff"/><rect x="25" y="0" width="10" height="40" fill="#fff"/><rect x="0" y="17" width="60" height="6" fill="#C8102E"/><rect x="27" y="0" width="6" height="40" fill="#C8102E"/></svg>) }

// Sélecteur de langue du footer : même style que le header (drapeau + fond
// translucide + chevron), mais avec le nom complet de la langue.
// La dropdown s'ouvre vers le haut puisqu'on est en bas de page.
function FooterLang({ locale, pathname, router, t }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    function onDoc(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])
  const LANGS = [{ code: 'fr', label: 'Français' }, { code: 'en', label: 'English' }]
  const current = LANGS.find(l => l.code === locale) || LANGS[1]
  function choose(code) { setOpen(false); switchLocale({ pathname, router, from: locale, to: code, surface: 'footer' }) }
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
      <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)' }}>{t('Language:', 'Langue :')}</span>
      <div ref={ref} style={{ position: 'relative' }}>
        <button onClick={() => setOpen(o => !o)} aria-haspopup="listbox" aria-expanded={open}
          style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 10px', borderRadius: '8px', cursor: 'pointer', background: open ? 'rgba(255,255,255,0.20)' : 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.22)', transition: 'background 0.15s' }}
          onMouseEnter={e => { if (!open) e.currentTarget.style.background = 'rgba(255,255,255,0.20)' }}
          onMouseLeave={e => { if (!open) e.currentTarget.style.background = 'rgba(255,255,255,0.10)' }}>
          {locale === 'fr' ? <FlagFR /> : <FlagGB />}
          <span style={{ fontSize: '12px', fontWeight: '700', color: '#FFFFFF' }}>{current.label}</span>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', opacity: 0.85 }}><path d="M6 9l6 6 6-6"/></svg>
        </button>
        {open && (
          <div role="listbox" style={{ position: 'absolute', bottom: 'calc(100% + 8px)', left: 0, backgroundColor: '#FFFFFF', borderRadius: '10px', boxShadow: '0 12px 36px rgba(0,0,0,0.25)', overflow: 'hidden', width: '168px', zIndex: 200, border: '1px solid #E3E7ED' }}>
            {LANGS.map(l => {
              const isCur = l.code === locale
              return (
                <button key={l.code} role="option" aria-selected={isCur} onClick={() => choose(l.code)}
                  style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', padding: '10px 12px', background: isCur ? '#F6F7F9' : 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left' }}
                  onMouseEnter={e => { if (!isCur) e.currentTarget.style.background = '#F6F6F4' }}
                  onMouseLeave={e => { if (!isCur) e.currentTarget.style.background = 'transparent' }}>
                  {l.code === 'fr' ? <FlagFR /> : <FlagGB />}
                  <span style={{ fontSize: '13px', fontWeight: isCur ? '700' : '600', color: '#0E1726' }}>{l.label}</span>
                  {isCur && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#12804A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: 'auto' }}><path d="M20 6L9 17l-5-5"/></svg>}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default function Footer() {
  const locale = useLocale()
  const pathname = usePathname()
  const router = useRouter()
  const t = (en, fr) => locale === 'fr' ? fr : en

  return (
    <footer style={{
      backgroundColor: '#0E1726',
      borderTop: '1px solid rgba(255,255,255,0.1)',
      color: '#FFFFFF',
      fontFamily: 'var(--font-body)',
      marginTop: 'auto',
    }}>
      <div style={{
        maxWidth: 'var(--max-width)',
        margin: '0 auto',
        padding: '16px var(--page-padding-x)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '10px',
      }}>
        <p style={{ margin: 0, fontSize: '12px', color: 'rgba(255,255,255,0.5)', fontWeight: '400' }}>
          © {new Date().getFullYear()} Knowflags. {t('All rights reserved.', 'Tous droits réservés.')}
        </p>

        {/* Right group: language + Ko-fi */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>

          {/* Sélecteur de langue */}
          <FooterLang locale={locale} pathname={pathname} router={router} t={t} />

          {/* Ko-fi — DS gold button */}
          <a
            href="https://ko-fi.com/E6A523D18R"
            onClick={() => track('support_click', { surface: 'footer', destination: 'kofi' })}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Ko-fi"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '7px',
              padding: '7px 14px', borderRadius: '9999px',
              backgroundColor: '#F4B400', color: '#0E1726',
              fontSize: '13px', fontWeight: '700', textDecoration: 'none',
              whiteSpace: 'nowrap',
              transition: 'transform 0.15s, box-shadow 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 16px rgba(14,23,38,0.18)' }}
            onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = 'none' }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8h1a4 4 0 0 1 0 8h-1" />
              <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z" />
              <line x1="6" y1="1" x2="6" y2="4" />
              <line x1="10" y1="1" x2="10" y2="4" />
              <line x1="14" y1="1" x2="14" y2="4" />
            </svg>
            {t('Pay me a coffee', 'Offrez-moi un café')}
          </a>
        </div>
      </div>
    </footer>
  )
}