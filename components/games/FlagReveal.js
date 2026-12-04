'use client'

import { useState, useEffect, useRef } from 'react'
import GameIcon from '@/components/games/GameIcon'
import { useTranslations, useLocale } from 'next-intl'
import { createClient } from '@/lib/supabase-client'
import { trackGameStart, trackGameComplete } from '@/lib/trackGame'
import PageLoader from '@/components/PageLoader'
import GuestSaveCTA from '@/components/games/GuestSaveCTA'
import { analyseFlag, compareFlags } from '@/lib/flagColors'
import { GameSetup, SetupSection, ModeCards, RulesList, GameOver, HistoryRow, PlayBar, Hearts, pillStyle, GC, GAME_CSS } from '@/components/games/GameSetup'

function normalize(str) {
  return str.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

const GUESS_POINTS = { 1: 100, 2: 75, 3: 50, 4: 35, 5: 20 }
const STREAK_MULTIPLIER = (streak) => {
  if (streak >= 20) return 3
  if (streak >= 10) return 2
  if (streak >= 5)  return 1.5
  return 1
}

function formatTime(secs) {
  const m = Math.floor(secs / 60).toString().padStart(2, '0')
  const s = (secs % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

const MAX_GUESSES = 5
const MAX_LIVES = 3
const TILE_SIZE = 20
const CANVAS_W = 480
const CANVAS_H = 320

// Colours the guess shares with the hidden flag, drawn in the hidden flag's shade
function Swatches({ colors }) {
  if (!colors || colors.length === 0) return null
  return (
    <span style={{ display: 'inline-flex', gap: '3px', flexShrink: 0 }} title={colors.map(c => c.family).join(', ')}>
      {colors.slice(0, 5).map(c => (
        <span key={c.family} style={{ width: '10px', height: '10px', borderRadius: '9999px', backgroundColor: c.hex, boxShadow: 'inset 0 0 0 1px rgba(14,23,38,0.25)' }} />
      ))}
    </span>
  )
}

export default function FlagReveal() {
  const t = useTranslations('game')
  const locale = useLocale()

  const canvasRef = useRef(null)
  const imgRef = useRef(null)
  const targetColorsRef = useRef(null)
  const inputRef = useRef(null)

  const [target, setTarget] = useState(null)
  const [guesses, setGuesses] = useState([])
  const [input, setInput] = useState('')
  const [streak, setStreak] = useState(0)
  const [lives, setLives] = useState(MAX_LIVES)
  const [gameState, setGameState] = useState('playing')
  const [revealedTiles, setRevealedTiles] = useState(new Set())
  const [howToPlayOpen, setHowToPlayOpen] = useState(false)
  const [difficulty, setDifficulty] = useState(null)
  const [pendingDiff, setPendingDiff] = useState('normal')
  const [suggestions, setSuggestions] = useState([])
  const [activeIdx, setActiveIdx] = useState(0)
  const activeIdxRef = useRef(0)
  const suggestionsRef = useRef([])
  const [imageLoaded, setImageLoaded] = useState(false)
  const [isMobile, setIsMobile] = useState(true)
  const [user, setUser] = useState(null)
  const [myStats, setMyStats] = useState(null)
  const [leaderboard, setLeaderboard] = useState([])
  const [flags, setFlags] = useState([])
  const [countriesLoading, setCountriesLoading] = useState(true)
  const [allFacts, setAllFacts] = useState({})
  const [revealFact, setRevealFact] = useState(null)
  const [score, setScore] = useState(0)
  const [lastPts, setLastPts] = useState(null)
  const [elapsed, setElapsed] = useState(0)
  const [showQuitConfirm, setShowQuitConfirm] = useState(false)
  // history for game over screen
  const [gameHistory, setGameHistory] = useState([]) // [{flag, won, guessCount}]
  const scoreRef  = useRef(0)
  const timerRef2 = useRef(null)
  const sessionStart = useRef(null)

  useEffect(() => {
    const timeout = setTimeout(() => setCountriesLoading(false), 8000)
    const supabase = createClient()
    Promise.all([
      supabase.from('countries').select('iso_code, name_en, name_fr').order('name_en'),
      supabase.from('country_facts').select('country_code, fact_en, fact_fr, category'),
    ]).then(([{ data, error }, { data: factsData }]) => {
      clearTimeout(timeout)
      if (data && data.length > 0) setFlags(data.map(c => ({ code: c.iso_code, en: c.name_en, fr: c.name_fr })))
      if (factsData) {
        const idx = {}
        for (const f of factsData) {
          if (!idx[f.country_code]) idx[f.country_code] = []
          idx[f.country_code].push(f)
        }
        setAllFacts(idx)
      }
      setCountriesLoading(false)
    }).catch(() => setCountriesLoading(false))
    return () => clearTimeout(timeout)
  }, [])

  const getName = (flag) => flag ? (locale === 'fr' ? flag.fr : flag.en) : ''

  useEffect(() => {
    if (!document.getElementById('flagreveal-anim')) {
      const style = document.createElement('style')
      style.id = 'flagreveal-anim'
      style.textContent = '@keyframes floatUp { 0% { opacity:1; transform:translateX(-50%) translateY(0); } 100% { opacity:0; transform:translateX(-50%) translateY(-28px); } }'
      document.head.appendChild(style)
    }
  }, [])

  useEffect(() => {
    function check() { setIsMobile(window.innerWidth < 768) }
    check(); window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])


  async function loadStats(userId) {
    const supabase = createClient()
    const { data } = await supabase.from('player_stats').select('streak_current, streak_best, flags_found, games_played').eq('user_id', userId).eq('game', 'flag-reveal').single()
    if (data) setMyStats(data)
  }

  async function loadLeaderboard() {
    const supabase = createClient()
    const { data } = await supabase.from('player_stats').select('user_id, streak_best, flags_found, profiles(username)').eq('game', 'flag-reveal').order('streak_best', { ascending: false }).limit(5)
    if (data) setLeaderboard(data)
  }

  async function saveStats(won, newStreak) {
    if (!user) return
    const supabase = createClient()
    const { data: existing } = await supabase.from('player_stats').select('*').eq('user_id', user.id).eq('game', 'flag-reveal').single()
    if (existing) {
      await supabase.from('player_stats').update({
        game: 'flag-reveal', streak_current: won ? newStreak : 0,
        streak_best: Math.max(existing.streak_best || 0, newStreak),
        flags_found: won ? (existing.flags_found || 0) + 1 : existing.flags_found,
        games_played: (existing.games_played || 0) + 1,
        longest_game: Math.max(existing.longest_game || 0, elapsed),
        updated_at: new Date().toISOString(),
      }).eq('user_id', user.id).eq('game', 'flag-reveal')
    } else {
      await supabase.from('player_stats').insert({
        user_id: user.id, game: 'flag-reveal',
        streak_current: won ? newStreak : 0, streak_best: won ? newStreak : 0,
        flags_found: won ? 1 : 0, games_played: 1, longest_game: elapsed,
      })
    }
    loadStats(user.id); loadLeaderboard()
  }

  async function saveScore(finalScore) {
    if (!user || finalScore === 0) return
    const supabase = createClient()
    const { data: existing } = await supabase.from('game_scores').select('best_streak, best_duration').eq('user_id', user.id).eq('mode', 'flag_reveal').single()
    await supabase.from('game_scores').upsert({
      user_id: user.id, mode: 'flag_reveal',
      best_streak: Math.max(existing?.best_streak ?? 0, finalScore),
      best_duration: Math.max(existing?.best_duration ?? 0, elapsed),
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id,mode' })
  }

  async function logScore(s) {
    trackGameComplete('flag-reveal', () => ({ score: s }))
    if (!s || s <= 0) return
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await supabase.from('game_scores_log').insert({ user_id: user.id, game: 'flag-reveal', score: s, played_at: new Date().toISOString() })
    } catch (e) { console.error('logScore error:', e) }
  }

  // ── endGame: save + go to game over screen ────────────────────────────────
  async function endGame() {
    stopSessionTimer()
    await saveScore(scoreRef.current)
    await logScore(scoreRef.current)
    await saveStats(false, 0)
    setGameState('gameover')
  }

  function giveUpFlag() {
    revealAll()
    const newLives = lives - 1
    setLives(newLives)
    setStreak(0)
    if (newLives <= 0) { endGame() }
    else { setGameState('lost'); saveStats(false, 0) }
  }



  function startSessionTimer() {
    clearInterval(timerRef2.current)
    // eslint-disable-next-line react-hooks/purity -- runs in an event handler or timer, not during render
    sessionStart.current = Date.now()
    timerRef2.current = setInterval(() => setElapsed(Math.floor((Date.now() - sessionStart.current) / 1000)), 1000)
  }
  function stopSessionTimer() { clearInterval(timerRef2.current) }

  function startNewFlag() {
    const random = flags[Math.floor(Math.random() * flags.length)]
    setTarget(random); setRevealFact(null); setGuesses([]); setInput('')
    setRevealedTiles(new Set()); setGameState('playing'); setImageLoaded(false)
    setSuggestions([]); setActiveIdx(0)
    setTimeout(() => inputRef.current?.focus(), 150)
  }

  useEffect(() => {
    if (!target) return
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.src = 'https://flagcdn.com/w640/' + target.code + '.png'
    img.onload = () => { imgRef.current = img; setImageLoaded(true) }
  }, [target])

  function drawCanvas() {
    const canvas = canvasRef.current
    if (!canvas || !imgRef.current) return
    const ctx = canvas.getContext('2d')
    const W = CANVAS_W; const H = CANVAS_H
    const cols = Math.floor(W / TILE_SIZE); const rows = Math.floor(H / TILE_SIZE)
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#1a1a1a'; ctx.fillRect(0, 0, W, H)
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * TILE_SIZE; const y = r * TILE_SIZE
        if (revealedTiles.has(r + '-' + c)) {
          ctx.drawImage(imgRef.current, (x/W)*imgRef.current.naturalWidth, (y/H)*imgRef.current.naturalHeight, (TILE_SIZE/W)*imgRef.current.naturalWidth, (TILE_SIZE/H)*imgRef.current.naturalHeight, x, y, TILE_SIZE, TILE_SIZE)
        } else {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#c8c4bc' : '#bab6ae'
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE)
        }
      }
    }
  }

  // Colour families compared position by position (lib/flagColors.js): shades of
  // the same colour count, e.g. the navy of France against the light blue of Somalia.
  function flagPixels(img) {
    const c = document.createElement('canvas'); c.width = CANVAS_W; c.height = CANVAS_H
    const ctx = c.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H)
    return ctx.getImageData(0, 0, CANVAS_W, CANVAS_H).data
  }

  function computeSimilarity(guessCode) {
    return new Promise((resolve) => {
      const fail = () => resolve({ newRevealed: new Set(revealedTiles), pct: 0, shared: [] })
      try {
        if (!targetColorsRef.current || targetColorsRef.current.code !== target.code) {
          targetColorsRef.current = { code: target.code, ...analyseFlag(flagPixels(imgRef.current), CANVAS_W, CANVAS_H) }
        }
      } catch { fail(); return }
      const gImg = new Image(); gImg.crossOrigin = 'anonymous'
      gImg.onerror = fail
      gImg.onload = () => {
        try {
          const guess = analyseFlag(flagPixels(gImg), CANVAS_W, CANVAS_H)
          const { tiles, pct, shared } = compareFlags(targetColorsRef.current, guess, CANVAS_W, CANVAS_H, TILE_SIZE)
          const newRevealed = new Set(revealedTiles)
          tiles.forEach(k => newRevealed.add(k))
          resolve({ newRevealed, pct, shared })
        } catch { fail() }
      }
      gImg.src = 'https://flagcdn.com/w640/' + guessCode + '.png'
    })
  }

  function revealAll() {
    const all = new Set()
    for (let r = 0; r < Math.floor(CANVAS_H/TILE_SIZE); r++)
      for (let c = 0; c < Math.floor(CANVAS_W/TILE_SIZE); c++)
        all.add(r+'-'+c)
    setRevealedTiles(all)
  }

  function handleInputChange(val) {
    setInput(val)
    if (val.length < 2) { setSuggestions([]); suggestionsRef.current = []; setActiveIdx(0); activeIdxRef.current = 0; return }
    const filtered = flags.filter(f => normalize(getName(f)).includes(normalize(val)) && !guesses.find(g => g.code === f.code)).slice(0, 6)
    setSuggestions(filtered); suggestionsRef.current = filtered; setActiveIdx(0); activeIdxRef.current = 0
  }

  function handleKeyDown(e) {
    if (suggestionsRef.current.length === 0) return
    if (e.key === 'ArrowDown') { e.preventDefault(); const next = Math.min(activeIdxRef.current+1, suggestionsRef.current.length-1); activeIdxRef.current = next; setActiveIdx(next) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); const prev = Math.max(activeIdxRef.current-1, 0); activeIdxRef.current = prev; setActiveIdx(prev) }
    else if (e.key === 'Enter') { e.preventDefault(); const flag = suggestionsRef.current[activeIdxRef.current]; if (flag) handleGuess(flag) }
  }

  async function handleGuess(flag) {
    if (gameState !== 'playing') return
    setSuggestions([]); setInput(''); setActiveIdx(0)
    const isCorrect = flag.code === target.code
    const { newRevealed, pct, shared } = await computeSimilarity(flag.code)
    const newGuesses = [...guesses, { ...flag, correct: isCorrect, similarity: isCorrect ? 100 : pct, shared: isCorrect ? [] : shared }]
    setGuesses(newGuesses)
    if (isCorrect) {
      revealAll()
      const newStreak = streak + 1; setStreak(newStreak); setGameState('won')
      const targetFacts = allFacts[target.code]
      // eslint-disable-next-line react-hooks/purity -- runs in an event handler or timer, not during render
      if (targetFacts && targetFacts.length > 0) setRevealFact(targetFacts[Math.floor(Math.random()*targetFacts.length)])
      if (difficulty !== 'easy') {
        const basePts = GUESS_POINTS[newGuesses.length] ?? 10
        const pts = Math.round(basePts * STREAK_MULTIPLIER(newStreak))
        const newScore = scoreRef.current + pts; scoreRef.current = newScore; setScore(newScore)
        setLastPts(pts); setTimeout(() => setLastPts(null), 1500)
      }
      setGameHistory(h => [...h, { flag: target, won: true, guessCount: newGuesses.length }])
      await saveStats(true, newStreak)
    } else {
      setRevealedTiles(newRevealed)
      if (newGuesses.length >= MAX_GUESSES) {
        revealAll()
        const newLives = lives - 1; setLives(newLives); setStreak(0)
        setGameHistory(h => [...h, { flag: target, won: false, guessCount: MAX_GUESSES }])
        if (newLives <= 0) { endGame() }
        else {
          const targetFacts = allFacts[target.code]
          // eslint-disable-next-line react-hooks/purity -- runs in an event handler or timer, not during render
          if (targetFacts && targetFacts.length > 0) setRevealFact(targetFacts[Math.floor(Math.random()*targetFacts.length)])
          setGameState('lost'); await saveStats(false, 0)
        }
      }
    }
  }

  const emptyRows = Math.max(0, MAX_GUESSES - guesses.length)

  const canvasBlock = (
    <div style={{ position: 'relative', lineHeight: 0, ...(isMobile ? { flex: 1, minHeight: 0 } : { width: '100%', aspectRatio: '3 / 2' }) }}>
      <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H}
        style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', borderRadius: '10px', backgroundColor: 'transparent' }} />
      {gameState !== 'playing' && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: '10px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', textAlign: 'center' }}>
            <span style={{ width: '52px', height: '52px', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: gameState === 'won' ? GC.green : GC.red }}><GameIcon name={gameState === 'won' ? 'check' : 'close'} size={28} color="white" strokeWidth={2.6} /></span>
            <div style={{ fontSize: '24px', fontWeight: '800', color: 'white', lineHeight: 1.2 }}>
              {gameState === 'gameover' ? t('gameOver') : getName(target)}
            </div>
            {(gameState === 'lost' || gameState === 'gameover') && (
              <div style={{ fontSize: '15px', color: '#F6F7F9', lineHeight: 1.2 }}>{t('itWas')} {getName(target)}</div>
            )}
          </div>
        </div>
      )}
    </div>
  )

  const isDone = gameState === 'won' || gameState === 'lost' || gameState === 'gameover'

  const factBlock = revealFact && isDone && gameState !== 'gameover' ? (
    <div style={{ backgroundColor: '#FFF8E7', border: '1px solid #FDE68A', borderRadius: '12px', padding: '12px 14px', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
      <GameIcon name="bulb" size={16} color="#F4B400" style={{ flexShrink: 0, marginTop: '1px' }} />
      <div>
        <div style={{ fontSize: '10px', fontWeight: '800', color: '#7A4B00', textTransform: 'uppercase', letterSpacing: '0.7px', marginBottom: '4px' }}>
          {locale === 'fr' ? 'Le saviez-vous ?' : 'Did you know?'}
        </div>
        <div style={{ fontSize: '13px', color: '#78350F', lineHeight: 1.6 }}>
          {locale === 'fr' ? revealFact.fact_fr : revealFact.fact_en}
        </div>
      </div>
    </div>
  ) : null

  const actionButton = (
    <button
      onClick={isDone ? (gameState === 'gameover' ? () => { setLives(MAX_LIVES); setStreak(0); scoreRef.current = 0; setScore(0); setElapsed(0); setGameHistory([]); setDifficulty(null) } : startNewFlag) : undefined}
      disabled={!isDone}
      style={{ width: '100%', padding: '13px', backgroundColor: isDone ? (gameState === 'won' ? '#426A5A' : gameState === 'gameover' ? '#A9B4C6' : '#0E1726') : '#E3E7ED', color: isDone ? 'white' : '#A0998F', border: 'none', borderRadius: '10px', fontSize: '15px', fontWeight: '700', cursor: isDone ? 'pointer' : 'not-allowed', transition: 'all 0.3s' }}>
      {gameState === 'gameover' ? t('playAgain') : isDone ? t('nextFlag') : locale === 'fr' ? 'Drapeau suivant' : 'Next flag'}
    </button>
  )

  // Effects sit after the functions they call (react-hooks lint)
  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      if (session?.user) loadStats(session.user.id)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null)
      if (session?.user) loadStats(session.user.id)
    })
    loadLeaderboard()
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!difficulty) return
    trackGameStart('flag-reveal', () => ({ difficulty, modeKey: 'flag_reveal' }))
    setGameHistory([])
    startNewFlag()
    startSessionTimer()
    return () => stopSessionTimer()
  }, [difficulty])

  useEffect(() => { if (imageLoaded) drawCanvas() }, [imageLoaded, revealedTiles])

  // ── LOADING ──────────────────────────────────────────────────────────────────
  if (countriesLoading) return <PageLoader label={locale === 'fr' ? 'Chargement des drapeaux…' : 'Loading flags…'} />

  // ── SETUP ────────────────────────────────────────────────────────────────────
  if (!difficulty) return (
    <GameSetup locale={locale} title={(locale === 'fr' ? 'Révèle le drapeau' : 'Reveal the flag')}
      description={locale === 'fr' ? 'Le drapeau est caché sous des tuiles. Chaque proposition révèle les couleurs en commun.' : 'The flag hides behind tiles. Each guess reveals the colours you got right.'}
      onPlay={() => setDifficulty(pendingDiff)}
      footnote={locale === 'fr' ? '100 pts au 1er essai, 75 au 2e, 50 au 3e | bonus de série' : '100 pts on the 1st guess, 75 on the 2nd, 50 on the 3rd | streak bonus'}>
      <RulesList items={[t('rules.1'), t('rules.3'), t('rules.4')]} />
      <SetupSection label={locale === 'fr' ? 'Mode' : 'Mode'}>
        <ModeCards value={pendingDiff} onChange={setPendingDiff} options={[
          { key: 'normal', icon: 'flag', label: 'Normal', desc: locale === 'fr' ? 'Noms seuls dans les suggestions, score compté' : 'Names only in suggestions, scored' },
          { key: 'easy', icon: 'target', label: locale === 'fr' ? 'Entraînement' : 'Training', desc: locale === 'fr' ? 'Drapeaux visibles dans les suggestions' : 'Flags shown in the suggestions' },
        ]} />
      </SetupSection>
    </GameSetup>
  )

  // ── GAME OVER SCREEN ─────────────────────────────────────────────────────────
  if (gameState === 'gameover') {
    const wonCount = gameHistory.filter(h => h.won).length
    const total    = gameHistory.length
    const bestRun  = gameHistory.reduce((a, h) => { const cur = h.won ? a.cur + 1 : 0; return { cur, best: Math.max(a.best, cur) } }, { cur: 0, best: 0 }).best
    const resetRun = () => { setLives(MAX_LIVES); setStreak(0); scoreRef.current = 0; setScore(0); setElapsed(0); setGameHistory([]) }
    return (
      <GameOver locale={locale} title={(locale === 'fr' ? 'Révèle le drapeau' : 'Reveal the flag')}
        headline={difficulty === 'easy' ? `${wonCount} / ${total}` : `${score.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')} pts`}
        subline={`${total} ${locale === 'fr' ? 'drapeaux' : 'flags'} | ${formatTime(elapsed)}`}
        stats={[
          [`${wonCount}/${total}`, locale === 'fr' ? 'trouvés' : 'found'],
          [bestRun, locale === 'fr' ? 'meilleure série' : 'best streak'],
          [formatTime(elapsed), locale === 'fr' ? 'temps' : 'time'],
        ]}
        cta={<GuestSaveCTA user={user} locale={locale} game="flag-reveal" mode="flag_reveal" score={score} bestStreak={bestRun} correct={wonCount} played={total} label={(locale === 'fr' ? 'Révèle le drapeau' : 'Reveal the flag')} compact />}
        onPlayAgain={() => { resetRun(); startNewFlag(); setGameState('playing'); startSessionTimer() }}
        onSettings={() => { resetRun(); setDifficulty(null) }}
        settingsLabel={locale === 'fr' ? 'Changer de mode' : 'Change mode'}
        history={gameHistory.length > 0 && gameHistory.map((h, i) => (
          <HistoryRow key={i} first={i === 0} img={`https://flagcdn.com/w80/${h.flag.code}.png`} name={getName(h.flag)} ok={h.won}
            detail={h.won ? `${locale === 'fr' ? 'Trouvé en' : 'Found in'} ${h.guessCount} ${locale === 'fr' ? 'essai(s)' : 'guess(es)'}` : (locale === 'fr' ? 'Non trouvé' : 'Not found')}
            detailTone={h.won ? GC.muted : GC.red} />
        ))} />
    )
  }

  // ── MOBILE PLAYING ────────────────────────────────────────────────────────────
  if (isMobile) {
    return (
      <div className="kf-gs" style={{ backgroundColor: GC.navy, position: 'relative' }}>

        <style>{GAME_CSS}</style>
        <PlayBar locale={locale} onQuit={() => setShowQuitConfirm(true)}
          center={<Hearts lives={lives} max={MAX_LIVES} label={locale === 'fr' ? `${lives} vies` : `${lives} lives`} />}
          right={<>
            <span style={pillStyle(false, streak > 0 ? GC.gold : GC.steel)}><GameIcon name="flame" filled size={13} />{streak}</span>
            <span style={{ ...pillStyle(false), position: 'relative' }}>
              {difficulty === 'easy' ? formatTime(elapsed) : `${score} pts`}
              {lastPts && <span style={{ position: 'absolute', top: '-14px', left: '50%', transform: 'translateX(-50%)', fontSize: '11px', fontWeight: 800, color: '#4ADE80', animation: 'floatUp 1.5s ease-out forwards', whiteSpace: 'nowrap', pointerEvents: 'none' }}>+{lastPts}</span>}
            </span>
          </>} />

        <div style={{ flex: '0 0 8px' }} />

        {/* Flag */}
        <div style={{ flex: 1, minHeight: 0, margin: '0 12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {canvasBlock}

          {/* Guess chips — just below the canvas */}
          <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', flexShrink: 0 }}>
            {guesses.map((g, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '5px 11px', borderRadius: '99px', backgroundColor: g.correct ? '#f0fdf4' : '#fff1f2', border: '1px solid '+(g.correct ? '#86efac' : '#fca5a5') }}>
                <img src={'https://flagcdn.com/w40/'+g.code+'.png'} width="26" height="17" style={{ borderRadius: '3px', objectFit: 'cover' }} />
                <span style={{ fontSize: '13px', fontWeight: '800', color: g.correct ? '#166534' : '#991b1b' }}>{g.similarity}%</span>
                <Swatches colors={g.shared} />
              </div>
            ))}
            {Array.from({ length: emptyRows }).map((_, i) => (
              <div key={'e'+i} style={{ width: '44px', height: '28px', borderRadius: '99px', backgroundColor: 'rgba(255,255,255,0.1)' }} />
            ))}
          </div>
        </div>

        {/* Bottom panel */}
        <div style={{ flexShrink: 0, backgroundColor: 'white', borderRadius: '20px 20px 0 0', padding: '8px 12px 10px', display: 'flex', flexDirection: 'column', gap: '6px', boxShadow: '0 -4px 20px rgba(0,0,0,0.08)' }}>

          {/* Current input display + suggestions */}
          <div style={{ position: 'relative' }}>
            {/* Typed word display */}
            <div style={{ padding: '9px 14px', borderRadius: '12px', border: '2px solid #E3E7ED', backgroundColor: gameState === 'playing' ? 'white' : '#F6F7F9', minHeight: '42px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '15px', fontWeight: '600', color: input ? '#0E1726' : '#B0A89E', letterSpacing: '0.5px' }}>
                {input || (gameState === 'playing' ? (locale === 'fr' ? 'Tape un pays…' : 'Type a country…') : '')}
              </span>
              {input.length > 0 && gameState === 'playing' && (
                <button onClick={() => { setInput(''); setSuggestions([]); suggestionsRef.current = [] }}
                  style={{ background: '#E3E7ED', border: 'none', borderRadius: '50%', width: '24px', height: '24px', cursor: 'pointer', color: '#566173', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><GameIcon name="close" size={13} color="#566173" /></button>
              )}
            </div>

            {/* Suggestions — above keyboard */}
            {suggestions.length > 0 && gameState === 'playing' && (
              <div style={{ position: 'absolute', bottom: '110%', left: 0, right: 0, backgroundColor: 'white', borderRadius: '12px', border: '1px solid #E3E7ED', boxShadow: '0 -8px 24px rgba(0,0,0,0.12)', overflow: 'hidden', zIndex: 20, marginBottom: '4px' }}>
                {suggestions.map((f, i) => (
                  <button key={f.code} onMouseDown={e => { e.preventDefault(); handleGuess(f) }}
                    style={{ width: '100%', padding: '11px 14px', textAlign: 'left', backgroundColor: i === activeIdx ? '#EBF0FF' : 'transparent', border: 'none', borderBottom: i < suggestions.length - 1 ? '1px solid #f0f0f0' : 'none', fontSize: '14px', fontWeight: '600', color: '#0E1726', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {difficulty === 'easy' && <img src={'https://flagcdn.com/w40/'+f.code+'.png'} width="26" height="17" style={{ borderRadius: '2px', objectFit: 'cover', flexShrink: 0 }} />}
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{getName(f)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* AZERTY / QWERTY keyboard */}
          {gameState === 'playing' && (() => {
            const isAzerty = locale === 'fr'
            const rows = isAzerty
              ? [
                  { keys: ['A','Z','E','R','T','Y','U','I','O','P'], offset: 0 },
                  { keys: ['Q','S','D','F','G','H','J','K','L','M'], offset: 0.5 },
                  { keys: ['W','X','C','V','B','N','←'],             offset: 1.5 },
                ]
              : [
                  { keys: ['Q','W','E','R','T','Y','U','I','O','P'], offset: 0 },
                  { keys: ['A','S','D','F','G','H','J','K','L'],     offset: 0.5 },
                  { keys: ['Z','X','C','V','B','N','M','←'],         offset: 1 },
                ]
            // Row 1 always has 10 keys — use it as reference for key width
            // total width = 10 keys + 9 gaps; offset unit = 1 key + 1 gap
            const GAP = 4
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: `${GAP}px` }}>
                {rows.map(({ keys, offset }, ri) => (
                  <div key={ri} style={{ display: 'flex', gap: `${GAP}px`, paddingLeft: `calc(${offset} * (10% - ${GAP * 0.9}px))` }}>
                    {keys.map(key => {
                      const isBack = key === '←'
                      return (
                        <button key={key}
                          onMouseDown={e => {
                            e.preventDefault()
                            if (isBack) {
                              const next = input.slice(0, -1)
                              setInput(next)
                              if (next.length < 2) { setSuggestions([]); suggestionsRef.current = []; setActiveIdx(0); activeIdxRef.current = 0; return }
                              const filtered = flags.filter(f => normalize(getName(f)).includes(normalize(next)) && !guesses.find(g => g.code === f.code)).slice(0, 6)
                              setSuggestions(filtered); suggestionsRef.current = filtered; setActiveIdx(0); activeIdxRef.current = 0
                            } else {
                              const next = input + key
                              setInput(next)
                              if (next.length < 2) { setSuggestions([]); suggestionsRef.current = []; return }
                              const filtered = flags.filter(f => normalize(getName(f)).includes(normalize(next)) && !guesses.find(g => g.code === f.code)).slice(0, 6)
                              setSuggestions(filtered); suggestionsRef.current = filtered; setActiveIdx(0); activeIdxRef.current = 0
                            }
                          }}
                          style={{
                            flex: isBack ? 1.5 : 1,
                            marginLeft: isBack ? 'auto' : 0,
                            padding: '15px 0',
                            borderRadius: '8px',
                            border: '1px solid #E3E7ED',
                            backgroundColor: isBack ? '#E3E7ED' : 'white',
                            color: isBack ? '#566173' : '#0E1726',
                            fontSize: '17px',
                            fontWeight: '700',
                            cursor: 'pointer',
                            textAlign: 'center',
                            WebkitTapHighlightColor: 'transparent',
                            touchAction: 'manipulation',
                            userSelect: 'none',
                          }}>
                          {key}
                        </button>
                      )
                    })}
                  </div>
                ))}
              </div>
            )
          })()}

          {factBlock}

          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={() => setHowToPlayOpen(true)} style={{ padding: '8px 12px', background: '#F6F7F9', border: '1px solid #E3E7ED', borderRadius: '10px', color: '#566173', cursor: 'pointer', fontSize: '11px', fontWeight: '700', whiteSpace: 'nowrap' }}>
              {t('howToPlay')}
            </button>
            <div style={{ flex: 1 }}>{actionButton}</div>
          </div>
        </div>

        {/* Quit confirm modal */}
        {showQuitConfirm && (
          <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(14,23,38,0.7)', backdropFilter: 'blur(4px)', zIndex: 100, display: 'flex', alignItems: 'flex-end', padding: '0' }}>
            <div style={{ width: '100%', backgroundColor: 'white', borderRadius: '20px 20px 0 0', padding: '24px 20px', paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}>
              <div style={{ width: '36px', height: '4px', backgroundColor: '#E3E7ED', borderRadius: '99px', margin: '0 auto 20px' }} />
              <h3 style={{ margin: '0 0 8px', fontSize: '20px', fontWeight: '800', color: '#0E1726', textAlign: 'center' }}>
                {locale === 'fr' ? 'Quitter la partie ?' : 'Quit the game?'}
              </h3>
              <p style={{ margin: '0 0 24px', fontSize: '14px', color: '#566173', lineHeight: 1.6, textAlign: 'center' }}>
                {locale === 'fr' ? `Ton score de ${score} pts sera sauvegardé.` : `Your score of ${score} pts will be saved.`}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button onClick={() => { setShowQuitConfirm(false); endGame() }}
                  style={{ width: '100%', padding: '16px', backgroundColor: GC.navy, color: 'white', border: 'none', borderRadius: '14px', fontSize: '16px', fontWeight: '800', cursor: 'pointer' }}>
                  {locale === 'fr' ? 'Quitter et sauvegarder' : 'Quit & save'}
                </button>
                <button onClick={() => setShowQuitConfirm(false)}
                  style={{ width: '100%', padding: '13px', backgroundColor: 'transparent', color: '#0E1726', border: '1.5px solid #E3E7ED', borderRadius: '14px', fontSize: '14px', fontWeight: '700', cursor: 'pointer' }}>
                  {locale === 'fr' ? 'Continuer à jouer' : 'Keep playing'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* How to play modal */}
        {howToPlayOpen && (
          <div onClick={() => setHowToPlayOpen(false)} style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(14,23,38,0.85)', backdropFilter: 'blur(6px)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
            <div onClick={e => e.stopPropagation()} style={{ backgroundColor: 'rgba(255,255,255,0.08)', backdropFilter: 'blur(20px)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '20px', padding: '20px', maxWidth: '480px', width: '100%', color: 'white' }}>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '12px' }}>
                <button onClick={() => setHowToPlayOpen(false)} aria-label="Fermer" style={{ background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '99px', width: '32px', height: '32px', color: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><GameIcon name="close" size={17} color="white" /></button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {[['flag', t('rules.1')], ['search', t('rules.2')], ['flame', t('rules.3')], ['heart', t('rules.4')]].map(([icon, text], i) => (
                  <div key={i} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                    <GameIcon name={icon} size={17} color={GC.gold} style={{ marginTop: '1px' }} />
                    <p style={{ margin: 0, fontSize: '13px', color: 'rgba(255,255,255,0.7)', lineHeight: '1.5' }}>{text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // ── DESKTOP ───────────────────────────────────────────────────────────────────
  return (
    <div className="kf-gs" style={{ backgroundColor: GC.navy }}>
      <style>{GAME_CSS}</style>
      <PlayBar locale={locale} maxWidth="1100px" onQuit={() => setShowQuitConfirm(true)}
        center={<>
          <span style={{ fontSize: '15px', fontWeight: 800, color: 'white' }}>{(locale === 'fr' ? 'Révèle le drapeau' : 'Reveal the flag')}</span>
          <span style={{ ...pillStyle(false, GC.steel), fontSize: '12px', fontWeight: 700 }}>{difficulty === 'easy' ? (locale === 'fr' ? 'Entraînement' : 'Training') : 'Normal'}</span>
        </>}
        right={<>
          <Hearts lives={lives} max={MAX_LIVES} label={locale === 'fr' ? `${lives} vies` : `${lives} lives`} />
          <span style={pillStyle(false)}><GameIcon name="clock" size={13} color={GC.steel} />{formatTime(elapsed)}</span>
          <span style={pillStyle(false, streak > 0 ? GC.gold : GC.steel)}><GameIcon name="flame" filled size={13} />{streak}</span>
          {difficulty !== 'easy' && (
            <span style={{ ...pillStyle(false), position: 'relative' }}>
              {score.toLocaleString()} pts
              {lastPts && <span style={{ position: 'absolute', top: '-18px', left: '50%', transform: 'translateX(-50%)', fontSize: '12px', fontWeight: 800, color: '#4ADE80', animation: 'floatUp 1.5s ease-out forwards', whiteSpace: 'nowrap', pointerEvents: 'none' }}>+{lastPts} pts</span>}
            </span>
          )}
        </>} />
      <div style={{ maxWidth: '1100px', width: '100%', margin: '0 auto', padding: '16px 24px', flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>

        <div style={{ display: 'flex', gap: '20px', alignItems: 'flex-start', flex: 1, minHeight: 0 }}>
          <div style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <div style={{ width: '100%', maxWidth: 600, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>{canvasBlock}{factBlock}</div>
          </div>
          <div style={{ width: '300px', flexShrink: 0, backgroundColor: 'white', borderRadius: '16px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ position: 'relative' }}>
              <input ref={inputRef} type="text" value={input}
                onChange={e => handleInputChange(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={gameState === 'playing' ? t('placeholder') : ''}
                disabled={gameState !== 'playing'}
                autoComplete="off"
                style={{ width: '100%', padding: '13px 16px', borderRadius: '12px', border: '2px solid #E3E7ED', backgroundColor: gameState === 'playing' ? 'white' : '#F6F7F9', color: '#0E1726', fontSize: '15px', outline: 'none', boxSizing: 'border-box' }} />
              {suggestions.length > 0 && gameState === 'playing' && (
                <div style={{ position: 'absolute', top: '110%', left: 0, right: 0, backgroundColor: 'white', borderRadius: '12px', border: '1px solid #E3E7ED', boxShadow: '0 8px 24px rgba(0,0,0,0.3)', overflow: 'hidden', zIndex: 20, marginTop: '4px' }}>
                  {suggestions.map((f, i) => (
                    <button key={f.code} onMouseDown={e => { e.preventDefault(); handleGuess(f) }}
                      style={{ width: '100%', padding: '11px 14px', textAlign: 'left', backgroundColor: i === activeIdx ? '#EBF0FF' : 'transparent', border: 'none', borderBottom: '1px solid #f0f0f0', fontSize: '14px', fontWeight: '600', color: '#0E1726', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {difficulty === 'easy' && <img src={'https://flagcdn.com/w40/'+f.code+'.png'} width="28" height="18" style={{ borderRadius: '2px', objectFit: 'cover' }} />}
                      {getName(f)}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {guesses.map((g, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 12px', borderRadius: '10px', backgroundColor: g.correct ? '#f0fdf4' : '#fff1f2', border: '1px solid '+(g.correct ? '#86efac' : '#fca5a5') }}>
                  <img src={'https://flagcdn.com/w40/'+g.code+'.png'} width="30" height="20" style={{ borderRadius: '3px', objectFit: 'cover', flexShrink: 0 }} />
                  <span style={{ flex: 1, fontSize: '13px', fontWeight: '600', color: '#0E1726', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{getName(g)}</span>
                  <Swatches colors={g.shared} />
                  <span style={{ fontSize: '12px', fontWeight: '800', color: g.correct ? GC.green : GC.red, minWidth: '34px', textAlign: 'right' }}>{g.similarity}%</span>
                </div>
              ))}
              {Array.from({ length: emptyRows }).map((_, i) => (
                <div key={'e'+i} style={{ padding: '9px 12px', borderRadius: '10px', backgroundColor: '#F8F7F4', border: '1px solid #E3E7ED', height: '42px' }} />
              ))}
            </div>
            <button onClick={() => setHowToPlayOpen(true)} style={{ width: '100%', padding: '10px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#0E1726', border: 'none', borderRadius: '10px', color: 'white', cursor: 'pointer', fontSize: '13px', fontWeight: '700' }}>
              <span>{t('howToPlay')}</span><GameIcon name="chevronRight" size={15} color="white" />
            </button>
            <div style={{ marginTop: '4px' }}>{actionButton}</div>
          </div>
        </div>
      </div>

      {/* Quit confirm modal — desktop */}
      {showQuitConfirm && (
        <div style={{ position: 'fixed', top: '60px', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(14,23,38,0.7)', backdropFilter: 'blur(4px)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
          <div style={{ backgroundColor: 'white', borderRadius: '20px', padding: '28px', maxWidth: '380px', width: '100%', textAlign: 'center', boxShadow: '0 24px 60px rgba(0,0,0,0.2)' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: '20px', fontWeight: '800', color: '#0E1726' }}>{locale === 'fr' ? 'Quitter la partie ?' : 'Quit the game?'}</h3>
            <p style={{ margin: '0 0 24px', fontSize: '14px', color: '#566173', lineHeight: 1.6 }}>
              {locale === 'fr' ? `Ton score actuel de ${score} pts sera sauvegardé.` : `Your current score of ${score} pts will be saved.`}
            </p>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button onClick={() => setShowQuitConfirm(false)} style={{ flex: 1, padding: '12px', backgroundColor: '#F6F7F9', color: '#0E1726', border: '1px solid #E3E7ED', borderRadius: '12px', fontSize: '14px', fontWeight: '700', cursor: 'pointer' }}>
                {locale === 'fr' ? 'Continuer' : 'Keep playing'}
              </button>
              <button onClick={() => { setShowQuitConfirm(false); endGame() }} style={{ flex: 1, padding: '12px', backgroundColor: GC.navy, color: 'white', border: 'none', borderRadius: '12px', fontSize: '14px', fontWeight: '700', cursor: 'pointer' }}>
                {locale === 'fr' ? 'Quitter' : 'Quit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* How to play modal — desktop */}
      {howToPlayOpen && (
        <div onClick={() => setHowToPlayOpen(false)} style={{ position: 'fixed', top: '60px', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(14,23,38,0.85)', backdropFilter: 'blur(6px)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
          <div onClick={e => e.stopPropagation()} style={{ backgroundColor: 'rgba(255,255,255,0.08)', backdropFilter: 'blur(20px)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '20px', padding: '20px', maxWidth: '480px', width: '100%', color: 'white' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '12px' }}>
              <button onClick={() => setHowToPlayOpen(false)} aria-label="Fermer" style={{ background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '99px', width: '32px', height: '32px', color: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><GameIcon name="close" size={17} color="white" /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {[['flag', t('rules.1')], ['search', t('rules.2')], ['flame', t('rules.3')], ['heart', t('rules.4')]].map(([icon, text], i) => (
                <div key={i} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                  <GameIcon name={icon} size={17} color={GC.gold} style={{ marginTop: '1px' }} />
                  <p style={{ margin: 0, fontSize: '13px', color: 'rgba(255,255,255,0.7)', lineHeight: '1.5' }}>{text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}