// components/GamesModule.js
//
// SERVER Component — pas de 'use client'.
// La liste des jeux est statique : rien n'a besoin de tourner dans le
// navigateur, le survol et le responsive sont gerts en CSS. Meme parti pris
// que GamesPage.js, donc zero JS pour ce module et aucun saut de mise en page.
//
// HIDDEN_GAMES doit rester aligne avec Header.js, GamesPage.js,
// LeaderboardPage.js et ProfilePage.js.

import Link from 'next/link'
import GameArt, { CamembertPie } from '@/components/games/GameArt'

const DS = {
  navy: '#0E1726', navyDark: '#0E1726', bg: '#F6F7F9', bgAlt: '#FAFBFC',
  surface: '#FFFFFF', border: '#E3E7ED', borderSoft: 'rgba(14,23,38,0.12)',
  muted: '#566173', light: '#8A94A6', gold: '#F4B400', green: '#12804A',
}

const GAMES = [
  { key: 'daily',        en: 'Flag of the Day', fr: 'Drapeau du jour', descEn: 'One mystery flag a day, the same for everyone', descFr: 'Un drapeau mystère par jour, le même pour tous', color: '#F4B400', difficulty: 'easy' },
  { key: 'flag-reveal',  en: 'Reveal the flag',  fr: 'Révèle le drapeau',  descEn: 'Uncover the flag tile by tile',        descFr: 'Révèle le drapeau tuile par tuile',    color: '#2448D8', difficulty: 'easy'   },
  { key: 'flag-quiz',    en: 'Flag Quiz',    fr: 'Flag Quiz',    descEn: 'Multiple choice flag challenge',       descFr: 'Quel est ce drapeau ?',                color: '#12804A', difficulty: 'easy'   },
  { key: 'capital-city', en: 'Capital2Flag', fr: 'Capital2Flag', descEn: 'Match the capital to its country',     descFr: 'Trouve la capitale du pays',           color: '#EA580C', difficulty: 'medium' },
  { key: 'flag-drawing', en: 'Flag Draw',    fr: 'Flag Draw',    descEn: 'Can you draw it from memory?',         descFr: 'Sauras-tu le dessiner de mémoire ?',   color: '#7C3AED', difficulty: 'hard'   },
  { key: 'flagcross', en: 'Flag Cross', fr: 'Flag Cross', descEn: 'A crossword made of flags', descFr: 'Des mots croisés de drapeaux', color: '#2448D8', difficulty: 'medium' },
  { key: 'camembert', en: 'The Camembert Game', fr: 'Le jeu du camembert', descEn: 'Guess the flag from its colour chart', descFr: 'Devine le drapeau d’après ses couleurs', color: '#D62828', difficulty: 'medium' },
  { key: 'flag-ranker',  en: 'Flag Rank',    fr: 'Flag Rank',    descEn: 'Rank countries by area, GDP and more', descFr: 'Classe les pays par superficie, PIB…', color: '#F4B400', difficulty: 'medium' },
  { key: 'flag-clue',    en: 'Clue2flag',    fr: 'Clue2flag',    descEn: 'Guess the country from fun facts',     descFr: 'Devine le pays grâce à des anecdotes', color: '#DB2777', difficulty: 'medium' },
  { key: 'flag-locator', en: 'Flag Locator', fr: 'Flag Locator', descEn: 'Find the country on the map',          descFr: 'Trouve le pays sur la carte',          color: '#2448D8', difficulty: 'medium' },
  { key: 'past-flag',    en: 'Past Flag',    fr: 'Past Flag',    descEn: 'Guess the country from a historical flag', descFr: 'Trouve le pays via un drapeau historique', color: '#0EA5E9', difficulty: 'medium' },
  { key: 'subflag-quiz', en: 'SubFlag Quiz', fr: 'SubFlag Quiz', descEn: 'Regional flag, find the country',      descFr: 'Drapeau régional, trouve le pays',     color: '#14B8A6', difficulty: 'hard'   },
]

const HIDDEN_GAMES = ['subflag-quiz', 'capital-city', 'flag-clue']
const VISIBLE_GAMES = GAMES.filter(g => !HIDDEN_GAMES.includes(g.key))

// Daily is in the home hero, Camembert gets the featured card.
const GRID_GAMES = VISIBLE_GAMES.filter(g => g.key !== 'daily' && g.key !== 'camembert')

function ArrowRight() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

