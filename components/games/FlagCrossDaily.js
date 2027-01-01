'use client'

// FlagCross du jour : la même grille pour tout le monde, essais illimités.
// Chaque case garde son nombre d'essais : vert du premier coup, orange au 2e (ou avec un indice), rouge au-delà.
// Progression gardée dans le navigateur (localStorage), comme le Drapeau du jour.

import { useEffect, useMemo, useState } from 'react'
import { useLocale } from 'next-intl'
import DailyNudge from '@/components/games/DailyNudge'
import Link from 'next/link'
import PageLoader from '@/components/PageLoader'
import GameIcon from '@/components/games/GameIcon'
import HowToPlay, { useHowToPlay, HowToPlayButton } from '@/components/games/HowToPlay'
import { PlayBar, pillStyle, bigBtnStyle } from '@/components/games/GameSetup'
import FlagCrossLayout from '@/components/games/flagcross/FlagCrossLayout'
import { FlagPicker, wordOf, hintText, tryColor, C } from '@/components/games/flagcross/FlagCrossUI'
import useFlagCrossData from '@/components/games/flagcross/useFlagCrossData'
import { flagCrossSteps } from '@/components/games/flagcross/howto'
import { generatePuzzle, failedRules, cellCandidates, criterionLabel, seedFrom, GRID } from '@/lib/flagCross'
import { zurichDayKey } from '@/lib/dailyFlag'
import { readDaily, writeDaily, dailyNumber, dayFromUrl, FC_STORE } from '@/lib/dailyChallenges'

const HINTS_PER_DAY = 3
const REVEAL_AFTER = 3          // « Voir la réponse » après 3 essais ratés sur une case

