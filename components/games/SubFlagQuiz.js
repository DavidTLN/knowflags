'use client'

import { useState, useEffect } from 'react'
import { useLocale } from 'next-intl'
import { createClient } from '@/lib/supabase-client'
import Link from 'next/link'
import PageLoader from '@/components/PageLoader'
import GameIcon from '@/components/games/GameIcon'
import { GameSetup, RulesList, GameOver, PlayBar, pillStyle, GC, GAME_CSS } from '@/components/games/GameSetup'

const TOTAL_ROUNDS = 10
const TIME_PER_ROUND = 20

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export default function SubFlagQuiz() {
  const locale = useLocale()
  const t = (en, fr) => locale === 'fr' ? fr : en

  const [phase, setPhase]         = useState('intro')
  const [questions, setQuestions] = useState([])
  const [current, setCurrent]     = useState(0)
  const [selected, setSelected]   = useState(null)
  const [score, setScore]         = useState(0)
  const [streak, setStreak]       = useState(0)
  const [bestStreak, setBestStreak] = useState(0)
  const [timeLeft, setTimeLeft]   = useState(TIME_PER_ROUND)
  const [results, setResults]     = useState([])
  const [loading, setLoading]     = useState(true)

  useEffect(() => {
    const supabase = createClient()
    Promise.all([
      supabase.from('subnational_flags').select('*').limit(200),
      supabase.from('countries').select('iso_code, name_en, name_fr'),
    ]).then(([{ data: subFlags }, { data: countries }]) => {
      if (!subFlags || subFlags.length < 4 || !countries) {
        setLoading(false)
        return
      }

      const countryMap = {}
      countries.forEach(c => { countryMap[c.iso_code] = c })

      const valid = subFlags.filter(f => countryMap[f.country_code] && f.image_url)
      if (valid.length < 4) { setLoading(false); return }

      const allCountryCodes = [...new Set(valid.map(f => f.country_code))]
      const pool = shuffle(valid).slice(0, TOTAL_ROUNDS)

      const qs = pool.map(flag => {
        const correct = countryMap[flag.country_code]
        const others  = shuffle(allCountryCodes.filter(c => c !== flag.country_code)).slice(0, 3)
        const wrongChoices = others.map(iso => countryMap[iso]).filter(Boolean)
        const choices = shuffle([correct, ...wrongChoices])
        return { flag, correct, choices }
      })

      setQuestions(qs)
      setLoading(false)
    })
  }, [])


  function startGame() {
    setCurrent(0); setScore(0); setStreak(0); setBestStreak(0)
    setResults([]); setSelected(null); setTimeLeft(TIME_PER_ROUND)
    setPhase('playing')
  }

  function handleAnswer(choice) {
    if (selected !== null) return
    const q = questions[current]
    const correct     = choice?.iso_code === q.correct.iso_code
    const newStreak   = correct ? streak + 1 : 0
    const newBest     = Math.max(bestStreak, newStreak)
    const points      = correct ? (10 + Math.floor(timeLeft / 2)) : 0
    setSelected(choice); setStreak(newStreak); setBestStreak(newBest)
    if (correct) setScore(s => s + points)
    setResults(r => [...r, { q, choice, correct, points }])
    setPhase('result')
  }

  function nextQuestion() {
    const next = current + 1
    if (next >= questions.length) { setPhase('gameover'); saveScore() }
    else { setCurrent(next); setSelected(null); setTimeLeft(TIME_PER_ROUND); setPhase('playing') }
  }

  async function saveScore() {
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await supabase.from('game_scores_log').insert({
        user_id: user.id, game: 'subflag-quiz', score, played_at: new Date().toISOString(),
      })
      // game_scores keeps one row per (user_id, mode): upsert, never insert
      const { data: prev } = await supabase.from('game_scores').select('best_streak, score').eq('user_id', user.id).eq('mode', 'subflag_quiz').maybeSingle()
      await supabase.from('game_scores').upsert({
        user_id: user.id, mode: 'subflag_quiz', game: 'subflag-quiz',
        score: Math.max(prev?.score || 0, score), best_streak: Math.max(prev?.best_streak || 0, bestStreak),
        details: { rounds: TOTAL_ROUNDS }, updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id,mode' })
    } catch {}
  }

  // Effects sit after the functions they call (react-hooks lint)
  useEffect(() => {
    if (phase !== 'playing') return
    // Time out from the timer callback, not synchronously in the effect
    const timer = setTimeout(() => {
      setTimeLeft(t => t - 1)
      if (timeLeft <= 1) handleAnswer(null)
    }, 1000)
    return () => clearTimeout(timer)
  }, [phase, timeLeft, current])

  if (loading) return <PageLoader label={t('Loading…', 'Chargement…')} />

  if (questions.length < 4) return (
    <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#F6F7F9', flexDirection: 'column', gap: '16px', padding: '24px', textAlign: 'center' }}>
      <GameIcon name="map" size={44} color={GC.muted} />
      <p style={{ color: '#0E1726', fontSize: '18px', fontWeight: '700' }}>
        {t('Not enough subnational flag data yet.', 'Pas encore assez de drapeaux infranationaux.')}
      </p>
      <p style={{ color: '#566173', fontSize: '14px' }}>
        {t('This game needs data in the subnational_flags table.', 'Ce jeu nécessite des données dans la table subnational_flags.')}
      </p>
      <Link prefetch={false} href={`/${locale}/games`} style={{ color: GC.brand, fontWeight: '700' }}>{t('Back to games', 'Retour aux jeux')}</Link>
    </div>
  )

  if (phase === 'intro') return (
    <GameSetup locale={locale} title="SubFlag Quiz"
      description={t('You see a regional or city flag. Find the country it belongs to.', 'Tu vois un drapeau de région ou de ville. Trouve son pays.')}
      onPlay={startGame}>
      <RulesList items={[t(`${TIME_PER_ROUND} s per flag`, `${TIME_PER_ROUND} s par drapeau`), t(`${TOTAL_ROUNDS} rounds`, `${TOTAL_ROUNDS} manches`)]} />
    </GameSetup>
  )

  if (phase === 'gameover') return (
    <GameOver locale={locale} title="SubFlag Quiz" headline={`${score} pts`}
      stats={[[`${results.filter(r => r.correct).length}/${TOTAL_ROUNDS}`, t('correct', 'bonnes')], [bestStreak, t('best streak', 'meilleure série')]]}
      onPlayAgain={startGame} />
  )

  const q = questions[current]
  const progress = (current / questions.length) * 100

  return (
    <div style={{ minHeight: 'calc(100dvh - 60px)', backgroundColor: '#F6F7F9', display: 'flex', flexDirection: 'column', fontFamily: 'var(--font-body), system-ui, sans-serif' }}>
      <style>{GAME_CSS}</style>
      <PlayBar locale={locale} onQuit={() => setPhase('intro')}
        center={<span style={{ color: 'white', fontWeight: 800, fontSize: '15px' }}>SubFlag Quiz</span>}
        right={<span style={pillStyle(false)}>{score} pts</span>} />
      <div style={{ height: '4px', backgroundColor: '#E3E7ED' }}>
        <div style={{ height: '100%', backgroundColor: '#2448D8', width: `${progress}%`, transition: 'width 0.3s' }} />
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', gap: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', maxWidth: '480px' }}>
          <span style={{ fontSize: '14px', color: '#566173', fontWeight: '600' }}>{current + 1} / {questions.length}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {streak >= 3 && <span style={{ fontSize: '12px', fontWeight: '700', backgroundColor: '#fef3c7', color: '#7A4B00', padding: '2px 8px', borderRadius: '99px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}><GameIcon name="flame" filled size={12} />×{streak}</span>}
            <div style={{ width: '40px', height: '40px', borderRadius: '50%', border: `3px solid ${timeLeft <= 5 ? '#ef4444' : '#2448D8'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '16px', color: timeLeft <= 5 ? '#ef4444' : '#0E1726' }}>
              {phase === 'playing' ? timeLeft : '–'}
            </div>
          </div>
        </div>

        <div style={{ backgroundColor: 'white', borderRadius: '20px', padding: '24px', boxShadow: '0 8px 32px rgba(0,0,0,0.10)', width: '100%', maxWidth: '480px', textAlign: 'center' }}>
          <p style={{ fontSize: '13px', color: '#8A94A6', marginBottom: '8px', fontWeight: '600' }}>
            {t('Which country is this regional flag from?', 'De quel pays vient ce drapeau régional ?')}
          </p>
          {q.flag.region_name_en && (
            <p style={{ fontSize: '12px', color: '#C9D0DA', marginBottom: '16px' }}>
              {locale === 'fr' ? (q.flag.region_name_fr || q.flag.region_name_en) : q.flag.region_name_en}
            </p>
          )}
          <img
            src={q.flag.image_url}
            alt="Regional flag"
            style={{ maxWidth: '100%', maxHeight: '200px', objectFit: 'contain', borderRadius: '8px', boxShadow: '0 2px 12px rgba(0,0,0,0.1)' }}
            onError={e => { e.target.src = `https://flagcdn.com/w320/${q.flag.country_code}.png` }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', width: '100%', maxWidth: '480px' }}>
          {q.choices.map((choice) => {
            const isCorrect  = choice.iso_code === q.correct.iso_code
            const isSelected = selected?.iso_code === choice.iso_code
            const revealed   = phase === 'result'
            let bg = 'white', border = '#E3E7ED', color = '#0E1726'
            if (revealed) {
              if (isCorrect)       { bg = '#DCF3E6'; border = '#22c55e'; color = '#166534' }
              else if (isSelected) { bg = '#fee2e2'; border = '#ef4444'; color = '#991b1b' }
            }
            return (
              <button key={choice.iso_code} onClick={() => phase === 'playing' && handleAnswer(choice)} disabled={phase !== 'playing'}
                style={{ padding: '14px 16px', borderRadius: '12px', border: `2px solid ${border}`, backgroundColor: bg, color, fontWeight: '700', fontSize: '14px', cursor: phase === 'playing' ? 'pointer' : 'default', transition: 'all 0.2s', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <img src={`https://flagcdn.com/w40/${choice.iso_code}.png`} alt="" style={{ width: '28px', height: '20px', objectFit: 'contain', borderRadius: '2px', flexShrink: 0 }} onError={e => e.target.style.display = 'none'} />
                {locale === 'fr' ? choice.name_fr : choice.name_en}
              </button>
            )
          })}
        </div>

        {phase === 'result' && (
          <button onClick={nextQuestion} style={{ width: '100%', maxWidth: '480px', padding: '16px', backgroundColor: '#0E1726', color: 'white', border: 'none', borderRadius: '12px', fontSize: '16px', fontWeight: '800', cursor: 'pointer' }}>
            {current + 1 >= questions.length ? t('See results', 'Voir les résultats') : t('Next →', 'Suivant →')}
          </button>
        )}
      </div>
    </div>
  )
}