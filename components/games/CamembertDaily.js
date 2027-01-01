'use client'

// Camembert du jour : un seul camembert par jour, le même pour tout le monde.
// 5 essais. Après 2 erreurs : le continent ; après 3 : la première lettre.
// Un drapeau « jumeau » (même camembert) ne coûte pas d'essai.

import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocale } from 'next-intl'
import DailyNudge from '@/components/games/DailyNudge'
import Link from 'next/link'
import { createClient } from '@/lib/supabase-client'
import PageLoader from '@/components/PageLoader'
import GameIcon from '@/components/games/GameIcon'
import HowToPlay, { useHowToPlay, HowToPlayButton } from '@/components/games/HowToPlay'
import { PlayBar, bigBtnStyle, pillStyle, GC } from '@/components/games/GameSetup'
import { Pie, sameSlices } from '@/components/games/CamembertGame'
import PALETTES from '@/data/games/camembert.json'
import { zurichDayKey } from '@/lib/dailyFlag'
import { readDaily, writeDaily, dailyNumber, dayFromUrl, CAM_STORE } from '@/lib/dailyChallenges'
import { mulberry32, seedFrom } from '@/lib/flagCross'

const MAX_GUESSES = 5
const REGIONS = { Africa: ['Africa', 'Afrique'], Americas: ['the Americas', 'Amériques'], Asia: ['Asia', 'Asie'], Europe: ['Europe', 'Europe'], Oceania: ['Oceania', 'Océanie'] }
const fold = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const flagSrc = (iso, w = 160) => iso === 'af' ? '/flags/history/af-2021.svg' : `https://flagcdn.com/w${w}/${iso}.png`

// Pays du jour : on parcourt une permutation des pays souverains ayant un camembert,
// une nouvelle permutation à chaque cycle (aucun pays ne revient avant que tous soient passés).
function dailyCamembert(isos, key) {
  const sorted = [...isos].sort()
  const n = sorted.length
  if (!n) return null
  const idx = Math.max(0, dailyNumber(key) - 1)
  const rand = mulberry32(seedFrom(`camembert-cycle-${Math.floor(idx / n)}`))
  for (let i = sorted.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [sorted[i], sorted[j]] = [sorted[j], sorted[i]] }
  return sorted[idx % n]
}

