// components/GamesPage.js
//
// SERVER Component — no 'use client'.
// The game list is static data, so nothing needs to run in the browser:
// responsiveness and hover are handled in CSS instead of useState/useEffect.
// Result: complete HTML, no layout flash on mobile, zero JS for this page.

import Link from 'next/link'
import Footer from '@/components/Footer'
import GameArt, { CamembertPie } from '@/components/games/GameArt'

const GAMES = [
  { key: 'daily',        icon: '',   en: 'Flag of the Day', fr: 'Drapeau du jour', descEn: 'One mystery flag a day, the same for everyone', descFr: 'Un drapeau mystère par jour, le même pour tous', color: '#F4B400', difficulty: 'easy'   },
  { key: 'flag-reveal',  icon: '🏳️', en: 'Reveal the flag',  fr: 'Révèle le drapeau',  descEn: 'Uncover the flag tile by tile',        descFr: 'Révèle le drapeau tuile par tuile',          color: '#2448D8', difficulty: 'easy'   },
  { key: 'flag-quiz',    icon: '❓',  en: 'Flag Quiz',    fr: 'Flag Quiz',    descEn: 'Multiple choice flag challenge',       descFr: 'Quel est ce drapeau ?',                     color: '#12804A', difficulty: 'easy'   },
  { key: 'capital-city', icon: '🏙️', en: 'Capital2Flag', fr: 'Capital2Flag', descEn: 'Match the capital to its country',     descFr: 'Trouve la capitale du pays',                 color: '#EA580C', difficulty: 'medium' },
  { key: 'flag-drawing', icon: '✏️',  en: 'Flag Draw',    fr: 'Flag Draw',    descEn: 'Can you draw it from memory?',         descFr: 'Sauras-tu le dessiner de mémoire ?',         color: '#7C3AED', difficulty: 'hard'   },
  { key: 'flagcross', icon: '',   en: 'Flag Cross', fr: 'Flag Cross', descEn: 'A crossword made of flags', descFr: 'Des mots croisés de drapeaux', color: '#2448D8', difficulty: 'medium' },
  { key: 'camembert', icon: '',   en: 'The Camembert Game', fr: 'Le jeu du camembert', descEn: 'Guess the flag from its colour chart', descFr: 'Devine le drapeau d’après ses couleurs', color: '#D62828', difficulty: 'medium' },
  { key: 'flag-ranker',  icon: '🏆',  en: 'Flag Rank',    fr: 'Flag Rank',    descEn: 'Rank countries by area, GDP and more', descFr: 'Classe les pays par superficie, PIB…',       color: '#F4B400', difficulty: 'medium' },
  { key: 'flag-clue',    icon: '🔍',  en: 'Flag Clue',    fr: 'Flag Clue',    descEn: 'Guess the country from fun facts',     descFr: 'Devine le pays grâce à des anecdotes',       color: '#DB2777', difficulty: 'medium' },
  { key: 'flag-locator', icon: '📍',  en: 'Flag Locator', fr: 'Flag Locator', descEn: 'Find the country on the map',          descFr: 'Trouve le pays sur la carte',                color: '#2448D8', difficulty: 'medium' },
  { key: 'past-flag',    icon: '🏛️', en: 'Past Flag',    fr: 'Past Flag',    descEn: 'Guess the country from a historical flag', descFr: 'Trouve le pays via un drapeau historique', color: '#0EA5E9', difficulty: 'medium' },
  { key: 'subflag-quiz', icon: '🗺️', en: 'SubFlag Quiz', fr: 'SubFlag Quiz', descEn: 'Regional flag, find the country',      descFr: 'Drapeau régional, trouve le pays',           color: '#14B8A6', difficulty: 'hard'   },
  { key: 'gartic-phone', icon: '🎨',  en: 'Flag Phone',   fr: 'Flag Phone',   descEn: 'Describe, draw and guess flags',       descFr: 'Décris, dessine et devine les drapeaux',     color: '#F43F5E', difficulty: 'easy',   ready: false },
  { key: 'qui-est-ce',   icon: '🕵️', en: 'Guess Who',    fr: 'Qui est-ce ?', descEn: 'Yes/no questions to find the country', descFr: 'Questions oui/non pour trouver le pays',     color: '#8B5CF6', difficulty: 'medium', ready: false },
  { key: 'imposteur',    icon: '🔎',  en: 'Impostor',     fr: 'Imposteur',    descEn: "Find the flag that doesn't belong",    descFr: "Trouve l'imposteur parmi les drapeaux",       color: '#F59E0B', difficulty: 'medium', ready: false },
]