export default function FlagCrossDaily() {
  const locale = useLocale()
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const { countries } = useFlagCrossData()
  const byIso = useMemo(() => Object.fromEntries((countries || []).map(c => [c.iso_code, c])), [countries])
  const nameOf = (iso) => { const c = byIso[iso]; return c ? ((locale === 'fr' ? c.name_fr : c.name_en) || c.name_en) : iso }

  const [dayKey, setDayKey] = useState(null)
  useEffect(() => { const id = setTimeout(() => setDayKey(dayFromUrl()), 0); return () => clearTimeout(id) }, [])
  const puzzle = useMemo(() => countries && dayKey ? generatePuzzle(countries, seedFrom(`flagcross:${dayKey}`)) : null, [countries, dayKey])
  const [state, setState] = useState(null)              // { placed: {k: {iso, tries, hint}}, attempts: {k: n}, hints, hintText: {k}, done }
  const [selected, setSelected] = useState(null)
  const [activeWord, setActiveWord] = useState(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [copied, setCopied] = useState(false)
  const [howOpen, setHowOpen] = useHowToPlay('kf-howto-flagcross-daily')

  useEffect(() => {
    if (!puzzle) return
    const saved = readDaily(FC_STORE)[dayKey]
    const id = setTimeout(() => setState(saved && saved.placed ? saved : { placed: {}, attempts: {}, hints: 0, hintText: {}, done: false, late: dayKey !== zurichDayKey() }), 0)
    return () => clearTimeout(id)
  }, [puzzle, dayKey])

  // Partie terminée sur un autre appareil (membre) : lib/dailySync.js la ramène ici
  useEffect(() => {
    if (!dayKey) return
    const onSync = () => { const saved = readDaily(FC_STORE)[dayKey]; if (saved?.done) setState(saved) }
    window.addEventListener('kf:daily-sync', onSync)
    return () => window.removeEventListener('kf:daily-sync', onSync)
  }, [dayKey])

  function save(next) { setState(next); writeDaily(FC_STORE, dayKey, next) }

  const used = useMemo(() => new Set(Object.values(state?.placed || {}).map(p => p.iso)), [state])

  if (!countries || !puzzle || !state) return <PageLoader label={t('Loading...', 'Chargement...')} />

  const total = Object.keys(puzzle.cells).length
  const placedCount = Object.keys(state.placed).length

  function onCell(k) {
    if (state.done) return
    if (selected === k && (puzzle.cells[k] || []).length > 1) setActiveWord(puzzle.cells[k].find(w => w !== activeWord))
    else { setSelected(k); setActiveWord(wordOf(puzzle, k, activeWord)) }
    if (!state.placed[k]) { setMessage(''); setPickerOpen(true) }
  }
  function onWord(wi) {
    if (state.done) return
    const k = puzzle.words[wi].cells.find(c => !state.placed[c]) || puzzle.words[wi].cells[0]
    setSelected(k); setActiveWord(wi)
  }
  function settle(k, iso, extra = {}) {
    const tries = (state.attempts[k] || 0) + 1
    const placed = { ...state.placed, [k]: { iso, tries, hint: !!state.hintText[k], ...extra } }
    const done = Object.keys(puzzle.cells).every(key => placed[key])
    save({ ...state, placed, done })
    setPickerOpen(false); setMessage('')
    if (done) { setSelected(null); setActiveWord(null); return }
    const nk = puzzle.words[activeWord]?.cells.find(key => !placed[key])
    if (nk) setSelected(nk)
  }
  function place(iso) {
    const k = selected, c = byIso[iso]
    if (!k || !c || used.has(iso)) return
    const failed = failedRules(puzzle, k, c)
    if (failed.length) {
      save({ ...state, attempts: { ...state.attempts, [k]: (state.attempts[k] || 0) + 1 } })
      setMessage(t(`${nameOf(iso)} does not match: ${failed.map(id => criterionLabel(id, locale)).join(', ')}. Try again.`,
        `${nameOf(iso)} ne respecte pas : ${failed.map(id => criterionLabel(id, locale)).join(', ')}. Essaie encore.`))
      return
    }
    settle(k, iso)
  }
  function takeHint() {
    const k = selected
    if (!k || state.hints >= HINTS_PER_DAY || state.hintText[k]) return
    const sol = puzzle.solution[k]
    const cand = sol && !used.has(sol) ? byIso[sol] : cellCandidates(puzzle, k, countries, used)[0]
    save({ ...state, hints: state.hints + 1, hintText: { ...state.hintText, [k]: hintText(cand, locale) } })
  }
  function reveal() {
    const k = selected
    const sol = puzzle.solution[k]
    const iso = sol && !used.has(sol) ? sol : cellCandidates(puzzle, k, countries, used)[0]?.iso_code
    if (iso) settle(k, iso, { revealed: true, tries: 99 })
  }

  const counts = Object.values(state.placed).reduce((a, p) => { const col = tryColor(p); a[col === C.green ? 'g' : col === C.orange ? 'o' : 'r']++; return a }, { g: 0, o: 0, r: 0 })
  const num = dailyNumber(dayKey)

  async function share() {
    const sq = { [C.green]: '🟩', [C.orange]: '🟧', [C.red]: '🟥' }
    const rows = []
    for (let r = 0; r < GRID; r++) {
      let line = ''
      for (let c = 0; c < GRID; c++) { const p = state.placed[`${r},${c}`]; line += puzzle.cells[`${r},${c}`] ? (p ? sq[tryColor(p)] : '⬜') : '⬛' }
      rows.push(line)
    }
    const text = `${t('Daily Flag Crossword', 'Drapeaux croisés du jour')} #${num}\n${t(`${counts.g}/${total} first time`, `${counts.g}/${total} du premier coup`)}\n${rows.join('\n')}\nknowflags.com/${locale}/games/flagcross/daily`
    try {
      if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) { await navigator.share({ text }); return }
      await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000)
    } catch { /* partage annulé */ }
  }

  const rules = selected ? (puzzle.cells[selected] || []).map(wi => ({ key: wi, label: `${puzzle.words[wi].num} ${puzzle.words[wi].dir === 'a' ? '→' : '↓'} ${criterionLabel(puzzle.words[wi].crit, locale)}` })) : []
  const tries = selected ? (state.attempts[selected] || 0) : 0
  const hintsLeft = HINTS_PER_DAY - state.hints

  return (
    <>
      <FlagCrossLayout locale={locale} puzzle={puzzle} placed={state.placed} selected={selected} activeWord={activeWord} onCell={onCell} onWord={onWord}
        colorOf={(k) => tryColor(state.placed[k])}
        bar={<PlayBar locale={locale} onQuit={() => { window.location.href = `/${locale}/games/today${dayKey !== zurichDayKey() ? `?day=${dayKey}` : ""}` }}
          center={<span style={{ fontSize: '14px', fontWeight: 800 }}>{t('Daily Flag Crossword', 'Drapeaux croisés du jour')} <span style={{ color: 'rgba(255,255,255,0.6)', fontWeight: 600 }}>#{num}</span></span>}
          right={<span style={pillStyle()}>{placedCount}/{total}</span>} />}
        banner={state.done ? (
          <div role="status" style={{ padding: '12px', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ fontSize: '16px', fontWeight: 800 }}>{t('Grid complete', 'Grille terminée')}</div>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '13px' }}>
              {[[C.green, counts.g, t('first time', 'du premier coup')], [C.orange, counts.o, t('2nd try or hint', '2e essai ou indice')], [C.red, counts.r, t('more tries', 'plus d’essais')]].map(([col, n, l]) => (
                <span key={l} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '12px', height: '12px', borderRadius: '3px', backgroundColor: col }} /><b>{n}</b> {l}
                </span>
              ))}
            </div>
            <p style={{ margin: 0, fontSize: '12px', color: 'rgba(255,255,255,0.65)' }}>{state.late ? t('A grid from the archive: it does not count in the streak.', 'Grille des archives : elle ne compte pas dans la série.') : t('A new grid tomorrow at midnight (Zurich time).', 'Nouvelle grille demain à minuit (heure de Zurich).')}</p>
            {!state.late && <DailyNudge dark />}
          </div>
        ) : (
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '12px', color: 'rgba(255,255,255,0.65)' }}>
            {[[C.green, t('first time', 'du premier coup')], [C.orange, t('2nd try or hint', '2e essai ou indice')], [C.red, t('more tries', 'plus d’essais')]].map(([col, l]) => (
              <span key={l} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><span style={{ width: '10px', height: '10px', borderRadius: '3px', backgroundColor: col }} />{l}</span>
            ))}
          </div>
        )}
        footer={state.done ? (
          <>
            <button type="button" className="kf-gs-btn" onClick={share} style={{ ...bigBtnStyle('primary'), flex: 1, width: 'auto', backgroundColor: C.gold, color: '#3A2A05' }}>
              <GameIcon name="upload" size={18} color="#3A2A05" />{copied ? t('Copied', 'Copié') : t('Share', 'Partager')}
            </button>
            <Link prefetch={false} href={`/${locale}/games/flagcross`} className="kf-gs-btn" style={{ ...bigBtnStyle('ghostDark'), flex: 1, width: 'auto', textDecoration: 'none' }}>
              {t('Play more grids', 'Jouer d’autres grilles')}
            </Link>
          </>
        ) : (
          <>
            <button type="button" className="kf-gs-btn" disabled={!selected || hintsLeft <= 0 || !!state.placed[selected]}
              onClick={() => { takeHint(); setPickerOpen(true) }}
              style={{ ...bigBtnStyle('ghostDark'), flex: 1, width: 'auto', opacity: (!selected || hintsLeft <= 0 || state.placed[selected]) ? 0.5 : 1 }}>
              <GameIcon name="bulb" size={18} color="#FFFFFF" />{t(`Hint (${hintsLeft} left)`, `Indice (${hintsLeft} restant${hintsLeft > 1 ? 's' : ''})`)}
            </button>
            <HowToPlayButton dark onClick={() => setHowOpen(true)} label={t('How to play', 'Comment jouer')} />
          </>
        )} />
      <FlagPicker key={selected || 'none'} open={pickerOpen && !state.done} onClose={() => setPickerOpen(false)} onPick={place}
        rules={rules} countries={countries} used={used} locale={locale} nameOf={nameOf}
        message={message && tries >= REVEAL_AFTER ? `${message} ${t('You can also reveal the answer below.', 'Tu peux aussi voir la réponse plus bas.')}` : message}
        hint={selected ? state.hintText[selected] : null} onHint={hintsLeft > 0 ? takeHint : (tries >= REVEAL_AFTER ? reveal : null)}
        hintLabel={hintsLeft > 0 ? t(`Use (${hintsLeft})`, `Utiliser (${hintsLeft})`) : t('Reveal', 'Voir')} />
      {pickerOpen && !state.done && tries >= REVEAL_AFTER && hintsLeft > 0 && (
        <button type="button" onClick={reveal}
          style={{ position: 'fixed', zIndex: 950, left: '50%', transform: 'translateX(-50%)', top: '12px', minHeight: '44px', padding: '0 16px', borderRadius: '9999px', border: 'none', backgroundColor: C.red, color: '#FFFFFF', fontWeight: 700, fontSize: '14px', cursor: 'pointer', fontFamily: 'inherit', boxShadow: '0 4px 16px rgba(0,0,0,0.25)' }}>
          {t('Reveal this box (red)', 'Voir la réponse de cette case (rouge)')}
        </button>
      )}
      <HowToPlay open={howOpen} onClose={() => setHowOpen(false)} title={t('How to play the Daily Flag Crossword', 'Comment jouer aux Drapeaux croisés du jour')}
        steps={flagCrossSteps(locale, 'daily')} closeLabel={t('Got it', 'C’est parti')} />
    </>
  )
}
