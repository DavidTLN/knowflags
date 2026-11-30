// components/detail/GamesCTA.js
//
// "Test your knowledge" block at the end of flag detail pages. Points to the
// games page (every game), not to a single game.

import Link from 'next/link'
import { CamembertPie } from '@/components/games/GameArt'

export default function GamesCTA({ locale = 'en', isMobile = false }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  return (
    <Link prefetch={false} href={`/${locale}/games`} className="kf-games-cta"
      style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '14px' : '24px', padding: isMobile ? '18px' : '24px 28px', borderRadius: '16px', backgroundColor: '#0E1726', color: '#FFFFFF', textDecoration: 'none', transition: 'transform 0.2s ease' }}>
      {!isMobile && <CamembertPie size={72} />}
      <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
        <span style={{ fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: isMobile ? '19px' : '22px', fontWeight: 800, letterSpacing: '-0.015em' }}>
          {t('Test your knowledge', 'Testez vos connaissances')}
        </span>
        <span style={{ fontSize: '14px', lineHeight: 1.5, color: 'rgba(255,255,255,0.72)' }}>
          {t('Quizzes, tile reveals, drawing from memory, rankings: learn the world’s flags by playing.',
             'Quiz, révélation tuile par tuile, dessin de mémoire, classements : apprenez les drapeaux du monde en jouant.')}
        </span>
      </span>
      <span style={{ flexShrink: 0, height: '44px', padding: isMobile ? '0 14px' : '0 20px', display: 'inline-flex', alignItems: 'center', borderRadius: '10px', backgroundColor: '#F4B400', color: '#0E1726', fontSize: '15px', fontWeight: 700 }}>
        {isMobile ? t('Play', 'Jouer') : t('See all games', 'Voir tous les jeux')}
      </span>
      <style>{`.kf-games-cta:hover{transform:translateY(-2px)}`}</style>
    </Link>
  )
}
