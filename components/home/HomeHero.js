// components/home/HomeHero.js
//
// Home hero: headline, search (sends to the country list with ?q=) and popular
// shortcuts on the left, the Flag of the day card on the right so the daily game
// is visible without scrolling. Server component; the daily card is a client
// component that reads local progress.

import Link from 'next/link'
import DailyChallengesCard from '@/components/home/DailyChallengesCard'
import { PhotoIdButton } from '@/components/photo/PhotoIdEntry'

const POPULAR = [
  { code: 'br', en: 'Brazil', fr: 'Brésil' },
  { code: 'jp', en: 'Japan', fr: 'Japon' },
  { code: 'ch', en: 'Switzerland', fr: 'Suisse' },
  { code: 'np', en: 'Nepal', fr: 'Népal' },
]

export default function HomeHero({ locale = 'en' }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  return (
    <section className="kf-home-hero">
      <div className="kf-home-hero-in">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>
          <h1 className="kf-home-h1">{t('Every flag in the world, explained.', 'Tous les drapeaux du monde, expliqués.')}</h1>
          <p className="kf-home-lede" style={{ margin: 0, maxWidth: '520px', fontSize: '18px', lineHeight: 1.6, color: '#566173' }}>
            {t('Country, regional and city flags with their history, construction sheets and the meaning of every colour.',
               'Drapeaux de pays, de régions et de villes, avec leur histoire, leurs planches de construction et le sens de chaque couleur.')}
          </p>
          <form action={`/${locale}/countries`} method="get" role="search" className="kf-home-search">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#566173" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" style={{ flexShrink: 0 }}>
              <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
            </svg>
            <input name="q" type="search" aria-label={t('Search a flag', 'Rechercher un drapeau')}
              placeholder={t('Search a country or a flag', 'Rechercher un pays ou un drapeau')} />
            <PhotoIdButton locale={locale} />
            <button type="submit">{t('Search', 'Rechercher')}</button>
          </form>
          <p style={{ margin: 0, fontSize: '14px', color: '#566173', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            <span>{t('Popular:', 'Populaires :')}</span>
            {POPULAR.map((p, i) => (
              <span key={p.code}>
                <Link prefetch={false} href={`/${locale}/countries/${p.code}`} style={{ color: '#2448D8', fontWeight: 600, textDecoration: 'none' }}>{t(p.en, p.fr)}</Link>
                {i < POPULAR.length - 1 ? <span aria-hidden="true"> | </span> : null}
              </span>
            ))}
          </p>
        </div>
        <DailyChallengesCard locale={locale} />
      </div>
      <style>{`
        .kf-home-hero { background: #F6F7F9; padding: 48px 24px 56px; }
        .kf-home-hero-in { max-width: 1200px; margin: 0 auto; display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 56px; align-items: center; }
        .kf-home-h1 { margin: 0; font-size: clamp(36px, 5.2vw, 60px); font-weight: 800; letter-spacing: -0.035em; line-height: 1.02; color: #0E1726; }
        .kf-home-search { display: flex; align-items: center; gap: 10px; height: 60px; padding: 0 8px 0 18px; border-radius: 14px; background: #FFFFFF; border: 1px solid #C9D0DA; box-shadow: 0 2px 8px rgba(14,23,38,0.06); max-width: 560px; }
        .kf-home-search:focus-within { border-color: #2448D8; box-shadow: 0 0 0 3px rgba(36,72,216,0.15); }
        .kf-home-search input { flex: 1; min-width: 0; height: 100%; border: none; outline: none; background: transparent; font-size: 16px; color: #0E1726; }
        .kf-home-search button { height: 44px; padding: 0 18px; border: none; border-radius: 10px; background: #2448D8; color: #FFFFFF; font-size: 15px; font-weight: 600; cursor: pointer; }
        .kf-home-search button:hover { background: #1A36A8; }
        @media (max-width: 899px) {
          .kf-home-hero { padding: 28px 16px 36px; }
          .kf-home-hero-in { grid-template-columns: 1fr; gap: 24px; }
          .kf-home-search { height: 54px; }
          .kf-home-search button[type="submit"] { display: none; }
          .kf-home-lede { display: none; }
        }
      `}</style>
    </section>
  )
}
