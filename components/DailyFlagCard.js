'use client'

// Carte « Drapeau du jour » de la home. Le rendu serveur affiche la carte neutre ;
// après chargement, elle indique si le joueur a déjà joué aujourd'hui (stockage local).

import { useEffect, useState } from 'react'
import Link from 'next/link'
import GameIcon from '@/components/games/GameIcon'
import { zurichDayKey, dayNumber, readLocal, secondsToNextDay } from '@/lib/dailyFlag'

export default function DailyFlagCard({ locale = 'en', variant = 'band' }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const [status, setStatus] = useState(null)   // null | { done, won, guesses, hours }
  const [number, setNumber] = useState(null)

  useEffect(() => {
    const key = zurichDayKey()
    setNumber(dayNumber(key))
    const day = readLocal().days[key]
    setStatus({
      done: !!day?.done, won: !!day?.won, guesses: day?.guesses?.length || 0, iso: day?.iso || null,
      started: !!day?.guesses?.length, hours: Math.floor(secondsToNextDay() / 3600),
    })
  }, [])

  const cta = !status ? t('Play', 'Jouer')
    : status.done ? t('See my result', 'Voir mon résultat')
    : status.started ? t('Continue', 'Continuer')
    : t('Play', 'Jouer')

  const sub = !status || !status.done
    ? t('One mystery flag, the same for everyone. 5 guesses.', 'Un drapeau mystère, le même pour tout le monde. 5 essais.')
    : status.won
      ? t(`Found in ${status.guesses}. Next flag in ${status.hours} h.`, `Trouvé en ${status.guesses} essai${status.guesses > 1 ? 's' : ''}. Prochain drapeau dans ${status.hours} h.`)
      : t(`Missed today. Next flag in ${status.hours} h.`, `Raté aujourd’hui. Prochain drapeau dans ${status.hours} h.`)

  if (variant === 'hero') {
    const head = status?.done ? t('Come back tomorrow', 'Reviens demain') : t('Can you find today’s flag?', 'Sauras-tu trouver le drapeau du jour ?')
    const used = status?.guesses || 0
    return (
      <Link prefetch={false} href={`/${locale}/games/daily`} className="kf-daily-hero"
        style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '24px', borderRadius: '20px', backgroundColor: '#0E1726', color: '#FFFFFF', textDecoration: 'none', boxShadow: '0 24px 64px rgba(14,23,38,0.22)', transition: 'transform 0.2s ease' }}>
        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          <span style={{ padding: '4px 10px', borderRadius: '6px', backgroundColor: '#F4B400', color: '#0E1726', fontSize: '12px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            {t('Flag of the day', 'Drapeau du jour')}{number ? ` | n° ${number}` : ''}
          </span>
        </span>
        <span className="kf-daily-art" style={{ borderRadius: '14px', backgroundColor: 'rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {status?.done && status.iso ? (
            <span style={{ position: 'relative', height: '80%', maxWidth: '86%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <img src={`https://flagcdn.com/w640/${status.iso}.png`} alt={t('Today’s flag', 'Le drapeau du jour')}
                style={{ height: '100%', width: 'auto', maxWidth: '100%', objectFit: 'contain', display: 'block', borderRadius: '3px', boxShadow: '0 8px 24px rgba(0,0,0,0.35)' }} />
              <span aria-label={status.won ? t('Found', 'Trouvé') : t('Missed', 'Raté')} role="img"
                style={{ position: 'absolute', top: '-16px', right: '-16px', width: '52px', height: '52px', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: status.won ? '#12804A' : '#D62828', border: '4px solid #FFFFFF', boxShadow: '0 8px 24px rgba(0,0,0,0.35)' }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={status.won ? 'M5 12.5l4.5 4.5L19 7.5' : 'M6 6l12 12M18 6L6 18'} />
                </svg>
              </span>
            </span>
          ) : (
            <svg viewBox="0 0 300 200" width="240" height="160" role="img" aria-label={t('Mystery flag', 'Drapeau mystère')} style={{ height: '80%', width: 'auto', maxWidth: '86%' }}>
            <defs>
              <pattern id="kf-daily-hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="14" height="14" fill="#1B2638" /><rect width="7" height="14" fill="#151E2E" />
              </pattern>
            </defs>
            <rect x="1" y="1" width="298" height="198" rx="6" fill="url(#kf-daily-hatch)" stroke="rgba(255,255,255,0.25)" strokeWidth="2" strokeDasharray="8 6" />
            <text x="150" y="128" textAnchor="middle" fontFamily="var(--font-display), Inter, sans-serif" fontSize="96" fontWeight="800" fill="#F4B400">?</text>
          </svg>
          )}
        </span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: '26px', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.15 }}>{head}</span>
          <span style={{ fontSize: '15px', lineHeight: 1.55, color: 'rgba(255,255,255,0.7)' }}>{sub}</span>
        </span>
        <span aria-hidden="true" style={{ display: 'flex', gap: '6px' }}>
          {[0, 1, 2, 3, 4].map(i => (
            <span key={i} style={{ flex: 1, height: '8px', borderRadius: '9999px', backgroundColor: i < used ? (status?.done && i === used - 1 ? (status.won ? '#4ADE80' : '#F87171') : '#F4B400') : 'rgba(255,255,255,0.18)' }} />
          ))}
        </span>
        <span style={{ height: '52px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '12px', backgroundColor: '#F4B400', color: '#0E1726', fontSize: '16px', fontWeight: 800 }}>{cta}</span>
        <style>{`.kf-daily-hero:hover{transform:translateY(-2px)}.kf-daily-art{height:190px}@media (max-width:767px){.kf-daily-art{height:120px}}`}</style>
      </Link>
    )
  }

  return (
    <section style={{ backgroundColor: '#F6F7F9', padding: '24px 16px 8px' }}>
      <Link prefetch={false} href={`/${locale}/games/daily`} className="kf-daily-card"
        style={{ maxWidth: '1100px', margin: '0 auto', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap', padding: '18px 20px', borderRadius: '16px', backgroundColor: '#0E1726', color: 'white', textDecoration: 'none', boxShadow: '0 4px 16px rgba(14,23,38,0.10)', transition: 'transform 0.2s ease, box-shadow 0.2s ease' }}>
        <span style={{ width: '52px', height: '52px', flexShrink: 0, borderRadius: '14px', backgroundColor: 'rgba(244,180,0,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <GameIcon name={status?.done ? (status.won ? 'check' : 'clock') : 'flame'} size={26} color="#F4B400" />
        </span>
        <span style={{ flex: '1 1 220px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '0.15em', textTransform: 'uppercase', color: '#F4B400' }}>
            {t('Flag of the day', 'Drapeau du jour')}{number ? ` | n° ${number}` : ''}
          </span>
          <span style={{ fontSize: '18px', fontWeight: 800, letterSpacing: '-0.01em' }}>
            {status?.done ? t('Come back tomorrow', 'Reviens demain') : t('Can you find today’s flag?', 'Sauras-tu trouver le drapeau du jour ?')}
          </span>
          <span style={{ fontSize: '13px', color: 'rgba(255,255,255,0.7)', lineHeight: 1.5 }}>{sub}</span>
        </span>
        <span style={{ flexShrink: 0, padding: '10px 20px', borderRadius: '10px', backgroundColor: '#F4B400', color: '#3A2A05', fontSize: '14px', fontWeight: 700 }}>{cta}</span>
      </Link>
      <style>{`.kf-daily-card:hover{transform:translateY(-2px);box-shadow:0 8px 32px rgba(14,23,38,0.12)!important}`}</style>
    </section>
  )
}
