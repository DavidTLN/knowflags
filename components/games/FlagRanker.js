'use client'

import { useState, useEffect } from 'react'
import GameIcon from '@/components/games/GameIcon'
import { GameSetup, SetupSection, ModeCards, GameOver, PlayBar, pillStyle, GC, GAME_CSS } from '@/components/games/GameSetup'
import { useLocale } from 'next-intl'
import { createClient } from '@/lib/supabase-client'
import { trackGameStart, trackGameComplete } from '@/lib/trackGame'
import PageLoader from '@/components/PageLoader'

const ATTRIBUTES = [
  { key: 'area',       icon: 'expand', higher_wins: true,  en: 'Largest area',            fr: 'Plus grande superficie',         format: v => (v/1000).toFixed(0)+'k km²' },
  { key: 'area',       icon: 'shrink', higher_wins: false, en: 'Smallest area',           fr: 'Plus petite superficie',         format: v => v.toLocaleString()+' km²' },
  { key: 'population', icon: 'users', higher_wins: true,  en: 'Largest population',      fr: 'Plus grande population',         format: v => (v/1e6).toFixed(1)+'M' },
  { key: 'population', icon: 'user', higher_wins: false, en: 'Smallest population',     fr: 'Plus petite population',         format: v => v.toLocaleString() },
  { key: 'gdp',        icon: 'coins', higher_wins: true,  en: 'Highest GDP/capita',      fr: 'PIB/hab le plus élevé',          format: v => '$'+v.toLocaleString() },
  { key: 'gdp',        icon: 'trendDown', higher_wins: false, en: 'Lowest GDP/capita',       fr: 'PIB/hab le plus faible',         format: v => '$'+v.toLocaleString() },
  { key: 'life',       icon: 'heart', higher_wins: true,  en: 'Highest life expectancy', fr: 'Espérance de vie la plus haute', format: v => v.toFixed(1)+' yrs' },
  { key: 'life',       icon: 'pulse', higher_wins: false, en: 'Lowest life expectancy',  fr: 'Espérance de vie la plus basse', format: v => v.toFixed(1)+' yrs' },
  { key: 'alcohol',    icon: 'glass', higher_wins: true,  en: 'Most alcohol consumed',   fr: 'Plus haute conso d\'alcool',     format: v => v.toFixed(1)+' L/yr' },
  { key: 'alcohol',    icon: 'glass', higher_wins: false, en: 'Least alcohol consumed',  fr: 'Moins de conso d\'alcool',       format: v => v.toFixed(1)+' L/yr' },
  { key: 'crime',      icon: 'shield', higher_wins: true,  en: 'Highest crime index',     fr: 'Criminalité la plus haute',      format: v => v.toFixed(1) },
  { key: 'crime',      icon: 'shield', higher_wins: false, en: 'Lowest crime index',      fr: 'Criminalité la plus basse',      format: v => v.toFixed(1) },
  { key: 'density',    icon: 'building', higher_wins: true,  en: 'Most densely populated',  fr: 'Plus grande densité',            format: v => v.toFixed(1)+'/km²' },
  { key: 'density',    icon: 'tree', higher_wins: false, en: 'Least densely populated', fr: 'Plus faible densité',            format: v => v.toFixed(1)+'/km²' },
  { key: 'alt',        icon: 'mountain', higher_wins: true,  en: 'Highest avg altitude',    fr: 'Altitude moy. la plus haute',    format: v => v.toLocaleString()+' m' },
  { key: 'alt',        icon: 'waves', higher_wins: false, en: 'Lowest avg altitude',     fr: 'Altitude moy. la plus basse',    format: v => v.toLocaleString()+' m' },
  { key: 'coast',      icon: 'anchor', higher_wins: true,  en: 'Longest coastline',       fr: 'Plus long littoral',             format: v => v.toLocaleString()+' km' },
  { key: 'tz',         icon: 'clock', higher_wins: true,  en: 'Most time zones',         fr: 'Plus de fuseaux horaires',       format: v => v+' zones' },
]

function getWorldRank(country, attr, allC) {
  if (!allC || !allC.length) return 100
  const sorted = [...allC].sort((a, b) => attr.higher_wins ? b[attr.key] - a[attr.key] : a[attr.key] - b[attr.key])
  return sorted.findIndex(c => c.code === country.code) + 1
}

function scoreFromRank(rank, n = 195) {
  return Math.round(100 * (1 - Math.pow((rank - 1) / n, 0.5)))
}

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const MAX_ROUNDS = 5
const ROUND_MAX  = 500   // 5 placements x 100 pts

function pickRound(allC) {
  if (!allC || allC.length < 5) return { countries: [], attrs: [] }
  const countries = shuffle(allC).slice(0, 5)
  const attrs = shuffle(ATTRIBUTES).filter((a, i, arr) => arr.findIndex(b => b.en === a.en) === i).slice(0, 5)
  return { countries, attrs }
}