const HIDDEN_GAMES = ['subflag-quiz', 'capital-city', 'flag-clue']
const COMING_SOON = []

// ── All responsive + hover behaviour, no JavaScript ──────────────────────────
const CSS = `
.kf-games-wrap { min-height: 100dvh; background-color: #F6F7F9; }
.kf-games-in { max-width: 1200px; margin: 0 auto; padding: 40px 24px 72px; display: flex; flex-direction: column; gap: 24px; }
.kf-games-h1 { margin: 0; font-size: 48px; font-weight: 800; color: #0E1726; letter-spacing: -0.035em; line-height: 1.02; }
.kf-games-lead { margin: 8px 0 0; font-size: 17px; color: #566173; max-width: 600px; line-height: 1.6; }
.kf-games-top { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 16px; }
.kf-games-side { display: flex; flex-direction: column; gap: 16px; }
.kf-feature { display: flex; align-items: center; gap: 28px; padding: 32px; border-radius: 20px; background: #0E1726; color: #FFFFFF; text-decoration: none; transition: transform 0.2s ease; }
.kf-feature:hover { transform: translateY(-3px); }
.kf-feature-title { font-family: var(--font-display), Inter, sans-serif; font-size: 34px; font-weight: 800; letter-spacing: -0.025em; line-height: 1.08; }
.kf-side-card { display: flex; flex-direction: column; gap: 8px; padding: 20px; border-radius: 20px; text-decoration: none; transition: transform 0.2s ease; }
.kf-side-card:hover { transform: translateY(-2px); }
.kf-games-h2 { font-size: 22px; font-weight: 700; color: #0E1726; margin: 8px 0 0; letter-spacing: -0.015em; }
.kf-games-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
.kf-card { display: flex; flex-direction: column; gap: 12px; padding: 10px 10px 16px; background: #FFFFFF; border: 1px solid #E3E7ED; border-radius: 16px; text-decoration: none; transition: transform 0.2s ease, box-shadow 0.2s ease; }
a.kf-card:hover { transform: translateY(-3px); box-shadow: 0 8px 28px rgba(14,23,38,0.12); }
.kf-card.is-coming { opacity: 0.6; }
.kf-card-title { margin: 0; font-size: 17px; font-weight: 700; color: #0E1726; }
.kf-card-desc { margin: 2px 0 0; font-size: 13px; color: #566173; line-height: 1.45; }
@media (max-width: 1023px) {
  .kf-games-top { grid-template-columns: 1fr; }
  .kf-games-side { flex-direction: row; }
  .kf-games-side > * { flex: 1; }
  .kf-games-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 767px) {
  .kf-games-in { padding: 24px 16px 48px; gap: 16px; }
  .kf-games-h1 { font-size: 36px; }
  .kf-games-lead { font-size: 15px; }
  .kf-feature { padding: 18px; gap: 14px; }
  .kf-feature > svg { width: 90px; height: 90px; }
  .kf-feature-title { font-size: 22px; }
  .kf-games-side { flex-direction: column; gap: 10px; }
  .kf-side-card { padding: 16px; }
  .kf-games-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
}
@media (prefers-reduced-motion: reduce) { .kf-feature, .kf-side-card, .kf-card { transition: none; } }
`

function GameCard({ game, locale, coming }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const inner = (
    <>
      <GameArt game={game.key} height={110} locale={locale} />
      <span style={{ padding: '0 6px', display: 'flex', flexDirection: 'column' }}>
        <h3 className="kf-card-title">{t(game.en, game.fr)}</h3>
        <span className="kf-card-desc">{t(game.descEn, game.descFr)}</span>
        {coming && <span style={{ marginTop: '8px', alignSelf: 'flex-start', padding: '2px 8px', borderRadius: '9999px', backgroundColor: '#EEF1F5', color: '#566173', fontSize: '11px', fontWeight: 700 }}>{t('Coming soon', 'Bientôt')}</span>}
      </span>
    </>
  )
  if (coming) return <div className="kf-card is-coming">{inner}</div>
  return <Link prefetch={false} href={`/${locale}/games/${game.key}`} className="kf-card">{inner}</Link>
}

