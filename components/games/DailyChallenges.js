'use client'

// Défis du jour : Drapeaux croisés du jour, Drapeau du jour et Camembert du jour.
// Les mêmes défis pour tout le monde ; ils changent à minuit, heure de Zurich.
// Le calendrier permet de rejouer les jours passés (?day=YYYY-MM-DD).

import { useEffect, useState } from 'react'
import { useLocale } from 'next-intl'
import Link from 'next/link'
import GameIcon from '@/components/games/GameIcon'
import { GameArtMini } from '@/components/games/GameArt'
import { zurichDayKey, secondsToNextDay, DAILY_EPOCH } from '@/lib/dailyFlag'
import { challengesStatus, challengesStreak, doneCount, dayFromUrl, challengesShareText } from '@/lib/dailyChallenges'
import DailyNudge from '@/components/games/DailyNudge'
import { track } from '@/lib/track'

const C = { ink: '#0E1726', muted: '#566173', line: '#E3E7ED', sunken: '#EEF1F5', bg: '#F6F7F9', brand: '#2448D8', gold: '#F4B400', green: '#12804A' }
// Couleur d'un jour selon le nombre de défis faits (0 à 3)
const DAY_BG = ['transparent', '#D6DEEC', '#7F8CA3', C.ink]

const Art = ({ game }) => (
  <GameArtMini game={game} width={84} height={64} />
)

function Calendar({ locale, selected, today, onPick }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const [month, setMonth] = useState(selected.slice(0, 7))
  const [y, m] = month.split('-').map(Number)
  const first = new Date(Date.UTC(y, m - 1, 1))
  const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const lead = (first.getUTCDay() + 6) % 7                      // semaine du lundi au dimanche
  const keyOf = (d) => `${month}-${String(d).padStart(2, '0')}`
  const shiftMonth = (n) => { const d = new Date(Date.UTC(y, m - 1 + n, 1)); setMonth(d.toISOString().slice(0, 7)) }
  const canPrev = month > DAILY_EPOCH.slice(0, 7), canNext = month < today.slice(0, 7)
  const label = first.toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const wd = locale === 'fr' ? ['L', 'M', 'M', 'J', 'V', 'S', 'D'] : ['M', 'T', 'W', 'T', 'F', 'S', 'S']
  const navBtn = (on) => ({ width: '44px', height: '44px', borderRadius: '10px', border: `1.5px solid ${C.line}`, backgroundColor: '#FFFFFF', cursor: on ? 'pointer' : 'default', opacity: on ? 1 : 0.35, display: 'flex', alignItems: 'center', justifyContent: 'center' })
  return (
    <section style={{ backgroundColor: '#FFFFFF', border: `1px solid ${C.line}`, borderRadius: '14px', padding: '14px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
        <h2 style={{ margin: 0, flex: 1, fontSize: '16px', fontWeight: 700, textTransform: 'capitalize' }}>{label}</h2>
        <button type="button" aria-label={t('Previous month', 'Mois précédent')} disabled={!canPrev} onClick={() => shiftMonth(-1)} style={navBtn(canPrev)}><GameIcon name="chevronLeft" size={18} color={C.ink} /></button>
        <button type="button" aria-label={t('Next month', 'Mois suivant')} disabled={!canNext} onClick={() => shiftMonth(1)} style={navBtn(canNext)}><GameIcon name="chevronRight" size={18} color={C.ink} /></button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '6px', textAlign: 'center' }}>
        {wd.map((d, i) => <div key={i} style={{ fontSize: '11px', color: C.muted, fontWeight: 600 }}>{d}</div>)}
        {Array.from({ length: lead }).map((_, i) => <span key={`e${i}`} />)}
        {Array.from({ length: daysIn }, (_, i) => i + 1).map(d => {
          const key = keyOf(d)
          const playable = key >= DAILY_EPOCH && key <= today
          const n = playable ? doneCount(challengesStatus(key)) : 0
          const isSel = key === selected
          return (
            <button key={key} type="button" disabled={!playable} onClick={() => onPick(key)}
              aria-label={`${d} | ${n}/3`} aria-pressed={isSel}
              style={{ position: 'relative', aspectRatio: '1 / 1', minHeight: '40px', borderRadius: '10px', fontFamily: 'inherit', fontSize: '13px', fontWeight: key === today ? 800 : 600,
                cursor: playable ? 'pointer' : 'default', backgroundColor: DAY_BG[n], color: n >= 2 ? '#FFFFFF' : playable ? C.ink : '#B6BECB',
                border: isSel ? `2px solid ${C.brand}` : n ? 'none' : playable ? `1.5px dashed ${C.line}` : 'none', boxShadow: isSel ? '0 0 0 2px rgba(36,72,216,0.2)' : 'none' }}>
              {d}
              {n === 3 && (
                <span style={{ position: 'absolute', top: '-4px', right: '-4px', width: '16px', height: '16px', borderRadius: '9999px', backgroundColor: C.green, border: '2px solid #FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <GameIcon name="check" size={9} color="#FFFFFF" strokeWidth={3.4} />
                </span>
              )}
            </button>
          )
        })}
      </div>
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '12px', fontSize: '12px', color: C.muted }}>
        {[1, 2, 3].map(n => (
          <span key={n} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '12px', height: '12px', borderRadius: '3px', backgroundColor: DAY_BG[n] }} />{t(`${n} of 3 done`, `${n} sur 3 fait${n > 1 ? 's' : ''}`)}
          </span>
        ))}
        <span>{t('Without an account, progress stays in this browser.', 'Sans compte, la progression reste dans ce navigateur.')}</span>
      </div>
    </section>
  )
}