export default function FlagRanker() {
  const locale = useLocale()
  const t = (en, fr) => locale === 'fr' ? fr : en

  const [screen, setScreen]             = useState('intro')
  const [mode, setMode]                 = useState(null)
  const [round, setRound]               = useState(1)
  const [totalScore, setTotalScore]     = useState(0)
  const [roundScore, setRoundScore]     = useState(0)
  const [countries, setCountries]       = useState([])
  const [attrs, setAttrs]               = useState([])
  const [currentIdx, setCurrentIdx]     = useState(0)
  const [placements, setPlacements]     = useState({})
  const [openOrder, setOpenOrder]       = useState([])
  const [openAttr, setOpenAttr]         = useState(null)
  const [results, setResults]           = useState([])
  const [revealStep, setRevealStep]     = useState(0)
  const [dragOver, setDragOver]         = useState(null)
  const [dragging, setDragging]         = useState(false)
  const [openDragIdx, setOpenDragIdx]   = useState(null)
  const [showHelp, setShowHelp]         = useState(false)
  const [showQuitConfirm, setShowQuitConfirm] = useState(false)
  const [allCountries, setAllCountries] = useState([])
  const [dataLoading, setDataLoading]   = useState(true)
  const [isMobile, setIsMobile]         = useState(false)
  const [selectedSlot, setSelectedSlot] = useState(null)
  // track selected mode before starting (for sticky button)
  const [pendingMode, setPendingMode]   = useState('maximize')

  useEffect(() => {
    function check() { setIsMobile(window.innerWidth < 768) }
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  useEffect(() => {
    const supabase = createClient()
    supabase.from('country_stats').select('*').then(({ data }) => {
      if (data) setAllCountries(data)
      setDataLoading(false)
    })
  }, [])

  function startGame(m) {
    trackGameStart('flag-ranker', () => ({ questionCount: MAX_ROUNDS }))
    setMode(m); setRound(1); setTotalScore(0); beginRound(m)
  }

  function beginRound(m) {
    const { countries: c, attrs: a } = pickRound(allCountries)
    setCountries(c); setCurrentIdx(0); setPlacements({})
    setResults([]); setRevealStep(0); setDragging(false); setDragOver(null)
    setSelectedSlot(null)
    const isOpen = m === 'open'
    if (isOpen) {
      setOpenAttr(a[0]); setOpenOrder(c.map(x => x.code)); setAttrs([a[0]])
    } else {
      setAttrs(a)
    }
    setScreen('playing')
  }

  function handleSlotDrop(slotIdx) {
    if (placements[slotIdx]) return
    const country = countries[currentIdx]
    const attr    = attrs[currentIdx]
    const next    = { ...placements, [slotIdx]: { country, attr } }
    setPlacements(next)
    setSelectedSlot(null)
    if (currentIdx < 4) { setCurrentIdx(currentIdx + 1) }
    else { computeResults(next) }
  }

  function handleSlotTap(slotIdx) {
    if (placements[slotIdx]) return
    if (isMobile) {
      setSelectedSlot(slotIdx === selectedSlot ? null : slotIdx)
    }
  }

  function handleFlagTapMobile() {
    if (!isMobile || selectedSlot === null) return
    handleSlotDrop(selectedSlot)
  }

  function computeResults(fp) {
    let rScore = 0
    const res = Object.entries(fp).map(([, { country, attr }]) => {
      const worldRank = getWorldRank(country, attr, allCountries)
      const rawPts    = scoreFromRank(worldRank)
      const pts       = mode === 'minimize' ? (100 - rawPts) : rawPts
      rScore += pts
      return { country, attr, worldRank, pts, rawPts }
    })
    setResults(res); setRoundScore(rScore); setScreen('reveal')
    let step = 0
    const iv = setInterval(() => { step++; setRevealStep(step); if (step >= res.length) clearInterval(iv) }, 500)
  }

  function openDrop(targetIdx) {
    if (openDragIdx === null || openDragIdx === targetIdx) return
    const next = [...openOrder]
    const [moved] = next.splice(openDragIdx, 1)
    next.splice(targetIdx, 0, moved)
    setOpenOrder(next); setOpenDragIdx(null); setDragOver(null)
  }

  function moveOpenItem(fromIdx, dir) {
    const toIdx = fromIdx + dir
    if (toIdx < 0 || toIdx >= openOrder.length) return
    const next = [...openOrder]
    const [moved] = next.splice(fromIdx, 1)
    next.splice(toIdx, 0, moved)
    setOpenOrder(next)
  }

  function submitOpen() {
    let rScore = 0
    const res = openOrder.map((code) => {
      const country   = countries.find(c => c.code === code)
      const attr      = openAttr
      const worldRank = getWorldRank(country, attr, allCountries)
      const pts       = scoreFromRank(worldRank)
      rScore += pts
      return { country, attr, worldRank, pts, rawPts: pts }
    })
    setResults(res); setRoundScore(rScore); setScreen('reveal')
    let step = 0
    const iv = setInterval(() => { step++; setRevealStep(step); if (step >= res.length) clearInterval(iv) }, 500)
  }

  async function logScore(score) {
    trackGameComplete('flag-ranker', () => ({ score, questionCount: MAX_ROUNDS }))
    if (!score || score <= 0) return
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await supabase.from('game_scores_log').insert({
        user_id:   user.id,
        game:      'flag-ranker',
        score:     score,
        played_at: new Date().toISOString(),
      })
    } catch (e) { console.error('logScore error:', e) }
  }

  async function finishReveal() {
    const nt = totalScore + roundScore
    setTotalScore(nt)
    if (round >= MAX_ROUNDS) {
      // await : sinon setScreen part avant la fin de l'insertion.
      await logScore(nt)
      setScreen('end')
      return
    }
    setScreen('roundflash')
    setTimeout(() => {
      setRound(r => r + 1)
      setRoundScore(0)
      beginRound(mode)
    }, 1400)
  }

  const isMin = mode === 'minimize'
  const currentCountry = countries[currentIdx]
  const currentAttr    = attrs[currentIdx]

  // ── LOADING ────────────────────────────────────────────────────────────
  if (dataLoading) return <PageLoader label={t('Loading country data…', 'Chargement des données pays…')} />

  // ── INTRO ──────────────────────────────────────────────────────────────
  if (screen === 'intro') {
    return (
      <>
        <GameSetup locale={locale} title="FlagRanker"
          description={t('Place each flag on the statistic where it ranks best. Real world data, five rounds.', 'Place chaque drapeau sur la statistique où il se classe le mieux. Données réelles, cinq manches.')}
          onPlay={() => startGame(pendingMode)}
          footnote={t('5 flags | 5 rounds | up to 100 pts per flag', '5 drapeaux | 5 manches | jusqu’à 100 pts par drapeau')}
          secondary={
            <button type="button" onClick={() => setShowHelp(true)} className="kf-gs-btn"
              style={{ minHeight: '44px', background: 'none', border: 'none', color: GC.muted, fontSize: '13px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
              <GameIcon name="help" size={15} color={GC.muted} />{t('How to play', 'Comment jouer')}
            </button>
          }>
          <SetupSection label={t('Mode', 'Mode')}>
            <ModeCards value={pendingMode} onChange={setPendingMode} options={[
              { key: 'maximize', icon: 'trendUp', label: t('Maximize', 'Maximiser'), desc: t('Each flag on its strongest stat', 'Chaque drapeau sur sa meilleure stat') },
              { key: 'minimize', icon: 'trendDown', label: t('Minimize', 'Minimiser'), desc: t('Aim for the lowest total', 'Vise le plus petit total') },
              { key: 'open', icon: 'sort', label: t('Open', 'Ouvert'), desc: t('One stat, rank all 5 flags', 'Une stat, classe les 5 drapeaux') },
            ]} />
          </SetupSection>
        </GameSetup>

        {showHelp && (
          <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(14,23,38,0.6)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}
            onClick={() => setShowHelp(false)}>
            <div style={{ backgroundColor: 'white', borderRadius: '16px', padding: '24px 22px', maxWidth: '440px', width: '100%', boxShadow: '0 24px 64px rgba(14,23,38,0.22)', fontFamily: 'var(--font-body), system-ui, sans-serif' }}
              onClick={e => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h2 style={{ fontSize: '20px', fontWeight: '800', color: GC.navy, margin: 0 }}>{t('How to play', 'Comment jouer')}</h2>
                <button onClick={() => setShowHelp(false)} aria-label={t('Close', 'Fermer')} style={{ width: '44px', height: '44px', background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><GameIcon name="close" size={19} color={GC.light} /></button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {[
                  { icon: 'flag', en: 'A flag appears with an attribute. Place it in the matching slot.', fr: 'Un drapeau apparaît avec un attribut. Place-le dans le bon slot.' },
                  { icon: 'device', en: 'On mobile: tap a slot to select it, then tap the flag to place it.', fr: 'Sur mobile : touche un slot pour le sélectionner, puis le drapeau.' },
                  { icon: 'monitor', en: 'On desktop: drag and drop the flag directly into a slot.', fr: 'Sur ordinateur : glisse-dépose le drapeau dans un slot.' },
                  { icon: 'trendUp', en: 'Maximize: place flags with extreme values (rank #1 = 100 pts).', fr: 'Maximiser : place les drapeaux aux valeurs extrêmes (rang 1 = 100 pts).' },
                  { icon: 'trendDown', en: 'Minimize: place flags with average values.', fr: 'Minimiser : place les drapeaux aux valeurs moyennes.' },
                  { icon: 'sort', en: 'Open: rank all 5 flags for a single attribute.', fr: 'Ouvert : classe les 5 drapeaux pour un seul attribut.' },
                ].map((item, i) => (
                  <div key={i} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                    <span style={{ width: '30px', height: '30px', borderRadius: '9px', backgroundColor: GC.secondary, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><GameIcon name={item.icon} size={16} color={GC.navy} /></span>
                    <p style={{ margin: 0, fontSize: '13px', color: GC.muted, lineHeight: 1.5, paddingTop: '5px' }}>{locale === 'fr' ? item.fr : item.en}</p>
                  </div>
                ))}
              </div>
              <button onClick={() => setShowHelp(false)} style={{ ...S.btn, width: '100%', marginTop: '20px', padding: '12px', minHeight: '48px' }}>
                {t('Got it', 'Compris')}
              </button>
            </div>
          </div>
        )}
      </>
    )
  }

  // ── END ────────────────────────────────────────────────────────────────
  if (screen === 'end') {
    const max  = MAX_ROUNDS * ROUND_MAX
    const pct  = isMin ? Math.round((1 - totalScore / max) * 100) : Math.round((totalScore / max) * 100)
    const modeLabel = mode === 'maximize' ? t('Maximize', 'Maximiser') : mode === 'minimize' ? t('Minimize', 'Minimiser') : t('Open', 'Ouvert')
    return (
      <GameOver locale={locale} title="FlagRanker"
        headline={`${totalScore.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')} pts`}
        subline={modeLabel}
        stats={[
          [`${totalScore}/${max}`, t('score', 'score')],
          [`${pct}%`, t('accuracy', 'précision')],
          [MAX_ROUNDS, t('rounds', 'manches')],
        ]}
        onPlayAgain={() => startGame(mode)}
        onSettings={() => setScreen('intro')}
        settingsLabel={t('Change mode', 'Changer de mode')} />
    )
  }

  // ── ROUND FLASH ────────────────────────────────────────────────────────
  if (screen === 'roundflash') return (
    <div style={{ height: 'calc(100dvh - 60px)', backgroundColor: '#0E1726', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-body), system-ui, sans-serif' }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '14px', fontWeight: '700', color: '#A9B4C6', textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '12px' }}>
          {t('Get ready', 'Prépare-toi')}
        </div>
        <div style={{ fontSize: '72px', fontWeight: '800', color: 'white', letterSpacing: '-3px', lineHeight: 1 }}>
          {t(`Round ${round + 1}`, `Manche ${round + 1}`)}
        </div>
        <div style={{ fontSize: '16px', color: '#A9B4C6', marginTop: '16px' }}>{totalScore.toLocaleString()} pts</div>
      </div>
    </div>
  )

  // ── REVEAL ─────────────────────────────────────────────────────────────
  if (screen === 'reveal') return (
    <div className="kf-gs" style={{ backgroundColor: GC.bg }}>
      <style>{GAME_CSS}</style>
      <PlayBar locale={locale} onQuit={() => setShowQuitConfirm(true)} maxWidth="680px"
        center={<span style={{ fontSize: '13px', fontWeight: 700, color: GC.steel, whiteSpace: 'nowrap' }}>{t(`Round ${round}/${MAX_ROUNDS}`, `Manche ${round}/${MAX_ROUNDS}`)}</span>}
        right={<span style={pillStyle(false, GC.gold)}>+{roundScore}</span>} />
      <div className="kf-gs-scroll">
      <div style={{ maxWidth: '680px', width: '100%', margin: '0 auto', padding: '16px 16px 32px' }}>
        <h2 style={{ ...S.pageTitle, marginBottom: '14px' }}>{t('Results', 'Résultats')}</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '28px' }}>
          {results.map((r, i) => {
            const revealed = i < revealStep
            const color = isMin
              ? (r.rawPts <= 30 ? '#22c55e' : r.rawPts <= 60 ? '#f59e0b' : '#ef4444')
              : (r.pts >= 80 ? '#22c55e' : r.pts >= 50 ? '#f59e0b' : r.pts >= 20 ? '#3b82f6' : '#ef4444')
            return (
              <div key={i} style={{ ...S.resultCard, opacity: revealed ? 1 : 0, transform: revealed ? 'translateY(0)' : 'translateY(12px)', transition: 'all 0.35s ease', borderLeftColor: color }}>
                <img src={`https://flagcdn.com/w80/${r.country.code}.png`} style={S.resultFlag} alt="" />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: '800', fontSize: '14px', color: '#0E1726' }}>{locale === 'fr' ? r.country.fr : r.country.en}</div>
                  <div style={{ fontSize: '11px', color: '#8A94A6', marginTop: '2px' }}><GameIcon name={r.attr.icon} size={12} color="#8A94A6" style={{ marginRight: '4px', verticalAlign: '-2px' }} />{locale === 'fr' ? r.attr.fr : r.attr.en}</div>
                  <div style={{ fontSize: '11px', color: '#566173', marginTop: '3px' }}>
                    {t('Value', 'Valeur')}: <strong>{r.attr.format(r.country[r.attr.key])}</strong>
                    {' | '}{t('World rank', 'Rang mondial')}: <strong>#{r.worldRank}/195</strong>
                  </div>
                </div>
                <div style={{ ...S.ptsBadge, backgroundColor: color }}>+{r.pts}</div>
              </div>
            )
          })}
        </div>
        {revealStep >= results.length && (
          <div style={{ textAlign: 'center' }}>
            <button onClick={finishReveal} style={S.btn}>{round >= MAX_ROUNDS ? t('See results', 'Voir le résultat') : t('Next round', 'Manche suivante')}</button>
          </div>
        )}
      </div>
      </div>

      {/* Quit confirm bottom sheet */}
      {showQuitConfirm && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 100, display: 'flex', alignItems: 'flex-end' }}>
          <div style={{ width: '100%', backgroundColor: 'white', borderRadius: '20px 20px 0 0', padding: '24px 20px', paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}>
            <div style={{ width: '36px', height: '4px', backgroundColor: '#E3E7ED', borderRadius: '99px', margin: '0 auto 20px' }} />
            <h3 style={{ margin: '0 0 8px', fontSize: '20px', fontWeight: '800', color: '#0E1726', textAlign: 'center' }}>
              {t('Quit the game?', 'Quitter la partie ?')}
            </h3>
            <p style={{ margin: '0 0 24px', fontSize: '14px', color: '#566173', lineHeight: 1.6, textAlign: 'center' }}>
              {t(`Your score of ${totalScore} pts will be saved.`, `Ton score de ${totalScore} pts sera sauvegardé.`)}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button onClick={() => { setShowQuitConfirm(false); logScore(totalScore); setScreen('end') }}
                style={{ width: '100%', padding: '16px', backgroundColor: GC.navy, color: 'white', border: 'none', borderRadius: '14px', fontSize: '16px', fontWeight: '800', cursor: 'pointer' }}>
                {t('Quit & save', 'Quitter et sauvegarder')}
              </button>
              <button onClick={() => setShowQuitConfirm(false)}
                style={{ width: '100%', padding: '13px', backgroundColor: 'transparent', color: '#0E1726', border: '1.5px solid #E3E7ED', borderRadius: '14px', fontSize: '14px', fontWeight: '700', cursor: 'pointer' }}>
                {t('Keep playing', 'Continuer à jouer')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  // ── PLAYING — OPEN ─────────────────────────────────────────────────────
  if (screen === 'playing' && mode === 'open') return (
    <div className="kf-gs" style={{ backgroundColor: GC.bg }}>
      <style>{GAME_CSS}</style>
      <PlayBar locale={locale} onQuit={() => setShowQuitConfirm(true)} maxWidth="560px"
        center={<span style={{ fontSize: '13px', fontWeight: 700, color: GC.steel, whiteSpace: 'nowrap' }}>{t(`Round ${round}/${MAX_ROUNDS}`, `Manche ${round}/${MAX_ROUNDS}`)}</span>}
        right={<span style={pillStyle(false)}>{totalScore} pts</span>} />
      <div className="kf-gs-scroll">
      <div style={{ maxWidth: '560px', width: '100%', margin: '0 auto', padding: '16px 16px 32px' }}>
        <h2 style={{ ...S.pageTitle, marginBottom: '14px' }}>{t('Rank all 5 flags', 'Classe les 5 drapeaux')}</h2>
        <div style={{ backgroundColor: '#0E1726', borderRadius: '12px', padding: '12px 16px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          {openAttr && <GameIcon name={openAttr.icon} size={24} color={GC.gold} />}
          <div>
            <div style={{ fontSize: '10px', color: '#A9B4C6', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.8px' }}>{t('Attribute', 'Attribut')}</div>
            <div style={{ fontSize: '15px', fontWeight: '800', color: 'white', marginTop: '2px' }}>{openAttr ? (locale === 'fr' ? openAttr.fr : openAttr.en) : ''}</div>
          </div>
        </div>
        <div style={{ fontSize: '12px', color: '#566173', marginBottom: '12px', textAlign: 'center' }}>
          {isMobile
            ? t('#1 = highest value | use the arrows to reorder', '#1 = valeur la plus haute | utilise les flèches pour réordonner')
            : t('#1 = highest value | drag to reorder', '#1 = valeur la plus haute | glisse pour réordonner')}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
          {openOrder.map((code, idx) => {
            const country = countries.find(c => c.code === code)
            if (!country) return null
            const isOver = dragOver === idx
            return (
              <div key={code}
                draggable={!isMobile}
                onDragStart={() => !isMobile && setOpenDragIdx(idx)}
                onDragOver={e => { e.preventDefault(); !isMobile && setDragOver(idx) }}
                onDragLeave={() => !isMobile && setDragOver(null)}
                onDrop={() => !isMobile && openDrop(idx)}
                onDragEnd={() => { !isMobile && setOpenDragIdx(null); !isMobile && setDragOver(null) }}
                style={{ display: 'flex', alignItems: 'center', gap: '10px', backgroundColor: isOver ? '#EFF6FF' : 'white', border: `2px solid ${isOver ? '#3b82f6' : '#E3E7ED'}`, borderRadius: '12px', padding: '10px 14px', cursor: isMobile ? 'default' : 'grab', userSelect: 'none', opacity: openDragIdx === idx ? 0.6 : 1, transition: 'all 0.12s' }}>
                <span style={{ fontSize: '15px', fontWeight: '800', color: '#0E1726', minWidth: '26px' }}>#{idx+1}</span>
                <img src={`https://flagcdn.com/w80/${code}.png`} style={{ height: '30px', borderRadius: '3px', objectFit: 'cover' }} alt="" />
                <span style={{ fontSize: '14px', fontWeight: '700', color: '#0E1726', flex: 1 }}>{locale === 'fr' ? country.fr : country.en}</span>
                {isMobile ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <button onClick={() => moveOpenItem(idx, -1)} disabled={idx === 0}
                      style={{ width: '30px', height: '24px', backgroundColor: idx === 0 ? '#EEF1F5' : '#0E1726', color: idx === 0 ? '#C9D0DA' : 'white', border: 'none', borderRadius: '6px', cursor: idx === 0 ? 'default' : 'pointer', fontSize: '13px', fontWeight: '800', display: 'flex', alignItems: 'center', justifyContent: 'center' }} aria-label={t('Move up', 'Monter')}><GameIcon name="chevronLeft" size={14} color="currentColor" strokeWidth={2.6} style={{ transform: 'rotate(90deg)' }} /></button>
                    <button onClick={() => moveOpenItem(idx, +1)} disabled={idx === openOrder.length - 1}
                      style={{ width: '30px', height: '24px', backgroundColor: idx === openOrder.length - 1 ? '#EEF1F5' : '#0E1726', color: idx === openOrder.length - 1 ? '#C9D0DA' : 'white', border: 'none', borderRadius: '6px', cursor: idx === openOrder.length - 1 ? 'default' : 'pointer', fontSize: '13px', fontWeight: '800', display: 'flex', alignItems: 'center', justifyContent: 'center' }} aria-label={t('Move down', 'Descendre')}><GameIcon name="chevronRight" size={14} color="currentColor" strokeWidth={2.6} style={{ transform: 'rotate(90deg)' }} /></button>
                  </div>
                ) : (
                  <GameIcon name="sort" size={16} color="#8A94A6" />
                )}
              </div>
            )
          })}
        </div>
        <button onClick={submitOpen} style={{ ...S.btn, width: '100%', padding: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
          <GameIcon name="check" size={17} color="currentColor" strokeWidth={2.6} /> {t('Validate ranking', 'Valider le classement')}
        </button>
      </div>
      </div>

      {/* Quit confirm bottom sheet */}
      {showQuitConfirm && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 100, display: 'flex', alignItems: 'flex-end' }}>
          <div style={{ width: '100%', backgroundColor: 'white', borderRadius: '20px 20px 0 0', padding: '24px 20px', paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}>
            <div style={{ width: '36px', height: '4px', backgroundColor: '#E3E7ED', borderRadius: '99px', margin: '0 auto 20px' }} />
            <h3 style={{ margin: '0 0 8px', fontSize: '20px', fontWeight: '800', color: '#0E1726', textAlign: 'center' }}>
              {t('Quit the game?', 'Quitter la partie ?')}
            </h3>
            <p style={{ margin: '0 0 24px', fontSize: '14px', color: '#566173', lineHeight: 1.6, textAlign: 'center' }}>
              {t(`Your score of ${totalScore} pts will be saved.`, `Ton score de ${totalScore} pts sera sauvegardé.`)}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button onClick={() => { setShowQuitConfirm(false); logScore(totalScore); setScreen('end') }}
                style={{ width: '100%', padding: '16px', backgroundColor: GC.navy, color: 'white', border: 'none', borderRadius: '14px', fontSize: '16px', fontWeight: '800', cursor: 'pointer' }}>
                {t('Quit & save', 'Quitter et sauvegarder')}
              </button>
              <button onClick={() => setShowQuitConfirm(false)}
                style={{ width: '100%', padding: '13px', backgroundColor: 'transparent', color: '#0E1726', border: '1.5px solid #E3E7ED', borderRadius: '14px', fontSize: '14px', fontWeight: '700', cursor: 'pointer' }}>
                {t('Keep playing', 'Continuer à jouer')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  // ── PLAYING — MINIMIZE / MAXIMIZE ──────────────────────────────────────
  return (
    <div className="kf-gs" style={{ backgroundColor: GC.bg }}>
      <style>{GAME_CSS}</style>
      <PlayBar locale={locale} onQuit={() => setShowQuitConfirm(true)} maxWidth="860px"
        center={<span style={{ fontSize: '13px', fontWeight: 700, color: GC.steel, whiteSpace: 'nowrap' }}><GameIcon name={isMin ? 'trendDown' : 'trendUp'} size={14} color={GC.steel} style={{ marginRight: '6px', verticalAlign: '-2px' }} />{t(`Round ${round}/${MAX_ROUNDS} | ${currentIdx+1}/5`, `Manche ${round}/${MAX_ROUNDS} | ${currentIdx+1}/5`)}</span>}
        right={<span style={pillStyle(false)}>{totalScore} pts</span>} />
      <div className="kf-gs-scroll">
      <div style={{ maxWidth: '860px', width: '100%', margin: '0 auto', padding: '16px 16px 32px' }}>
        <h2 style={{ ...S.pageTitle, marginBottom: '12px' }}>
          {isMobile
            ? t('Tap a slot, then tap the flag', 'Touche un slot, puis le drapeau')
            : t('Drag and drop the flag in a slot', 'Glisse-dépose le drapeau dans un slot')}
        </h2>
        <div style={{ display: 'flex', gap: '6px', marginBottom: '22px' }}>
          {[0,1,2,3,4].map(i => <div key={i} style={{ flex: 1, height: '5px', borderRadius: '3px', backgroundColor: i < currentIdx ? '#0E1726' : i === currentIdx ? '#A9B4C6' : '#E3E7ED', transition: 'all 0.3s' }} />)}
        </div>

        {isMobile ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <div style={S.panelLabel}>{t('Current flag', 'Drapeau actuel')}</div>
              <div onClick={handleFlagTapMobile} style={{ ...S.flagCard, cursor: selectedSlot !== null ? 'pointer' : 'default', border: selectedSlot !== null ? '2px solid #A9B4C6' : '1px solid #E3E7ED', boxShadow: selectedSlot !== null ? '0 0 0 3px rgba(158,183,229,0.3)' : '0 2px 12px rgba(0,0,0,0.08)', transition: 'all 0.15s' }}>
                <img src={`https://flagcdn.com/w320/${currentCountry?.code}.png`} alt={currentCountry?.en} style={S.flagImg} />
                <div style={{ padding: '10px 12px 12px' }}>
                  <div style={{ fontSize: '13px', fontWeight: '800', color: '#0E1726' }}>{currentCountry ? (locale === 'fr' ? currentCountry.fr : currentCountry.en) : ''}</div>
                  {selectedSlot !== null && (
                    <div style={{ fontSize: '11px', color: '#A9B4C6', marginTop: '4px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <GameIcon name="target" size={13} color="#A9B4C6" /> {t(`Tap to place in slot #${selectedSlot + 1}`, `Tape pour placer dans le slot #${selectedSlot + 1}`)}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div>
              <div style={S.panelLabel}>
                {selectedSlot !== null
                  ? t(`Slot #${selectedSlot + 1} selected. Now tap the flag above`, `Slot #${selectedSlot + 1} sélectionné. Tape le drapeau ci-dessus`)
                  : t('Tap a slot to select it', 'Tape un slot pour le sélectionner')}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {attrs.map((attr, slotIdx) => {
                  const placed = placements[slotIdx]
                  const isSelected = selectedSlot === slotIdx
                  const taken = !!placed
                  return (
                    <div key={slotIdx} onClick={() => handleSlotTap(slotIdx)}
                      style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '12px', minHeight: '58px', cursor: taken ? 'default' : 'pointer', transition: 'all 0.12s',
                        border: taken ? '2px solid #0E1726' : isSelected ? '2px solid #A9B4C6' : '2px solid #E3E7ED',
                        backgroundColor: taken ? '#0E1726' : isSelected ? '#EFF6FF' : 'white',
                        boxShadow: isSelected ? '0 0 0 3px rgba(158,183,229,0.25)' : 'none' }}>
                      <div style={{ width: '30px', height: '30px', borderRadius: '7px', backgroundColor: taken ? 'rgba(255,255,255,0.15)' : isSelected ? '#BFDBFE' : '#EEF1F5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '800', color: taken ? 'white' : '#0E1726', flexShrink: 0 }}>#{slotIdx+1}</div>
                      {taken ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
                          <img src={`https://flagcdn.com/w80/${placed.country.code}.png`} style={{ height: '26px', borderRadius: '3px', objectFit: 'cover' }} alt="" />
                          <div>
                            <div style={{ fontSize: '13px', fontWeight: '800', color: 'white' }}>{locale === 'fr' ? placed.country.fr : placed.country.en}</div>
                            <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.65)', marginTop: '1px' }}><GameIcon name={placed.attr.icon} size={11} color="rgba(255,255,255,0.65)" style={{ marginRight: '4px', verticalAlign: '-2px' }} />{locale === 'fr' ? placed.attr.fr : placed.attr.en}</div>
                          </div>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
                          <GameIcon name={attr.icon} size={18} color={GC.navy} />
                          <div>
                            <div style={{ fontSize: '12px', fontWeight: '700', color: isSelected ? '#1d4ed8' : '#0E1726' }}>{locale === 'fr' ? attr.fr : attr.en}</div>
                            <div style={{ fontSize: '10px', color: isSelected ? '#3b82f6' : '#8A94A6', marginTop: '1px' }}>
                              {isSelected ? t('Now tap the flag', 'Tape le drapeau') : t('Tap to select', 'Tape pour sélectionner')}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: '18px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div style={{ width: '190px', flexShrink: 0 }}>
              <div style={S.panelLabel}>{t('Drag this flag', 'Glisse ce drapeau')}</div>
              <div draggable onDragStart={() => setDragging(true)} onDragEnd={() => { setDragging(false); setDragOver(null) }}
                style={{ ...S.flagCard, cursor: 'grab', opacity: dragging ? 0.5 : 1, transform: dragging ? 'scale(0.95) rotate(-1deg)' : 'scale(1)', transition: 'all 0.15s', boxShadow: dragging ? '0 20px 48px rgba(0,0,0,0.2)' : '0 2px 12px rgba(0,0,0,0.08)' }}>
                <img src={`https://flagcdn.com/w320/${currentCountry?.code}.png`} alt={currentCountry?.en} style={S.flagImg} draggable={false} />
                <div style={{ padding: '10px 12px 12px' }}>
                  <div style={{ fontSize: '13px', fontWeight: '800', color: '#0E1726' }}>{currentCountry ? (locale === 'fr' ? currentCountry.fr : currentCountry.en) : ''}</div>
                </div>
              </div>
              {Object.keys(placements).length > 0 && (
                <div style={{ marginTop: '12px' }}>
                  <div style={S.panelLabel}>{t('Placed', 'Placés')}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {Object.entries(placements).map(([slot, { country, attr }]) => (
                      <div key={slot} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '5px 8px', backgroundColor: 'white', borderRadius: '7px', border: '1px solid #E3E7ED' }}>
                        <span style={{ fontSize: '10px', fontWeight: '800', color: '#0E1726', minWidth: '14px' }}>#{+slot+1}</span>
                        <img src={`https://flagcdn.com/w40/${country.code}.png`} style={{ height: '13px', borderRadius: '2px' }} alt="" />
                        <span style={{ fontSize: '10px', color: '#566173', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{locale === 'fr' ? country.fr : country.en}</span>
                        <GameIcon name={attr.icon} size={12} color={GC.muted} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div style={{ flex: 1, minWidth: '260px' }}>
              <div style={S.panelLabel}>
                {isMin ? t('Slot 1 = lowest rank scores best', 'Slot 1 = rang le plus bas = meilleur') : t('Slot 1 = best attribute score', 'Slot 1 = meilleur score attribut')}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {attrs.map((attr, slotIdx) => {
                  const placed = placements[slotIdx]
                  const isOver = dragOver === slotIdx
                  const taken  = !!placed
                  return (
                    <div key={slotIdx}
                      onDragOver={e => { e.preventDefault(); if (!taken) setDragOver(slotIdx) }}
                      onDragLeave={() => setDragOver(null)}
                      onDrop={e => { e.preventDefault(); setDragOver(null); if (!taken) handleSlotDrop(slotIdx) }}
                      style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '12px', minHeight: '58px',
                        border: `2px solid ${taken ? '#0E1726' : isOver ? '#A9B4C6' : '#E3E7ED'}`,
                        backgroundColor: taken ? '#0E1726' : isOver ? '#EFF6FF' : 'white',
                        transform: isOver && !taken ? 'scale(1.01)' : 'scale(1)', transition: 'all 0.12s' }}>
                      <div style={{ width: '30px', height: '30px', borderRadius: '7px', backgroundColor: taken ? 'rgba(255,255,255,0.15)' : isOver ? '#BFDBFE' : '#EEF1F5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '800', color: taken ? 'white' : '#0E1726', flexShrink: 0 }}>#{slotIdx+1}</div>
                      {taken ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
                          <img src={`https://flagcdn.com/w80/${placed.country.code}.png`} style={{ height: '26px', borderRadius: '3px', objectFit: 'cover' }} alt="" />
                          <div>
                            <div style={{ fontSize: '13px', fontWeight: '800', color: 'white' }}>{locale === 'fr' ? placed.country.fr : placed.country.en}</div>
                            <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.65)', marginTop: '1px' }}><GameIcon name={placed.attr.icon} size={11} color="rgba(255,255,255,0.65)" style={{ marginRight: '4px', verticalAlign: '-2px' }} />{locale === 'fr' ? placed.attr.fr : placed.attr.en}</div>
                          </div>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
                          <GameIcon name={attr.icon} size={18} color={GC.navy} />
                          <div>
                            <div style={{ fontSize: '12px', fontWeight: '700', color: '#0E1726' }}>{locale === 'fr' ? attr.fr : attr.en}</div>
                            <div style={{ fontSize: '10px', color: isOver ? '#3b82f6' : '#8A94A6', marginTop: '1px' }}>{isOver ? t('Drop here!', 'Dépose ici !') : t('Drag & drop the flag here', 'Glisse-dépose le drapeau ici')}</div>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </div>
      </div>

      {/* Quit confirm bottom sheet */}
      {showQuitConfirm && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 100, display: 'flex', alignItems: 'flex-end' }}>
          <div style={{ width: '100%', backgroundColor: 'white', borderRadius: '20px 20px 0 0', padding: '24px 20px', paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}>
            <div style={{ width: '36px', height: '4px', backgroundColor: '#E3E7ED', borderRadius: '99px', margin: '0 auto 20px' }} />
            <h3 style={{ margin: '0 0 8px', fontSize: '20px', fontWeight: '800', color: '#0E1726', textAlign: 'center' }}>
              {t('Quit the game?', 'Quitter la partie ?')}
            </h3>
            <p style={{ margin: '0 0 24px', fontSize: '14px', color: '#566173', lineHeight: 1.6, textAlign: 'center' }}>
              {t(`Your score of ${totalScore} pts will be saved.`, `Ton score de ${totalScore} pts sera sauvegardé.`)}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button onClick={() => { setShowQuitConfirm(false); logScore(totalScore); setScreen('end') }}
                style={{ width: '100%', padding: '16px', backgroundColor: GC.navy, color: 'white', border: 'none', borderRadius: '14px', fontSize: '16px', fontWeight: '800', cursor: 'pointer' }}>
                {t('Quit & save', 'Quitter et sauvegarder')}
              </button>
              <button onClick={() => setShowQuitConfirm(false)}
                style={{ width: '100%', padding: '13px', backgroundColor: 'transparent', color: '#0E1726', border: '1.5px solid #E3E7ED', borderRadius: '14px', fontSize: '14px', fontWeight: '700', cursor: 'pointer' }}>
                {t('Keep playing', 'Continuer à jouer')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

const S = {
  page:       { minHeight: '100dvh', backgroundColor: '#F6F7F9', fontFamily: 'var(--font-body, system-ui)', paddingTop: '28px', paddingBottom: '48px' },
  card:       { maxWidth: '480px', margin: '0 auto', backgroundColor: 'white', borderRadius: '20px', border: '1px solid #E3E7ED', padding: '36px 32px', textAlign: 'center', boxShadow: '0 8px 32px rgba(0,0,0,0.07)' },
  title:      { fontSize: '28px', fontWeight: '800', color: '#0E1726', margin: '0 0 8px', letterSpacing: '-1px' },
  header:     { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '16px', gap: '12px' },
  roundLabel: { fontSize: '11px', fontWeight: '700', color: '#A9B4C6', textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: '3px' },
  pageTitle:  { fontSize: '22px', fontWeight: '800', color: '#0E1726', margin: 0, letterSpacing: '-0.5px' },
  scorePill:  { backgroundColor: '#0E1726', borderRadius: '12px', padding: '10px 14px', textAlign: 'center', flexShrink: 0 },
  panelLabel: { fontSize: '10px', fontWeight: '800', color: '#8A94A6', textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: '8px' },
  flagCard:   { backgroundColor: 'white', borderRadius: '12px', border: '1px solid #E3E7ED', overflow: 'hidden', userSelect: 'none' },
  flagImg:    { width: '100%', aspectRatio: '3/2', objectFit: 'contain', display: 'block', backgroundColor: '#F6F7F9', padding: '6px' },
  resultCard: { backgroundColor: 'white', borderRadius: '12px', border: '1px solid #E3E7ED', borderLeft: '4px solid', padding: '12px 14px', display: 'flex', alignItems: 'center', gap: '12px' },
  resultFlag: { height: '30px', borderRadius: '3px', objectFit: 'cover', flexShrink: 0 },
  ptsBadge:   { borderRadius: '7px', padding: '5px 10px', fontSize: '13px', fontWeight: '800', color: 'white', flexShrink: 0 },
  btn:        { backgroundColor: '#0E1726', color: 'white', border: 'none', borderRadius: '12px', padding: '13px 28px', fontSize: '15px', fontWeight: '800', cursor: 'pointer', letterSpacing: '-0.3px' },
  btnSec:     { backgroundColor: 'white', color: '#0E1726', border: '2px solid #0E1726', borderRadius: '12px', padding: '11px 22px', fontSize: '14px', fontWeight: '800', cursor: 'pointer' },
}