export default function CamembertDaily() {
  const locale = useLocale()
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const [countries, setCountries] = useState(null)
  const [dayKey, setDayKey] = useState(null)
  const [state, setState] = useState(null)        // { iso, guesses: [{ iso, twin }], done, won }
  const [typed, setTyped] = useState('')
  const [active, setActive] = useState(0)
  const [copied, setCopied] = useState(false)
  const [howOpen, setHowOpen] = useHowToPlay('kf-howto-camembert-daily')
  const inputRef = useRef(null)

  useEffect(() => { const id = setTimeout(() => setDayKey(dayFromUrl()), 0); return () => clearTimeout(id) }, [])
  useEffect(() => {
    createClient().from('countries').select('iso_code, name_en, name_fr, region, entity_type').then(({ data }) => {
      setCountries(Object.fromEntries((data || []).filter(c => PALETTES[c.iso_code]).map(c => [c.iso_code, c])))
    })
  }, [])

  const target = useMemo(() => countries && dayKey ? dailyCamembert(Object.values(countries).filter(c => c.entity_type === 'sovereign').map(c => c.iso_code), dayKey) : null, [countries, dayKey])

  useEffect(() => {
    if (!target) return
    const saved = readDaily(CAM_STORE)[dayKey]
    const id = setTimeout(() => setState(saved?.iso === target ? saved : { iso: target, guesses: [], done: false, won: false, late: dayKey !== zurichDayKey() }), 0)
    return () => clearTimeout(id)
  }, [target, dayKey])

  // Partie terminée sur un autre appareil (membre) : lib/dailySync.js la ramène ici
  useEffect(() => {
    if (!dayKey) return
    const onSync = () => { const saved = readDaily(CAM_STORE)[dayKey]; if (saved?.done) setState(saved) }
    window.addEventListener('kf:daily-sync', onSync)
    return () => window.removeEventListener('kf:daily-sync', onSync)
  }, [dayKey])

  const twins = useMemo(() => target && countries ? Object.keys(countries).filter(i => i !== target && sameSlices(PALETTES[target], PALETTES[i])) : [], [target, countries])

  if (!countries || !state) return <PageLoader label={t('Loading...', 'Chargement...')} />

  const nameOf = (iso) => { const c = countries[iso]; return c ? ((locale === 'fr' ? c.name_fr : c.name_en) || c.name_en) : iso }
  const save = (next) => { setState(next); writeDaily(CAM_STORE, dayKey, next) }
  const wrong = state.guesses.filter(g => !g.twin && g.iso !== target).length
  const left = MAX_GUESSES - wrong
  const name = nameOf(target)
  const num = dailyNumber(dayKey)
  const pieLabel = t('Colour chart: ', 'Répartition des couleurs : ') + PALETTES[target].map(s => `${Math.round(s[1])}%`).join(', ')

  const q = fold(typed.trim())
  const tried = new Set(state.guesses.map(g => g.iso))
  const suggest = q.length >= 2 ? Object.values(countries).filter(c => !tried.has(c.iso_code) && (fold(c.name_fr).includes(q) || fold(c.name_en).includes(q)))
    .sort((a, b) => fold(nameOf(a.iso_code)).indexOf(q) - fold(nameOf(b.iso_code)).indexOf(q)).slice(0, 5) : []

  function guess(iso) {
    if (state.done || !iso || tried.has(iso)) return
    setTyped(''); setActive(0)
    if (iso === target) { save({ ...state, guesses: [...state.guesses, { iso }], done: true, won: true }); return }
    const twin = twins.includes(iso)
    const guesses = [...state.guesses, { iso, twin }]
    const w = guesses.filter(g => !g.twin).length
    save({ ...state, guesses, done: w >= MAX_GUESSES, won: false })
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  async function share() {
    const line = state.guesses.filter(g => !g.twin).map(g => g.iso === target ? '🟩' : '🟥').join('')
    const text = `${t('Camembert of the day', 'Camembert du jour')} #${num} ${state.won ? `${wrong + 1}/${MAX_GUESSES}` : `X/${MAX_GUESSES}`}\n${line}\nknowflags.com/${locale}/games/camembert/daily`
    try {
      if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) { await navigator.share({ text }); return }
      await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000)
    } catch { /* partage annulé */ }
  }

  const steps = [
    { title: t('One chart a day', 'Un camembert par jour'), text: t('The pie shows how much of each colour a flag uses. Find the flag: the same one for everyone today.', 'Le camembert montre la part de chaque couleur d’un drapeau. Trouve lequel : le même pour tout le monde aujourd’hui.') },
    { title: t('5 guesses', '5 essais'), text: t('Type a country and pick it. After 2 misses you get the continent, after 3 the first letter.', 'Tape un pays et choisis-le. Après 2 erreurs, tu as le continent, après 3, la première lettre.') },
    { title: t('Twin flags are free', 'Les jumeaux sont gratuits'), text: t('Some flags share the very same chart (France, Russia, the Netherlands...). Guessing a twin costs nothing.', 'Certains drapeaux ont exactement le même camembert (France, Russie, Pays-Bas...). Proposer un jumeau ne coûte rien.') },
  ]

  return (
    <div className="kf-gs" style={{ height: 'calc(100dvh - 60px)', display: 'flex', flexDirection: 'column', backgroundColor: GC.navy, color: '#FFFFFF', fontFamily: 'var(--font-body), system-ui, sans-serif' }}>
      <PlayBar locale={locale} onQuit={() => { window.location.href = `/${locale}/games/today${dayKey !== zurichDayKey() ? `?day=${dayKey}` : ""}` }}
        center={<span style={{ fontSize: '14px', fontWeight: 800 }}>{t('Camembert of the day', 'Camembert du jour')} <span style={{ color: 'rgba(255,255,255,0.6)', fontWeight: 600 }}>#{num}</span></span>}
        right={<span style={pillStyle()} aria-label={t(`${left} guesses left`, `${left} essais restants`)}>{left}/{MAX_GUESSES}</span>} />
      <div style={{ flex: 1, minHeight: 0, width: '100%', maxWidth: '560px', margin: '0 auto', padding: '10px 16px calc(12px + env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', gap: '10px', boxSizing: 'border-box' }}>
        <div style={{ flex: 1, minHeight: '120px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '16px' }}>
          <div style={{ height: '100%', maxHeight: state.done ? '200px' : '300px', aspectRatio: '1 / 1', maxWidth: state.done ? '48%' : '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Pie slices={PALETTES[target]} fill label={pieLabel} />
          </div>
          {state.done && <img src={flagSrc(target, 320)} alt={t(`Flag of ${name}`, `Drapeau : ${name}`)} style={{ maxWidth: '46%', maxHeight: '100%', objectFit: 'contain', borderRadius: '4px', backgroundColor: '#FFFFFF', boxShadow: '0 8px 32px rgba(0,0,0,0.3)' }} />}
        </div>

        {!state.done && wrong >= 2 && (
          <p style={{ margin: 0, padding: '7px 12px', borderRadius: '10px', backgroundColor: 'rgba(244,180,0,0.14)', color: GC.gold, fontSize: '13px', fontWeight: 700 }}>
            {t('Hint: ', 'Indice : ')}{REGIONS[countries[target]?.region]?.[locale === 'fr' ? 1 : 0]}
            {wrong >= 3 ? t(` | starts with ${name[0].toUpperCase()}`, ` | commence par ${name[0].toUpperCase()}`) : ''}
          </p>
        )}

        {state.guesses.length > 0 && (
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {state.guesses.map(g => {
              const ok = g.iso === target
              return (
                <span key={g.iso} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px 4px 4px', borderRadius: '9999px', fontSize: '12px', fontWeight: 700,
                  backgroundColor: ok ? 'rgba(22,163,74,0.25)' : g.twin ? 'rgba(244,180,0,0.16)' : 'rgba(255,255,255,0.07)', color: ok ? '#BBF7D0' : g.twin ? GC.gold : 'rgba(255,255,255,0.85)' }}>
                  <Pie slices={PALETTES[g.iso]} size={22} labels={false} label="" />
                  {nameOf(g.iso)}{g.twin ? t(' (twin)', ' (jumeau)') : ''}
                </span>
              )
            })}
          </div>
        )}

        {state.done ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div role="status" style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '12px', backgroundColor: state.won ? GC.greenLight : GC.redLight, color: state.won ? '#166534' : '#991B1B' }}>
              <GameIcon name={state.won ? 'check' : 'wrong'} size={20} color={state.won ? '#166534' : '#991B1B'} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '15px', fontWeight: 800 }}>{name}</div>
                <div style={{ fontSize: '12px', fontWeight: 600 }}>{state.won ? t(`Found in ${wrong + 1} guess${wrong ? 'es' : ''}`, `Trouvé en ${wrong + 1} essai${wrong ? 's' : ''}`) : t('Not found today', 'Pas trouvé aujourd’hui')}</div>
              </div>
              <Link prefetch={false} href={`/${locale}/countries/${target}`} style={{ fontSize: '13px', fontWeight: 700, color: 'inherit' }}>{t('Country page', 'Fiche')}</Link>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" onClick={share} style={{ ...bigBtnStyle('primary'), flex: 1, width: 'auto', backgroundColor: GC.gold, color: '#3A2A05' }}>
                <GameIcon name="upload" size={18} color="#3A2A05" />{copied ? t('Copied', 'Copié') : t('Share', 'Partager')}
              </button>
              <Link prefetch={false} href={`/${locale}/games/today`} style={{ ...bigBtnStyle('ghostDark'), flex: 1, width: 'auto', textDecoration: 'none' }}>{t('Daily challenges', 'Défis du jour')}</Link>
            </div>
            {!state.late && <DailyNudge dark />}
          </div>
        ) : (
          <div style={{ display: 'flex', gap: '8px', position: 'relative' }}>
            {suggest.length > 0 && (
              <ul role="listbox" style={{ position: 'absolute', bottom: 'calc(100% + 6px)', left: 0, right: 0, margin: 0, padding: '6px', listStyle: 'none', backgroundColor: '#FFFFFF', borderRadius: '12px', boxShadow: '0 8px 32px rgba(0,0,0,0.3)', zIndex: 5 }}>
                {suggest.map((s, i) => (
                  <li key={s.iso_code} role="option" aria-selected={i === active}>
                    <button type="button" onMouseDown={e => { e.preventDefault(); guess(s.iso_code) }}
                      style={{ width: '100%', minHeight: '44px', textAlign: 'left', padding: '8px 10px', border: 'none', borderRadius: '8px', backgroundColor: i === active ? GC.secondary : 'transparent', color: GC.text, fontSize: '15px', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                      {nameOf(s.iso_code)}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <label htmlFor="cam-daily-guess" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{t('Country', 'Pays')}</label>
            <input id="cam-daily-guess" ref={inputRef} value={typed} onChange={e => { setTyped(e.target.value); setActive(0) }} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go"
              placeholder={t('Type a country…', 'Tape un pays…')}
              onKeyDown={e => {
                if (!suggest.length) return
                if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => Math.min(i + 1, suggest.length - 1)) }
                else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => Math.max(i - 1, 0)) }
                else if (e.key === 'Enter') { e.preventDefault(); guess(suggest[active].iso_code) }
              }}
              style={{ flex: 1, minWidth: 0, height: '50px', padding: '0 14px', borderRadius: '12px', border: '1.5px solid rgba(255,255,255,0.22)', backgroundColor: 'rgba(255,255,255,0.08)', color: '#FFFFFF', fontSize: '16px', outline: 'none', fontFamily: 'inherit' }} />
            <HowToPlayButton dark onClick={() => setHowOpen(true)} label={t('Help', 'Aide')} />
          </div>
        )}
      </div>
      <HowToPlay open={howOpen} onClose={() => setHowOpen(false)} title={t('How to play the Camembert of the day', 'Comment jouer au Camembert du jour')} steps={steps} closeLabel={t('Got it', 'C’est parti')} />
    </div>
  )
}