export default function GamesPage({ locale = 'en' }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const available = GAMES.filter(g => g.ready !== false && !HIDDEN_GAMES.includes(g.key))

  const cam = GAMES.find(g => g.key === 'camembert')
  const grid = available.filter(g => g.key !== 'camembert' && g.key !== 'daily')

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      <div className="kf-games-wrap">
        <div className="kf-games-in">
          <div>
            <h1 className="kf-games-h1">{t('Games', 'Jeux')}</h1>
            <p className="kf-games-lead">
              {t('Learn the world’s flags by playing. Earn points and climb the leaderboard.',
                 'Apprenez les drapeaux du monde en jouant. Gagnez des points et grimpez au classement.')}
            </p>
          </div>

          <div className="kf-games-top">
            <Link prefetch={false} href={`/${locale}/games/camembert`} className="kf-feature">
              <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px', minWidth: 0 }}>
                <span style={{ alignSelf: 'flex-start', padding: '3px 8px', borderRadius: '6px', backgroundColor: '#F4B400', color: '#0E1726', fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{t('New', 'Nouveau')}</span>
                <span className="kf-feature-title">{t(cam.en, cam.fr)}</span>
                <span style={{ fontSize: '15px', lineHeight: 1.55, color: '#A9B4C6', maxWidth: '420px' }}>{t('Find the flag from its colour chart, in three guesses. Endless mode, three lives.', 'Trouvez le drapeau d’après son camembert de couleurs, en trois essais. Mode infini, trois vies.')}</span>
                <span style={{ marginTop: '6px', alignSelf: 'flex-start', height: '46px', padding: '0 22px', display: 'inline-flex', alignItems: 'center', borderRadius: '10px', backgroundColor: '#FFFFFF', color: '#0E1726', fontSize: '15px', fontWeight: 600 }}>{t('Play', 'Jouer')}</span>
              </span>
              <CamembertPie size={170} />
            </Link>
            <div className="kf-games-side">
              <Link prefetch={false} href={`/${locale}/games/today`} className="kf-side-card" style={{ backgroundColor: '#0E1726', color: '#FFFFFF' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#F4B400' }}>{t('Daily challenges', 'Défis du jour')}</span>
                <span style={{ fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: '20px', fontWeight: 800, lineHeight: 1.2 }}>{t('Three challenges, every day', 'Trois défis, chaque jour')}</span>
                <span style={{ fontSize: '13px', color: 'rgba(255,255,255,0.7)' }}>{t('Flag Crossword, Flag and Camembert of the day', 'Drapeaux croisés, Drapeau et Camembert du jour')}</span>
                <span style={{ marginTop: '6px', alignSelf: 'flex-start', height: '40px', padding: '0 16px', display: 'inline-flex', alignItems: 'center', borderRadius: '10px', backgroundColor: '#F4B400', color: '#0E1726', fontSize: '14px', fontWeight: 800 }}>{t('Play', 'Jouer')}</span>
              </Link>
              <Link prefetch={false} href={`/${locale}/leaderboard`} className="kf-side-card" style={{ flex: 1, backgroundColor: '#FFF4D6', color: '#0E1726' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#7A4B00' }}>{t('Leaderboard', 'Classement')}</span>
                <span style={{ fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: '20px', fontWeight: 800, lineHeight: 1.2 }}>{t('Who knows the most flags this week?', 'Qui connaît le plus de drapeaux cette semaine ?')}</span>
                <span style={{ marginTop: 'auto', alignSelf: 'flex-start', height: '40px', padding: '0 16px', display: 'inline-flex', alignItems: 'center', borderRadius: '10px', backgroundColor: '#0E1726', color: '#FFFFFF', fontSize: '14px', fontWeight: 600 }}>{t('See the leaderboard', 'Voir le classement')}</span>
              </Link>
            </div>
          </div>

          <h2 className="kf-games-h2">{t('All games', 'Tous les jeux')}</h2>
          <div className="kf-games-grid">
            {grid.map(game => <GameCard key={game.key} game={game} locale={locale} coming={false} />)}
            {COMING_SOON.map(game => <GameCard key={game.key} game={game} locale={locale} coming={true} />)}
          </div>
        </div>
      </div>
      <Footer />
    </>
  )
}