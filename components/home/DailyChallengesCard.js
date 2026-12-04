'use client'

// Carte « Défis du jour » de l'accueil : les 3 défis (FlagCross, Drapeau, Camembert)
// avec leur statut, lu dans le stockage local après chargement.

import { useEffect, useState } from 'react'
import Link from 'next/link'
import GameIcon from '@/components/games/GameIcon'
import { CamembertPie } from '@/components/games/GameArt'
import { zurichDayKey, secondsToNextDay } from '@/lib/dailyFlag'
import { challengesStatus, challengesStreak, doneCount } from '@/lib/dailyChallenges'

function MiniCross() {
  const on = ['0,0', '0,2', '2,2']
  const cells = ['0,0', '0,1', '0,2', '1,0', '1,2', '2,0', '2,1', '2,2']
  return (
    <span aria-hidden="true" style={{ width: '44px', height: '44px', borderRadius: '10px', backgroundColor: 'rgba(255,255,255,0.08)', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gridTemplateRows: 'repeat(3, minmax(0, 1fr))', gap: '2px', padding: '7px', boxSizing: 'border-box' }}>
      {cells.map(k => { const [r, c] = k.split(',').map(Number); return <span key={k} style={{ gridRow: r + 1, gridColumn: c + 1, borderRadius: '2px', backgroundColor: on.includes(k) ? '#F4B400' : 'rgba(255,255,255,0.35)' }} /> })}
    </span>
  )
}
const tile = (child) => <span aria-hidden="true" style={{ width: '44px', height: '44px', borderRadius: '10px', backgroundColor: 'rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{child}</span>

export default function DailyChallengesCard({ locale = 'en' }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const [status, setStatus] = useState(null)
  const [streak, setStreak] = useState(0)
  const [hours, setHours] = useState(null)

  useEffect(() => {
    const id = setTimeout(() => {
      const k = zurichDayKey()
      setStatus(challengesStatus(k)); setStreak(challengesStreak(k)); setHours(Math.floor(secondsToNextDay() / 3600))
    }, 0)
    return () => clearTimeout(id)
  }, [])

  const rows = [
    { key: 'flagcross', href: 'games/flagcross/daily', icon: <MiniCross />, name: t('FlagCross of the day', 'FlagCross du jour'), desc: t('A crossword made of flags', 'Des mots croisés de drapeaux') },
    { key: 'flag', href: 'games/daily', icon: tile(<GameIcon name="question" size={22} color="#F4B400" />), name: t('Flag of the day', 'Drapeau du jour'), desc: t('One mystery flag, 5 guesses', 'Un drapeau mystère, 5 essais') },
    { key: 'camembert', href: 'games/camembert/daily', icon: tile(<CamembertPie size={30} />), name: t('Camembert of the day', 'Camembert du jour'), desc: t('Find the flag from its colours', 'Trouve le drapeau d’après ses couleurs') },
  ]
  const done = status ? doneCount(status) : 0
  const pill = (s, key) => {
    if (!s) return null
    if (s.done) {
      const ok = key === 'flagcross' || s.won
      return <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '4px 9px', borderRadius: '9999px', backgroundColor: ok ? 'rgba(18,128,74,0.25)' : 'rgba(214,40,40,0.25)', color: ok ? '#86EFAC' : '#FCA5A5', fontSize: '12px', fontWeight: 700 }}>
        <GameIcon name={ok ? 'check' : 'wrong'} size={12} color={ok ? '#86EFAC' : '#FCA5A5'} />{ok ? t('Done', 'Fait') : t('Missed', 'Raté')}
      </span>
    }
    return <span style={{ padding: '4px 9px', borderRadius: '9999px', backgroundColor: s.started ? 'rgba(244,180,0,0.18)' : 'rgba(255,255,255,0.1)', color: s.started ? '#F4B400' : '#FFFFFF', fontSize: '12px', fontWeight: 700 }}>
      {s.started ? t('Continue', 'Continuer') : t('Play', 'Jouer')}
    </span>
  }

  return (
    <div className="kf-daily-hero" style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '22px', borderRadius: '20px', backgroundColor: '#0E1726', color: '#FFFFFF', boxShadow: '0 24px 64px rgba(14,23,38,0.22)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
        <span style={{ padding: '4px 10px', borderRadius: '6px', backgroundColor: '#F4B400', color: '#0E1726', fontSize: '12px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{t('Daily challenges', 'Défis du jour')}</span>
        <span style={{ fontSize: '13px', color: 'rgba(255,255,255,0.7)' }}>
          {status ? `${done}/3` : ''}{streak > 0 ? t(` | ${streak}-day streak`, ` | série de ${streak} j`) : ''}
        </span>
      </div>
      <div style={{ fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: '24px', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.15 }}>
        {done === 3 ? t('All done, see you tomorrow', 'Tout est fait, à demain') : t('Three challenges, the same for everyone', 'Trois défis, les mêmes pour tout le monde')}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {rows.map(r => (
          <Link key={r.key} prefetch={false} href={`/${locale}/${r.href}`}
            style={{ display: 'flex', alignItems: 'center', gap: '12px', minHeight: '60px', padding: '8px 10px', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', textDecoration: 'none', color: '#FFFFFF' }}>
            {r.icon}
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: '15px', fontWeight: 700 }}>{r.name}</span>
              <span style={{ display: 'block', fontSize: '12px', color: 'rgba(255,255,255,0.65)' }}>{r.desc}</span>
            </span>
            {pill(status?.[r.key], r.key) || <span style={{ fontSize: '12px', fontWeight: 700 }}>{t('Play', 'Jouer')}</span>}
          </Link>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px' }}>
        <span style={{ color: 'rgba(255,255,255,0.6)' }}>{hours != null ? t(`New challenges in ${hours} h`, `Nouveaux défis dans ${hours} h`) : ''}</span>
        <Link prefetch={false} href={`/${locale}/games/today`} style={{ color: '#9EB7FF', fontWeight: 700, textDecoration: 'none', minHeight: '44px', display: 'inline-flex', alignItems: 'center' }}>{t('All challenges', 'Tous les défis')}</Link>
      </div>
    </div>
  )
}
