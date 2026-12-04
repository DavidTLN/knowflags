'use client'

// Points d'entrée « Identifier un drapeau par photo » sur l'accueil :
//   <PhotoIdButton />  bouton « Par photo » dans la grande recherche
//   <PhotoIdBlock />   bloc « Tu as vu un drapeau ? »
// Les deux ouvrent la fenêtre montée dans l'en-tête (événement kf:photo-id).

import { openPhotoId, CameraIcon } from '@/components/photo/FlagPhotoIdentify'

export function PhotoIdButton({ locale }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  return (
    <button type="button" onClick={() => openPhotoId('home_search')} aria-label={t('Identify a flag from a photo', 'Identifier un drapeau par photo')} className="kf-photo-hero"
      style={{ height: '44px', padding: '0 14px', borderRadius: '10px', border: 'none', background: '#EBF0FF', color: '#2448D8', fontSize: '14px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', flexShrink: 0, fontFamily: 'inherit' }}>
      <CameraIcon size={18} />
      <span className="kf-photo-hero-label">{t('By photo', 'Par photo')}</span>
    </button>
  )
}

export function PhotoIdBlock({ locale }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  return (
    <section style={{ backgroundColor: '#F6F7F9', padding: '0 24px 40px' }}>
      <div className="kf-photo-block" style={{ maxWidth: '1200px', margin: '0 auto', backgroundColor: '#FFFFFF', border: '1px solid #E3E7ED', borderRadius: '16px', padding: '20px 24px', display: 'flex', alignItems: 'center', gap: '24px' }}>
        <svg width="120" height="96" viewBox="0 0 120 96" aria-hidden="true" style={{ flexShrink: 0 }}>
          <rect x="0" y="0" width="120" height="96" rx="12" fill="#EEF1F5" />
          <rect x="18" y="16" width="84" height="64" rx="10" fill="#FFFFFF" stroke="#0E1726" strokeWidth="2.5" />
          <g transform="translate(34 31)">
            <rect width="52" height="34" fill="#FFFFFF" stroke="#0E1726" strokeWidth="1" />
            <rect width="17.3" height="34" fill="#2448D8" /><rect x="34.7" width="17.3" height="34" fill="#D62828" />
          </g>
          <path d="M18 30V20a4 4 0 014-4h10M102 30V20a4 4 0 00-4-4H88M18 66v10a4 4 0 004 4h10M102 66v10a4 4 0 01-4 4H88" stroke="#2448D8" strokeWidth="3" fill="none" strokeLinecap="round" />
        </svg>
        <div style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'inline-block', padding: '3px 8px', borderRadius: '9999px', backgroundColor: '#FFF6D6', color: '#7A5A00', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', marginBottom: '6px' }}>{t('New', 'Nouveau')}</span>
          <h2 style={{ margin: '0 0 4px', fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: '24px', fontWeight: 700, letterSpacing: '-0.01em', color: '#0E1726' }}>{t('Seen a flag you don’t recognise?', 'Tu as vu un drapeau que tu ne reconnais pas ?')}</h2>
          <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.55, color: '#566173', maxWidth: '560px' }}>
            {t('Take a photo: we compare it with our thousands of flags, right on your device.', 'Prends-le en photo : on le compare à nos milliers de drapeaux, directement sur ton appareil.')}
          </p>
        </div>
        <button type="button" onClick={() => openPhotoId('home_block')}
          style={{ minHeight: '48px', padding: '0 20px', borderRadius: '12px', border: 'none', backgroundColor: '#0E1726', color: '#FFFFFF', fontSize: '15px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '10px', cursor: 'pointer', flexShrink: 0, fontFamily: 'inherit' }}>
          <CameraIcon size={19} />{t('Identify a flag', 'Identifier un drapeau')}
        </button>
      </div>
      <style>{`
        @media (max-width: 767px) {
          .kf-photo-block { flex-direction: column; align-items: flex-start !important; padding: 18px !important; gap: 14px !important; }
          .kf-photo-block > button { width: 100%; justify-content: center; }
        }
      `}</style>
    </section>
  )
}