export default function GamesModule({ locale }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const cam = GAMES.find(g => g.key === 'camembert')

  return (
    <section className="kf-gm">
      <div className="kf-gm-in">
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxWidth: '640px' }}>
            <h2 className="kf-gm-h2">{t('Learn by playing', 'Apprendre en jouant')}</h2>
            <p style={{ margin: 0, fontSize: '16px', color: DS.muted, lineHeight: 1.6 }}>
              {t('Reveal a flag tile by tile, draw one from memory or rank countries by the numbers. No account needed to start.',
                 'Révélez un drapeau tuile par tuile, dessinez-le de mémoire ou classez les pays par les chiffres. Aucun compte requis pour commencer.')}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            <Link prefetch={false} href={`/${locale}/leaderboard`} style={{ fontSize: '14px', fontWeight: 600, color: '#7A4B00', textDecoration: 'none' }}>
              {t('Leaderboard', 'Classement')}
            </Link>
            <Link prefetch={false} href={`/${locale}/games`} style={{ fontSize: '14px', fontWeight: 600, color: '#2448D8', textDecoration: 'none' }}>
              {t('All games →', 'Tous les jeux →')}
            </Link>
          </div>
        </div>

        <div className="kf-gm-grid">
          <Link prefetch={false} href={`/${locale}/games/camembert`} className="kf-gm-card kf-gm-feature">
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
              <span style={{ alignSelf: 'flex-start', padding: '3px 8px', borderRadius: '6px', backgroundColor: DS.gold, color: '#0E1726', fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{t('New', 'Nouveau')}</span>
              <span className="kf-gm-ftitle">{t(cam.en, cam.fr)}</span>
              <span style={{ fontSize: '15px', lineHeight: 1.55, color: '#A9B4C6' }}>{t('Find the flag from its colour chart, in three guesses.', 'Trouvez le drapeau d’après son camembert de couleurs, en trois essais.')}</span>
              <span style={{ marginTop: '6px', alignSelf: 'flex-start', height: '44px', padding: '0 20px', display: 'inline-flex', alignItems: 'center', gap: '6px', borderRadius: '10px', backgroundColor: '#FFFFFF', color: '#0E1726', fontSize: '15px', fontWeight: 600 }}>{t('Play', 'Jouer')}<ArrowRight /></span>
            </span>
            <CamembertPie size={150} />
          </Link>
          {GRID_GAMES.map(game => (
            <Link prefetch={false} key={game.key} href={`/${locale}/games/${game.key}`} className="kf-gm-card">
              <GameArt game={game.key} height={104} locale={locale} />
              <span style={{ padding: '0 4px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <span style={{ fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: '17px', fontWeight: 700, color: '#0E1726' }}>{t(game.en, game.fr)}</span>
                <span style={{ fontSize: '13px', lineHeight: 1.45, color: DS.muted }}>{t(game.descEn, game.descFr)}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>

      <style>{`
        .kf-gm { background: #F6F7F9; padding: 0 24px 64px; }
        .kf-gm-in { max-width: 1200px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; }
        .kf-gm-h2 { margin: 0; font-size: 28px; font-weight: 700; letter-spacing: -0.02em; color: #0E1726; }
        .kf-gm-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
        .kf-gm-card { display: flex; flex-direction: column; gap: 12px; padding: 10px 10px 14px; background: #FFFFFF; border: 1px solid #E3E7ED; border-radius: 16px; text-decoration: none; transition: transform 0.2s ease, box-shadow 0.2s ease; }
        .kf-gm-card:hover { transform: translateY(-3px); box-shadow: 0 8px 28px rgba(14,23,38,0.12); }
        .kf-gm-feature { grid-column: span 2; flex-direction: row; align-items: center; gap: 24px; padding: 28px; background: #0E1726; border-color: #0E1726; color: #FFFFFF; }
        .kf-gm-ftitle { font-family: var(--font-display), Inter, sans-serif; font-size: 28px; font-weight: 800; letter-spacing: -0.02em; line-height: 1.1; color: #FFFFFF; }
        @media (max-width: 1023px) { .kf-gm-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        @media (max-width: 767px) {
          .kf-gm { padding: 0 16px 40px; }
          .kf-gm-h2 { font-size: 24px; }
          .kf-gm-grid { gap: 10px; }
          .kf-gm-feature { padding: 18px; gap: 14px; }
          .kf-gm-feature > svg { width: 90px; height: 90px; }
          .kf-gm-ftitle { font-size: 22px; }
        }
        @media (prefers-reduced-motion: reduce) { .kf-gm-card { transition: none; } .kf-gm-card:hover { transform: none; } }
      `}</style>
    </section>
  )
}
