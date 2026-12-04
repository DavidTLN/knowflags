'use client'

// FlagCross, mode classique : des mots croisés de drapeaux, sans fin.
// 3 cœurs pour toute la partie ; une grille terminée donne un bonus et une nouvelle grille.
// Points : 50 par case, 150 par case croisée (moitié avec un indice) ; grille : 300 + 100 par cœur.
// Le score part au classement (game_scores_log, jeu « flagcross »).

import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocale } from 'next-intl'
import Link from 'next/link'
import { createClient } from '@/lib/supabase-client'
import { trackGameStart, trackGameComplete } from '@/lib/trackGame'
import PageLoader from '@/components/PageLoader'
import GameIcon from '@/components/games/GameIcon'
import GuestSaveCTA from '@/components/games/GuestSaveCTA'
import HowToPlay, { useHowToPlay, HowToPlayButton } from '@/components/games/HowToPlay'
import { GameSetup, SetupSection, RulesList, GameOver, PlayBar, Hearts, pillStyle, bigBtnStyle, GC } from '@/components/games/GameSetup'
import FlagCrossLayout from '@/components/games/flagcross/Flag CrossLayout'
import { FlagPicker, wordOf, hintText, C } from '@/components/games/flagcross/Flag CrossUI'
import useFlagCrossData from '@/components/games/flagcross/useFlag CrossData'
import { flagCrossSteps } from '@/components/games/flagcross/howto'
import { generatePuzzle, failedRules, cellCandidates, isCrossing, criterionLabel } from '@/lib/flagCross'

const GAME_KEY = 'flagcross'
const MAX_LIVES = 3
const HINTS_PER_GRID = 2
const PTS_CELL = 50, PTS_CROSS = 150, GRID_BONUS = 300, LIFE_BONUS = 100

