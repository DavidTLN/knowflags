'use client'

// Défis du jour : FlagCross du jour, Drapeau du jour et Camembert du jour.
// Les mêmes défis pour tout le monde ; ils changent à minuit, heure de Zurich.

import { useEffect, useState } from 'react'
import { useLocale } from 'next-intl'
import Link from 'next/link'
import GameIcon from '@/components/games/GameIcon'
import { CamembertPie } from '@/components/games/GameArt'
import { zurichDayKey, shiftDayKey, secondsToNextDay } from '@/lib/dailyFlag'
import { challengesStatus, challengesStreak, doneCount } from '@/lib/dailyChallenges'

const C = { ink: '#0E1726', muted: '#566173', line: '#E3E7ED', sunken: '#EEF1F5', bg: '#F6F7F9', brand: '#2448D8', gold: '#F4B400', green: '#12804A' }

function CrossIcon() {
  const on = [[0, 0], [0, 2], [2, 2]]
  const cells = [[0, 0], [0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1], [2, 2], [2, 3], [3, 2]]
  return (
    <span aria-hidden="true" style={{ width: '64px', height: '64px', borderRadius: '12px', backgroundColor: C.ink, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gridTemplateRows: 'repeat(4, minmax(0, 1fr))', gap: '3px', padding: '7px', boxSizing: 'border-box' }}>
      {cells.map(([r, c]) => <span key={`${r}${c}`} style={{ gridRow: r + 1, gridColumn: c + 1, borderRadius: '2px', backgroundColor: on.some(([a, b]) => a === r && b === c) ? C.gold : 'rgba(255,255,255,0.3)' }} />)}
    </span>
  )
}
function MysteryIcon() {
  return (
    <span aria-hidden="true" style={{ width: '64px', height: '64px', borderRadius: '12px', backgroundColor: C.sunken, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <GameIcon name="question" size={30} color={C.ink} />
    </span>
  )
}

export default function DailyChallenges() {
  const locale = useLocale()
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const [today, setToday] = useState(null)
  const [status, setStatus] = useState(null)
  const [week, setWeek] = useState([])
  const [streak, setStreak] = useState(0)
  const [secs, setSecs] = useState(0)

  useEffect(() => {
    const load = () => {
      const k = zurichDayKey()
      setToday(k); setStatus(challengesStatus(k)); setStreak(challengesStreak(k)); setSecs(secondsToNextDay())
      setWeek(Array.from({ length: 7 }, (_, i) => { const d = shiftDayKey(k, i - 6); return { key: d, n: doneCount(challengesStatus(d)) } }))
    }
    const first = setTimeout(load, 0)
    const id = setInterval(() => setSecs(secondsToNextDay()), 1000)
    return () => { clearTimeout(first); clearInterval(id) }
  }, [])

  const done = status ? doneCount(status) : 0
  const hh = String(Math.floor(secs / 3600)).padStart(2, '0'), mm = String(Math.floor((secs % 3600) / 60)).padStart(2, '0')
  const dateLabel = today ? new Date(`${today}T12:00:00Z`).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) : ''

  const cards = [
    { key: 'flagcross', href: 'games/flagcross/daily', icon: <CrossIcon />, title: t('FlagCross of the day', 'FlagCross du jour'),
      desc: t('A crossword made of flags. Unlimited tries: green first time, orange on the 2nd, red beyond.', 'Des mots croisés de drapeaux. Essais illimités : vert du premier coup, orange au 2e, rouge au-delà.'), time: t('about 6 min', 'environ 6 min'), isNew: true },
    { key: 'flag', href: 'games/daily', icon: <MysteryIcon />, title: t('Flag of the day', 'Drapeau du jour'),
      desc: t('One mystery flag, revealed bit by bit. 5 guesses.', 'Un drapeau mystère qui se dévoile petit à petit. 5 essais.'), time: t('about 2 min', 'environ 2 min') },
    { key: 'camembert', href: 'games/camembert/daily', icon: <span style={{ width: '64px', height: '64px', borderRadius: '12px', backgroundColor: C.sunken, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><CamembertPie size={48} /></span>,
      title: t('Camembert of the day', 'Camembert du jour'), desc: t('One colour chart: find the flag in 5 guesses.', 'Un camembert de couleurs : trouve le drapeau en 5 essais.'), time: t('about 2 min', 'environ 2 min'), isNew: true },
  ]

  return (
    <div style={{ minHeight: 'calc(100dvh - 60px)', backgroundColor: C.bg, color: C.ink, fontFamily: 'var(--font-body), system-ui, sans-serif' }}>
      <div style={{ backgroundColor: C.ink, color: '#FFFFFF' }}>
        <div style={{ maxWidth: '760px', margin: '0 auto', padding: '20px 16px 24px' }}>
          <nav style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)', marginBottom: '6px' }}>
            <Link prefetch={false} href={`/${locale}/games`} style={{ color: 'rgba(255,255,255,0.5)', textDecoration: 'none' }}>{t('Games', 'Jeux')}</Link>
            <span style={{ color: '#A9B4C6' }}> / {t('Daily challenges', 'Défis du jour')}</span>
          </nav>
          <h1 style={{ margin: '0 0 6px', color: '#FFFFFF', fontFamily: 'var(--font-display), system-ui, sans-serif', fontSize: 'clamp(28px, 5vw, 40px)', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.05 }}>{t('Daily challenges', 'Défis du jour')}</h1>
          <p style={{ margin: '0 0 16px', fontSize: '15px', color: 'rgba(255,255,255,0.65)', textTransform: 'none' }}>
            {dateLabel && <span style={{ textTransform: 'capitalize' }}>{dateLabel}</span>} | {t('the same challenges for everyone', 'les mêmes défis pour tout le monde')}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
            {[[String(streak), t('day streak', 'jours de série'), C.gold], [`${done}/3`, t('done today', 'faits aujourd’hui'), '#FFFFFF'], [`${hh}:${mm}`, t('until the next ones', 'avant les prochains'), '#FFFFFF']].map(([v, l, col]) => (
              <div key={l} style={{ backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: '12px', padding: '10px 12px', minWidth: 0 }}>
                <div style={{ fontFamily: 'var(--font-mono), JetBrains Mono, monospace', fontSize: '22px', fontWeight: 700, color: col }}>{v}</div>
                <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.7)' }}>{l}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ maxWidth: '760px', margin: '0 auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {cards.map(c => {
          const s = status?.[c.key]
          const label = s?.done ? (c.key === 'flagcross' || s.won ? t('Done', 'Terminé') : t('Not found', 'Pas trouvé')) : s?.started ? t('In progress', 'En cours') : t('To do', 'À faire')
          return (
            <Link key={c.key} prefetch={false} href={`/${locale}/${c.href}`}
              style={{ textDecoration: 'none', color: C.ink, backgroundColor: '#FFFFFF', border: `1.5px solid ${!s?.done && c.isNew ? C.gold : C.line}`, borderRadius: '14px', padding: '14px', display: 'flex', gap: '14px', alignItems: 'center' }}>
              <span style={{ position: 'relative', flexShrink: 0 }}>
                {c.icon}
                {s?.done && <span style={{ position: 'absolute', right: '-4px', bottom: '-4px', width: '22px', height: '22px', borderRadius: '9999px', backgroundColor: C.green, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #FFFFFF' }}><GameIcon name="check" size={12} color="#FFFFFF" strokeWidth={3} /></span>}
              </span>
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <span style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                  {c.isNew && !s?.started && <span style={{ backgroundColor: '#FFF6D6', color: '#7A5A00', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', padding: '3px 8px', borderRadius: '9999px' }}>{t('New', 'Nouveau')}</span>}
                  <span style={{ fontSize: '12px', fontWeight: 600, color: s?.done ? C.green : C.muted }}>{label} | {c.time}</span>
                </span>
                <span style={{ fontFamily: 'var(--font-display), system-ui, sans-serif', fontSize: '19px', fontWeight: 800, letterSpacing: '-0.01em' }}>{c.title}</span>
                <span style={{ fontSize: '13px', lineHeight: 1.4, color: C.muted }}>{c.desc}</span>
              </span>
              <span style={{ fontSize: '14px', fontWeight: 700, color: C.brand, flexShrink: 0 }}>{s?.done ? t('See', 'Voir') : t('Play', 'Jouer')}</span>
            </Link>
          )
        })}

        <section style={{ backgroundColor: '#FFFFFF', border: `1px solid ${C.line}`, borderRadius: '14px', padding: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '10px' }}>
            <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>{t('Your week', 'Ta semaine')}</h2>
            <Link prefetch={false} href={`/${locale}/games/flagcross`} style={{ fontSize: '13px', fontWeight: 600, color: C.brand }}>{t('Play FlagCross without limits', 'FlagCross sans limite')}</Link>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '6px', textAlign: 'center' }}>
            {week.map(d => {
              const wd = new Date(`${d.key}T12:00:00Z`).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB', { weekday: 'narrow', timeZone: 'UTC' })
              const pct = Math.round((d.n / 3) * 100)
              return (
                <div key={d.key}>
                  <div style={{ fontSize: '11px', color: d.key === today ? C.ink : C.muted, fontWeight: d.key === today ? 700 : 400, marginBottom: '4px' }}>{wd}</div>
                  <div title={`${d.n}/3`} style={{ height: '30px', borderRadius: '8px', boxSizing: 'border-box', border: d.n ? 'none' : `1.5px dashed ${C.line}`, background: d.n ? `linear-gradient(90deg, ${C.ink} ${pct}%, ${C.sunken} ${pct}%)` : 'transparent' }} />
                </div>
              )
            })}
          </div>
          <p style={{ margin: '10px 0 0', fontSize: '12px', color: C.muted }}>{t('Full: the 3 challenges done. Your progress stays in this browser.', 'Plein : les 3 défis faits. Ta progression reste dans ce navigateur.')}</p>
        </section>
      </div>
    </div>
  )
}