export default function DailyChallenges() {
  const locale = useLocale()
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const [today, setToday] = useState(null)
  const [selected, setSelected] = useState(null)
  const [status, setStatus] = useState(null)
  const [todayDone, setTodayDone] = useState(0)
  const [streak, setStreak] = useState(0)
  const [secs, setSecs] = useState(0)
  const [copied, setCopied] = useState(false)
  const [syncTick, setSyncTick] = useState(0)

  useEffect(() => {
    const first = setTimeout(() => {
      const k = zurichDayKey(), sel = dayFromUrl()
      setToday(k); setSelected(sel); setStatus(challengesStatus(sel)); setTodayDone(doneCount(challengesStatus(k)))
      setStreak(challengesStreak(k)); setSecs(secondsToNextDay())
    }, 0)
    const id = setInterval(() => setSecs(secondsToNextDay()), 1000)
    // Résultats arrivés d'un autre appareil (lib/dailySync.js) : on relit tout
    const onSync = () => {
      const k = zurichDayKey()
      setTodayDone(doneCount(challengesStatus(k))); setStreak(challengesStreak(k))
      setSelected(sel => { if (sel) setStatus(challengesStatus(sel)); return sel })
      setSyncTick(n => n + 1)
    }
    window.addEventListener('kf:daily-sync', onSync)
    return () => { clearTimeout(first); clearInterval(id); window.removeEventListener('kf:daily-sync', onSync) }
  }, [])

  async function shareAll() {
    const text = challengesShareText(today, locale)
    track('daily_share', { share_scope: 'all' })
    try {
      if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) { await navigator.share({ text }); return }
      await navigator.clipboard.writeText(text)
      setCopied(true); setTimeout(() => setCopied(false), 2000)
    } catch { /* partage annulé */ }
  }

  function pick(key) {
    setSelected(key); setStatus(challengesStatus(key))
    const url = new URL(window.location.href)
    if (key === today) url.searchParams.delete('day'); else url.searchParams.set('day', key)
    window.history.replaceState(null, '', url)
  }

  const isToday = selected === today
  const hh = String(Math.floor(secs / 3600)).padStart(2, '0'), mm = String(Math.floor((secs % 3600) / 60)).padStart(2, '0')
  const dateLabel = selected ? new Date(`${selected}T12:00:00Z`).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) : ''
  const q = isToday || !selected ? '' : `?day=${selected}`

  const cards = [
    { key: 'flagcross', href: `games/flagcross/daily${q}`, art: 'flagcross', title: t('Daily Flag Crossword', 'Drapeaux croisés du jour'),
      desc: t('A crossword made of flags. Unlimited tries: green first time, orange on the 2nd, red beyond.', 'Des mots croisés de drapeaux. Essais illimités : vert du premier coup, orange au 2e, rouge au-delà.'), time: t('about 6 min', 'environ 6 min') },
    { key: 'flag', href: `games/daily${q}`, art: 'flag-reveal', title: t('Flag of the day', 'Drapeau du jour'),
      desc: t('One mystery flag, revealed bit by bit. 5 guesses.', 'Un drapeau mystère qui se dévoile petit à petit. 5 essais.'), time: t('about 2 min', 'environ 2 min') },
    { key: 'camembert', href: `games/camembert/daily${q}`, art: 'camembert', title: t('Camembert of the day', 'Camembert du jour'),
      desc: t('One colour chart: find the flag in 5 guesses.', 'Un camembert de couleurs : trouve le drapeau en 5 essais.'), time: t('about 2 min', 'environ 2 min') },
  ]

  return (
    <div style={{ minHeight: 'calc(100dvh - 60px)', backgroundColor: C.bg, color: C.ink, fontFamily: 'var(--font-body), system-ui, sans-serif' }}>
      <div style={{ backgroundColor: C.ink, color: '#FFFFFF' }}>
        <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '20px 16px 24px' }}>
          <nav style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)', marginBottom: '6px' }}>
            <Link prefetch={false} href={`/${locale}/games`} style={{ color: 'rgba(255,255,255,0.5)', textDecoration: 'none' }}>{t('Games', 'Jeux')}</Link>
            <span style={{ color: '#A9B4C6' }}> / {t('Daily challenges', 'Défis du jour')}</span>
          </nav>
          <h1 style={{ margin: '0 0 6px', color: '#FFFFFF', fontFamily: 'var(--font-display), system-ui, sans-serif', fontSize: 'clamp(28px, 5vw, 40px)', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.05 }}>{t('Daily challenges', 'Défis du jour')}</h1>
          <p style={{ margin: '0 0 16px', fontSize: '15px', color: 'rgba(255,255,255,0.65)' }}>{t('Three flag challenges, the same for everyone. New ones at midnight (Zurich time).', 'Trois défis de drapeaux, les mêmes pour tout le monde. Nouveaux défis à minuit (heure de Zurich).')}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px', maxWidth: '600px' }}>
            {[[String(streak), t('day streak', 'jours de série'), C.gold], [`${todayDone}/3`, t('done today', 'faits aujourd’hui'), '#FFFFFF'], [`${hh}:${mm}`, t('until the next ones', 'avant les prochains'), '#FFFFFF']].map(([v, l, col]) => (
              <div key={l} style={{ backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: '12px', padding: '10px 12px', minWidth: 0 }}>
                <div style={{ fontFamily: 'var(--font-mono), JetBrains Mono, monospace', fontSize: '22px', fontWeight: 700, color: col }}>{v}</div>
                <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.7)' }}>{l}</div>
              </div>
            ))}
          </div>
          {todayDone > 0 && (
            <button type="button" onClick={shareAll}
              style={{ marginTop: '12px', minHeight: '44px', padding: '10px 18px', borderRadius: '10px', border: 'none', backgroundColor: C.gold, color: '#3A2A05', fontSize: '14px', fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px', transition: 'opacity 0.12s ease' }}>
              <GameIcon name="upload" size={18} color="#3A2A05" />{copied ? t('Copied', 'Copié') : t(`Share my ${todayDone}/3`, `Partager mon ${todayDone}/3`)}
            </button>
          )}
        </div>
      </div>

      <div className="kf-dc-main" style={{ maxWidth: '1000px', margin: '0 auto', padding: '16px', display: 'grid', gap: '16px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, textTransform: 'capitalize' }}>{isToday ? t('Today', 'Aujourd’hui') : dateLabel}</h2>
            {!isToday && today && <button type="button" onClick={() => pick(today)} style={{ minHeight: '44px', border: 'none', background: 'none', color: C.brand, fontWeight: 700, fontSize: '14px', cursor: 'pointer', fontFamily: 'inherit' }}>{t('Back to today', 'Revenir à aujourd’hui')}</button>}
          </div>
          {cards.map(c => {
            const s = status?.[c.key]
            const label = s?.done ? (c.key === 'flagcross' || s.won ? t('Done', 'Terminé') : t('Not found', 'Pas trouvé')) : s?.started ? t('In progress', 'En cours') : t('To do', 'À faire')
            return (
              <Link key={c.key} prefetch={false} href={`/${locale}/${c.href}`}
                style={{ textDecoration: 'none', color: C.ink, backgroundColor: '#FFFFFF', border: `1.5px solid ${C.line}`, borderRadius: '14px', padding: '12px 14px', display: 'flex', gap: '14px', alignItems: 'center' }}>
                <span style={{ position: 'relative', flexShrink: 0 }}>
                  <Art game={c.art} />
                  {s?.done && <span style={{ position: 'absolute', right: '-4px', bottom: '-4px', width: '22px', height: '22px', borderRadius: '9999px', backgroundColor: C.green, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #FFFFFF' }}><GameIcon name="check" size={12} color="#FFFFFF" strokeWidth={3} /></span>}
                </span>
                <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <span style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: s?.done ? C.green : C.muted }}>{label} | {c.time}</span>
                  </span>
                  <span style={{ fontFamily: 'var(--font-display), system-ui, sans-serif', fontSize: '19px', fontWeight: 800, letterSpacing: '-0.01em' }}>{c.title}</span>
                  <span style={{ fontSize: '13px', lineHeight: 1.4, color: C.muted }}>{c.desc}</span>
                </span>
                <span style={{ fontSize: '14px', fontWeight: 700, color: C.brand, flexShrink: 0 }}>{s?.done ? t('See', 'Voir') : t('Play', 'Jouer')}</span>
              </Link>
            )
          })}
          {!isToday && <p style={{ margin: 0, fontSize: '12px', color: C.muted }}>{t('Days played later do not count in the streak.', 'Les jours rattrapés plus tard ne comptent pas dans la série.')}</p>}
          {todayDone > 0 && <DailyNudge />}
        </div>
        {today && selected && <Calendar key={syncTick} locale={locale} selected={selected} today={today} onPick={pick} />}
      </div>
      <style>{`@media (min-width: 900px) { .kf-dc-main { grid-template-columns: minmax(0, 1fr) 340px; align-items: start; } }`}</style>
    </div>
  )
}