export default function FlagCrossGame() {
  const locale = useLocale()
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const nf = (n) => Number(n).toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')
  const { countries, user } = useFlagCrossData()
  const byIso = useMemo(() => Object.fromEntries((countries || []).map(c => [c.iso_code, c])), [countries])
  const nameOf = (iso) => { const c = byIso[iso]; return c ? ((locale === 'fr' ? c.name_fr : c.name_en) || c.name_en) : iso }

  const [howOpen, setHowOpen] = useHowToPlay('kf-howto-flagcross')
  const [phase, setPhase] = useState('setup')           // setup | playing | gridDone | gameover
  const [puzzle, setPuzzle] = useState(null)
  const [placed, setPlaced] = useState({})              // cellKey → { iso, name, hint }
  const [selected, setSelected] = useState(null)
  const [activeWord, setActiveWord] = useState(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [hintFor, setHintFor] = useState({})            // cellKey → texte
  const [lives, setLives] = useState(MAX_LIVES)
  const [hints, setHints] = useState(HINTS_PER_GRID)
  const [score, setScore] = useState(0)
  const [grids, setGrids] = useState(0)
  const [cellsFound, setCellsFound] = useState(0)
  const [mistakes, setMistakes] = useState([])          // [{ iso, rules }]
  const [startedAt, setStartedAt] = useState(0)
  const savedRef = useRef(false)

  function newGrid() {
    const p = generatePuzzle(countries, (Math.random() * 2 ** 32) >>> 0)
    setPuzzle(p); setPlaced({}); setSelected(null); setActiveWord(null); setHintFor({}); setHints(HINTS_PER_GRID)
    setPickerOpen(false); setMessage('')
    setPhase('playing')
  }
  function start() {
    if (!countries?.length) return
    trackGameStart('flagcross', () => ({ modeKey: GAME_KEY }))
    savedRef.current = false
    setLives(MAX_LIVES); setScore(0); setGrids(0); setCellsFound(0); setMistakes([]); setStartedAt(Date.now())
    newGrid()
  }

  const used = useMemo(() => new Set(Object.values(placed).map(p => p.iso)), [placed])

  function onCell(k) {
    if (phase !== 'playing') return
    if (selected === k && (puzzle.cells[k] || []).length > 1) {
      const other = puzzle.cells[k].find(w => w !== activeWord)
      setActiveWord(other)
    } else {
      setSelected(k); setActiveWord(wordOf(puzzle, k, activeWord))
    }
    if (!placed[k]) { setMessage(''); setPickerOpen(true) }
  }
  function onWord(wi) {
    if (phase !== 'playing') return
    const k = puzzle.words[wi].cells.find(c => !placed[c]) || puzzle.words[wi].cells[0]
    setSelected(k); setActiveWord(wi)
  }

  function place(iso) {
    const k = selected
    const c = byIso[iso]
    if (!k || !c || used.has(iso)) return
    const failed = failedRules(puzzle, k, c)
    if (failed.length) {
      const nl = lives - 1
      setLives(nl)
      setMistakes(m => [...m, { iso, rules: failed }])
      setMessage(t(`${nameOf(iso)} does not match: ${failed.map(id => criterionLabel(id, locale)).join(', ')}. One heart lost.`,
        `${nameOf(iso)} ne respecte pas : ${failed.map(id => criterionLabel(id, locale)).join(', ')}. Un cœur perdu.`))
      if (nl <= 0) { setPickerOpen(false); setPhase('gameover') }
      return
    }
    const hinted = !!hintFor[k]
    const pts = Math.round((isCrossing(puzzle, k) ? PTS_CROSS : PTS_CELL) * (hinted ? 0.5 : 1))
    const next = { ...placed, [k]: { iso, name: nameOf(iso), hint: hinted } }
    setPlaced(next); setScore(s => s + pts); setCellsFound(n => n + 1)
    setPickerOpen(false); setMessage('')
    if (Object.keys(puzzle.cells).every(key => next[key])) {
      setScore(s => s + GRID_BONUS + LIFE_BONUS * lives)
      setGrids(g => g + 1)
      setPhase('gridDone')
      return
    }
    // case suivante : la prochaine case vide du mot actif
    const w = puzzle.words[activeWord]
    const nk = w?.cells.find(key => !next[key])
    if (nk) setSelected(nk)
  }

  function takeHint() {
    const k = selected
    if (!k || hints <= 0 || hintFor[k]) return
    const sol = puzzle.solution[k]
    const cand = sol && !used.has(sol) ? byIso[sol] : cellCandidates(puzzle, k, countries, used)[0]
    setHintFor(h => ({ ...h, [k]: hintText(cand, locale) }))
    setHints(n => n - 1)
  }

  // Fin de partie : suivi + enregistrement (membre)
  useEffect(() => {
    if (phase !== 'gameover') return
    trackGameComplete('flagcross', () => ({ score, correct: cellsFound, questionCount: cellsFound + mistakes.length, bestStreak: grids }))
    if (savedRef.current || !user || score <= 0) return
    savedRef.current = true
    const sb = createClient()
    const duration = Math.round((Date.now() - startedAt) / 1000)
    ;(async () => {
      try {
        await sb.from('game_scores_log').insert({ user_id: user.id, game: GAME_KEY, score, played_at: new Date().toISOString(), details: { grids, cells: cellsFound, mistakes: mistakes.length } })
        const { data: gs } = await sb.from('game_scores').select('best_streak').eq('user_id', user.id).eq('mode', GAME_KEY).maybeSingle()
        await sb.from('game_scores').upsert({ user_id: user.id, mode: GAME_KEY, best_streak: Math.max(gs?.best_streak ?? 0, score), updated_at: new Date().toISOString() }, { onConflict: 'user_id,mode' })
        const { data: ps } = await sb.from('player_stats').select('*').eq('user_id', user.id).eq('game', GAME_KEY).maybeSingle()
        const row = {
          streak_current: grids, streak_best: Math.max(ps?.streak_best || 0, grids),
          flags_found: (ps?.flags_found || 0) + cellsFound, total_guesses: (ps?.total_guesses || 0) + cellsFound + mistakes.length,
          games_played: (ps?.games_played || 0) + 1, total_score: (ps?.total_score || 0) + score,
          longest_game: Math.max(ps?.longest_game || 0, duration), updated_at: new Date().toISOString(),
        }
        if (ps) await sb.from('player_stats').update(row).eq('id', ps.id)
        else await sb.from('player_stats').insert({ user_id: user.id, game: GAME_KEY, ...row })
      } catch (e) { console.error('Flag Cross save:', e?.message) }
    })()
  }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps

  const title = 'Flag Cross'
  const how = <HowToPlay open={howOpen} onClose={() => setHowOpen(false)} title={t('How to play Flag Cross', 'Comment jouer à Flag Cross')} steps={flagCrossSteps(locale, 'classic')} closeLabel={t('Got it', 'C’est parti')} />

  if (!countries) return <PageLoader label={t('Loading...', 'Chargement...')} />

  // ═══════════ RÉGLAGES ═══════════
  if (phase === 'setup') {
    return (
      <>
        <GameSetup locale={locale} title={title} onPlay={start}
          description={t('A crossword made of flags. Every flag must match its clues, crossings match two.', 'Des mots croisés de drapeaux. Chaque drapeau respecte sa définition, les cases croisées en respectent deux.')}
          secondary={
            <Link prefetch={false} href={`/${locale}/games/flagcross/daily`} className="kf-gs-btn" style={{ ...bigBtnStyle('secondary'), textDecoration: 'none' }}>
              <GameIcon name="calendar" size={18} color={GC.navy} />{t('Daily Flag Crossword', 'Drapeaux croisés du jour')}
            </Link>
          }>
          <SetupSection label={t('Rules', 'Règles')} right={<HowToPlayButton onClick={() => setHowOpen(true)} label={t('How to play', 'Comment jouer')} />}>
            <RulesList items={[
              t('Tap a box, search a country: it must match the clue.', 'Touche une case, cherche un pays : il doit respecter la définition.'),
              t('Gold dot: a crossing, two clues to match, worth 3 times more.', 'Point doré : case croisée, deux définitions à respecter, elle vaut 3 fois plus.'),
              t('3 hearts for the whole run, 2 hints per grid.', '3 cœurs pour toute la partie, 2 indices par grille.'),
              t('Finish a grid: bonus and a new grid, endless.', 'Grille terminée : bonus et nouvelle grille, sans fin.'),
            ]} />
          </SetupSection>
        </GameSetup>
        {how}
      </>
    )
  }

  // ═══════════ FIN DE PARTIE ═══════════
  if (phase === 'gameover') {
    return (
      <>
        <GameOver locale={locale} title={title} headline={`${nf(score)} pts`}
          subline={t(`${grids} grid${grids === 1 ? '' : 's'} completed`, `${grids} grille${grids > 1 ? 's' : ''} terminée${grids > 1 ? 's' : ''}`)}
          stats={[[grids, t('grids', 'grilles')], [cellsFound, t('flags placed', 'drapeaux placés')], [mistakes.length, t('mistakes', 'erreurs')]]}
          cta={<GuestSaveCTA user={user} locale={locale} game={GAME_KEY} mode={GAME_KEY} score={score} bestStreak={grids} correct={cellsFound} played={cellsFound + mistakes.length} label={title} compact />}
          onPlayAgain={start} onSettings={() => setPhase('setup')}
          history={mistakes.length ? mistakes.map((m, i) => (
            <li key={i} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '7px 0', borderTop: i ? `1px solid ${GC.borderSolid}` : 'none' }}>
              <img src={`https://flagcdn.com/w80/${m.iso}.png`} alt="" style={{ width: '33px', height: '22px', objectFit: 'cover', borderRadius: '3px', border: `1px solid ${GC.borderSolid}` }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '13px', fontWeight: 700, color: GC.navy }}>{nameOf(m.iso)}</div>
                <div style={{ fontSize: '11px', color: GC.red }}>{t('Not: ', 'Pas : ')}{m.rules.map(id => criterionLabel(id, locale)).join(', ')}</div>
              </div>
            </li>
          )) : null}
          historyLabel={t('Your mistakes', 'Tes erreurs')} />
        {how}
      </>
    )
  }

  // ═══════════ PARTIE ═══════════
  const rules = selected ? (puzzle.cells[selected] || []).map(wi => ({ key: wi, label: `${puzzle.words[wi].num} ${puzzle.words[wi].dir === 'a' ? '→' : '↓'} ${criterionLabel(puzzle.words[wi].crit, locale)}` })) : []
  const gridDone = phase === 'gridDone'
  const filled = Object.keys(placed).length, total = Object.keys(puzzle.cells).length
  return (
    <>
      <FlagCrossLayout locale={locale} puzzle={puzzle} placed={placed} selected={gridDone ? null : selected} activeWord={gridDone ? null : activeWord}
        onCell={onCell} onWord={onWord}
        bar={<PlayBar locale={locale} onQuit={() => setPhase(score > 0 ? 'gameover' : 'setup')}
          center={<span aria-label={t(`${lives} hearts left`, `${lives} cœurs restants`)}><Hearts lives={lives} /></span>}
          right={<><span style={pillStyle()}>{filled}/{total}</span><span style={{ ...pillStyle(), color: C.gold }}>{nf(score)} pts</span></>} />}
        banner={gridDone ? (
          <div role="status" style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '12px', backgroundColor: 'rgba(244,180,0,0.16)' }}>
            <GameIcon name="trophy" size={22} color={C.gold} />
            <span style={{ flex: 1, fontSize: '14px', fontWeight: 700 }}>{t('Grid complete', 'Grille terminée')} +{nf(GRID_BONUS + LIFE_BONUS * lives)}</span>
          </div>
        ) : null}
        footer={gridDone ? (
          <button type="button" className="kf-gs-btn" onClick={newGrid} autoFocus style={{ ...bigBtnStyle('primary'), backgroundColor: C.gold, color: '#3A2A05' }}>
            {t('Next grid', 'Grille suivante')}
          </button>
        ) : (
          <>
            <button type="button" className="kf-gs-btn" disabled={!selected || hints <= 0 || !!placed[selected]} onClick={() => { takeHint(); if (selected && !placed[selected]) setPickerOpen(true) }}
              style={{ ...bigBtnStyle('ghostDark'), flex: 1, width: 'auto', opacity: (!selected || hints <= 0) ? 0.5 : 1 }}>
              <GameIcon name="bulb" size={18} color="#FFFFFF" />{t(`Hint (${hints} left)`, `Indice (${hints} restant${hints > 1 ? 's' : ''})`)}
            </button>
            <HowToPlayButton dark onClick={() => setHowOpen(true)} label={t('How to play', 'Comment jouer')} />
          </>
        )} />
      <FlagPicker key={selected || 'none'} open={pickerOpen && phase === 'playing'} onClose={() => setPickerOpen(false)} onPick={place}
        rules={rules} countries={countries} used={used} locale={locale} nameOf={nameOf} message={message}
        hint={selected ? hintFor[selected] : null} onHint={hints > 0 ? takeHint : null}
        hintLabel={t(`Use (${hints})`, `Utiliser (${hints})`)} />
      {how}
    </>
  )
}
