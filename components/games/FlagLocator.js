'use client'

// components/games/FlagLocator.js
//
// CHANGEMENT PRINCIPAL — selection en deux temps.
// Avant, un tap validait immediatement : un doigt qui derape de trois pixels
// sur un petit pays coutait une erreur sur trois, sans recours. Desormais un
// tap SELECTIONNE (lisere dore), et rien n'est valide tant que le joueur n'a
// pas confirme. Retoucher un autre pays deplace simplement la selection.
//
// Le nom du pays selectionne n'est affiche qu'en mode Normal : en Difficile et
// Extreme toute la carte est cliquable, donc l'afficher reviendrait a donner la
// reponse et permettrait de tatonner jusqu'a trouver.

import { useState, useEffect, useRef, useCallback } from 'react'
import { useLocale } from 'next-intl'
import * as d3 from 'd3'
import * as topojson from 'topojson-client'
import { createClient } from '@/lib/supabase-client'
import { trackGameStart, trackGameComplete } from '@/lib/trackGame'
import PageLoader from '@/components/PageLoader'
import { COUNTRY_DATA, CONTINENTS, NUM_TO_CODE, codesForZone } from '@/lib/flagLocatorData'
import GameIcon from '@/components/games/GameIcon'
import { GameSetup, SetupSection, ModeCards, ChipGroup, GameOver, PlayBar, Hearts, pillStyle, GC, GAME_CSS } from '@/components/games/GameSetup'

const DS = {
  navy: '#0E1726', navyDark: '#0E1726', gold: '#F4B400', red: '#D62828',
  green: '#12804A', bg: '#F6F7F9', surface: '#FFFFFF', border: '#E3E7ED',
  muted: '#566173', white: '#FFFFFF',
}

// Map state colors
const MAP = {
  ocean:       '#0E1726',           // background
  locked:      '#243B55',           // not in play (normal mode) — non-clickable
  selectable:  '#E8ECF2',           // clickable, not yet found
  selectableHover: '#FFFFFF',
  validated:   '#5B6B7E',           // found (greyed)
  stroke:      'rgba(14,23,38,0.55)',
  wrong:       '#D62828',
  reveal:      '#12804A',
  selected:    '#F4B400',           // pays choisi, en attente de validation
}

// Small countries: a tiny or invisible shape gets a round tap target on top.
// Coordinates for the ones whose centroid falls in open sea (spread archipelagos)
// or that are missing from world-atlas 50m (Tuvalu). [lon, lat]
const MARKER_AT = {
  tv: [179.2, -8.52], ki: [173.0, 1.33], fm: [158.16, 6.92], mh: [171.38, 7.09],
  to: [-175.2, -21.14], ws: [-171.75, -13.83], pw: [134.48, 7.5], mv: [73.51, 4.18],
  sc: [55.45, -4.62], km: [43.26, -11.7], st: [6.73, 0.33], mu: [57.55, -20.2],
}
const TINY_PX = 60          // projected area (px²) under which a country gets a marker
const MARKER_R = 6          // marker radius on screen, px (hit area is larger)

const COUNT_OPTIONS = [12, 24, 48, 'all']
const MODES = [
  { key: 'normal',  icon: 'target',  en: 'Normal',  fr: 'Normal',  descEn: 'Only the picked countries are clickable', descFr: 'Seuls les pays tirés sont cliquables' },
  { key: 'hard',    icon: 'map', en: 'Hard',    fr: 'Difficile', descEn: 'Whole map clickable; found ones grey out', descFr: 'Toute la carte cliquable ; les trouvés se grisent' },
  { key: 'extreme', icon: 'bolt', en: 'Extreme', fr: 'Extrême',  descEn: 'Whole map clickable; no visual feedback', descFr: 'Toute la carte cliquable ; aucun retour visuel' },
]
const MAX_ERRORS = 3

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
function fmtTime(s) {
  const m = Math.floor(s / 60), sec = s % 60
  return `${m}:${String(sec).padStart(2, '0')}`
}

export default function FlagLocator() {
  const locale = useLocale()
  const t = (en, fr) => (locale === 'fr' ? fr : en)

  const [screen, setScreen]   = useState('setup')   // setup | playing | result
  const [zone, setZone]       = useState('africa')
  const [count, setCount]     = useState(12)
  const [mode, setMode]       = useState('normal')

  // world-atlas
  const [features, setFeatures] = useState(null)     // all country features
  const [mapLoading, setMapLoading] = useState(true)

  // game state
  const [targets, setTargets]   = useState([])       // ordered codes to find
  const [idx, setIdx]           = useState(0)
  const [found, setFound]       = useState([])       // codes found (in order)
  const [errors, setErrors]     = useState(0)
  const [elapsed, setElapsed]   = useState(0)
  const [revealCode, setRevealCode] = useState(null) // flash green on game over
  const [selected, setSelected] = useState(null)     // pays choisi, non valide

  const foundSet   = useRef(new Set())
  const timerRef   = useRef(null)
  const svgRef     = useRef(null)
  const gRef       = useRef(null)
  const pathByCode = useRef({})       // code -> SVGPathElement
  const markerByCode = useRef({})     // code -> marker <g> for tiny countries
  const nameByCode = useRef({})       // code -> nom issu du world-atlas (repli)
  const zoomRef    = useRef(null)
  const stateRef   = useRef({})       // latest game state for click handler

  const current = targets[idx] || null

  // ── Load world-atlas once ───────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json')
      .then(r => r.json())
      .then(world => {
        if (cancelled) return
        const feats = topojson.feature(world, world.objects.countries).features
        setFeatures(feats)
        setMapLoading(false)
      })
      .catch(() => { if (!cancelled) setMapLoading(false) })
    return () => { cancelled = true }
  }, [])

  // ── Timer ───────────────────────────────────────────────────────────────
  const startTimer = useCallback(() => {
    clearInterval(timerRef.current)
    timerRef.current = setInterval(() => setElapsed(e => e + 1), 1000)
  }, [])
  const stopTimer = useCallback(() => clearInterval(timerRef.current), [])
  useEffect(() => () => clearInterval(timerRef.current), [])

  // ── Start a game ────────────────────────────────────────────────────────
  function startGame() {
    const zoneCodes = codesForZone(zone).filter(c => COUNTRY_DATA[c])
    const n = count === 'all' ? zoneCodes.length : Math.min(count, zoneCodes.length)
    const picked = shuffle(zoneCodes).slice(0, n)
    foundSet.current = new Set()
    trackGameStart('flag-locator', () => ({ scope: zone, difficulty: mode, modeKey: `flag_locator_${zone}_${mode}`, questionCount: n }))
    setTargets(picked); setIdx(0); setFound([]); setErrors(0); setElapsed(0)
    setRevealCode(null); setSelected(null)
    setScreen('playing')
    startTimer()
  }

  // ── Build the SVG map when entering play / zone known ────────────────────
  useEffect(() => {
    if (screen !== 'playing' || !features || !svgRef.current) return
    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()
    pathByCode.current = {}
    markerByCode.current = {}
    nameByCode.current = {}

    const wrap = svgRef.current.parentElement
    const W = wrap.clientWidth, H = wrap.clientHeight
    svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`)

    const zoneCodes = new Set(codesForZone(zone))
    // numeric ids in zone -> show those features; project fit to zone
    const zoneFeatures = features.filter(f => {
      const code = NUM_TO_CODE[parseInt(f.id)]
      return code && zoneCodes.has(code)
    })
    if (zoneFeatures.length === 0) return

    const proj = d3.geoMercator()
    const fc = { type: 'FeatureCollection', features: zoneFeatures }
    proj.fitExtent([[12, 12], [W - 12, H - 12]], fc)
    const pathGen = d3.geoPath().projection(proj)

    const g = svg.append('g')
    gRef.current = g.node()

    zoneFeatures.forEach(f => {
      const code = NUM_TO_CODE[parseInt(f.id)]
      if (f.properties?.name) nameByCode.current[code] = f.properties.name
      const p = g.append('path')
        .attr('d', pathGen(f) || '')
        .attr('stroke', MAP.stroke)
        .attr('stroke-width', 0.8)
        .attr('stroke-linejoin', 'round')
        .attr('vector-effect', 'non-scaling-stroke')
        .style('cursor', 'default')
        // Un tap ne fait plus que selectionner : la validation est explicite.
        .on('click', (ev) => { ev.stopPropagation(); setSelected(code) })
      pathByCode.current[code] = p.node()
    })

    // Tap targets for tiny or missing countries (Vatican, Tonga, Tuvalu…)
    const mg = svg.append('g')
    const markers = []
    const byCode = Object.fromEntries(zoneFeatures.map(f => [NUM_TO_CODE[parseInt(f.id)], f]))
    zoneCodes.forEach(code => {
      if (!COUNTRY_DATA[code]) return
      const f = byCode[code]
      if (f && pathGen.area(f) >= TINY_PX) return
      const lonlat = MARKER_AT[code] || (f ? d3.geoCentroid(f) : null)
      const xy = lonlat && proj(lonlat)
      if (!xy || !isFinite(xy[0]) || !isFinite(xy[1])) return
      const m = mg.append('g').attr('class', 'kf-marker')
        .on('click', (ev) => { ev.stopPropagation(); setSelected(code) })
      m.append('circle').attr('class', 'hit').attr('r', MARKER_R * 2.2).attr('fill', 'transparent')
      m.append('circle').attr('class', 'dot').attr('r', MARKER_R)
        .attr('stroke', '#FFFFFF').attr('stroke-width', 1.5)
      markers.push({ m, xy })
      markerByCode.current[code] = m.node()
    })
    const placeMarkers = (tr) => markers.forEach(({ m, xy }) => {
      const [x, y] = tr.apply(xy)
      m.attr('transform', `translate(${x},${y})`)
    })
    placeMarkers(d3.zoomIdentity)

    // Cliquer l'ocean annule la selection en cours.
    svg.on('click', () => setSelected(null))

    // zoom / pan (markers stay the same size on screen)
    const zoom = d3.zoom().scaleExtent([1, 12]).on('zoom', (ev) => {
      g.attr('transform', ev.transform)
      placeMarkers(ev.transform)
    })
    zoomRef.current = zoom
    svg.call(zoom).on('dblclick.zoom', null)

    recolor()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, features, zone])

  // keep latest state for the imperative click handler
  useEffect(() => {
    stateRef.current = { current, mode, targetsSet: new Set(targets), revealCode }
    recolor()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, mode, targets, found, revealCode, errors, selected])

  // Clavier : Entree valide, Echap annule.
  useEffect(() => {
    if (screen !== 'playing') return
    const onKey = (e) => {
      if (e.key === 'Enter' && selected) { e.preventDefault(); validateSelection() }
      if (e.key === 'Escape') setSelected(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, selected, idx, errors, found, targets])

  // ── Recolor all paths based on state ─────────────────────────────────────
  function recolor() {
    const tg = new Set(targets)
    const codes = new Set([...Object.keys(pathByCode.current), ...Object.keys(markerByCode.current)])
    codes.forEach(code => {
      const node = pathByCode.current[code]
      const isFound = foundSet.current.has(code)
      const inPlay  = mode === 'normal' ? tg.has(code) : true
      let fill, clickable
      if (revealCode && code === revealCode) { fill = MAP.reveal; clickable = false }
      else if (isFound) {
        fill = mode === 'extreme' ? MAP.selectable : MAP.validated
        clickable = mode === 'extreme'   // extreme: still clickable (no feedback)
      } else if (inPlay) { fill = MAP.selectable; clickable = true }
      else { fill = MAP.locked; clickable = false }

      // La selection prime visuellement : lisere dore epais, bien lisible
      // meme sur un pays de quelques pixels.
      const isSel = selected === code && !revealCode
      if (node) {
        node.setAttribute('fill', isSel ? MAP.selected : fill)
        node.setAttribute('stroke', isSel ? DS.navyDark : MAP.stroke)
        node.setAttribute('stroke-width', isSel ? 2.5 : 0.8)
        node.style.pointerEvents = clickable ? 'auto' : 'none'
        node.style.cursor = clickable ? 'pointer' : 'default'
      }

      const mk = markerByCode.current[code]
      if (mk) {
        const dot = mk.querySelector('.dot')
        dot.setAttribute('fill', isSel ? MAP.selected : fill)
        dot.setAttribute('stroke', isSel ? DS.navyDark : '#FFFFFF')
        dot.setAttribute('stroke-width', isSel ? 2.5 : 1.5)
        mk.style.pointerEvents = clickable ? 'auto' : 'none'
        mk.style.cursor = clickable ? 'pointer' : 'default'
      }
    })
  }

  // ── Validation explicite ─────────────────────────────────────────────────
  function validateSelection() {
    const code = selected
    if (!code || !current || screen !== 'playing') return
    setSelected(null)

    if (code === current) {
      foundSet.current.add(code)
      const nextFound = [...found, code]
      setFound(nextFound)
      flash(code, MAP.validated)
      if (idx + 1 >= targets.length) endGame(nextFound, errors)
      else setIdx(i => i + 1)
    } else {
      flash(code, MAP.wrong)
      const e = errors + 1
      setErrors(e)
      if (e >= MAX_ERRORS) {
        setRevealCode(current)
        setTimeout(() => endGame(found, e), 1400)
      }
    }
  }

  function flash(code, color) {
    const node = pathByCode.current[code]
    const dot = markerByCode.current[code]?.querySelector('.dot')
    if (!node && !dot) return
    const prev = node?.getAttribute('fill')
    node?.setAttribute('fill', color)
    dot?.setAttribute('fill', color)
    setTimeout(() => { if (!revealCode) recolor(); else node?.setAttribute('fill', prev) }, 350)
  }

  // ── Zoom pilote par boutons ──────────────────────────────────────────────
  // Le pincement seul n'etait signale par rien, et restait delicat au doigt.
  function zoomBy(k) {
    if (!svgRef.current || !zoomRef.current) return
    d3.select(svgRef.current).transition().duration(220).call(zoomRef.current.scaleBy, k)
  }
  function zoomReset() {
    if (!svgRef.current || !zoomRef.current) return
    d3.select(svgRef.current).transition().duration(300).call(zoomRef.current.transform, d3.zoomIdentity)
  }

  function endGame(foundList, errs) {
    stopTimer()
    const pct = targets.length ? Math.round((foundList.length / targets.length) * 100) : 0
    saveRun(pct, elapsed, foundList.length, targets.length, errs)
    setScreen('result')
  }

  function quitGame() { endGame(found, errors) }

  // ── Persistence (aligned with game_scores_log pattern) ───────────────────
  async function saveRun(pct, time, foundN, total, errs) {
    trackGameComplete('flag-locator', () => ({ score: pct, correct: foundN, questionCount: total }))
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const score = pct                                  // 0–100
      // Une partie a zero trouve ne merite pas d'entrer au classement.
      if (score <= 0) return
      await supabase.from('game_scores_log').insert({
        user_id: user.id, game: 'flag-locator', score, played_at: new Date().toISOString(),
      })
      // best run per zone/mode (optional refinement later)
      await supabase.from('game_scores').upsert({
        user_id: user.id, mode: `flag_locator_${zone}_${mode}`,
        best_streak: foundN, best_duration: time,
      })
    } catch (e) { /* not signed in / offline — silent */ }
  }

  // ── RENDER ───────────────────────────────────────────────────────────────
  if (mapLoading) return <PageLoader label={t('Loading map…', 'Chargement de la carte…')} />

  // SETUP
  if (screen === 'setup') {
    return (
      <GameSetup locale={locale} title="FlagLocator"
        description={t('See a flag, tap the right country on the map, then confirm. Fastest with fewest errors wins.',
          'Tu vois un drapeau, touche le bon pays sur la carte, puis valide. Le plus rapide avec le moins d\u2019erreurs gagne.')}
        onPlay={startGame}
        footnote={t('3 errors and the round ends', '3 erreurs et la partie s\u2019arrête')}>
        <SetupSection label={t('Mode', 'Mode')}>
          <ModeCards value={mode} onChange={setMode}
            options={MODES.map(m => ({ key: m.key, icon: m.icon, label: t(m.en, m.fr), desc: t(m.descEn, m.descFr) }))} />
        </SetupSection>
        <SetupSection label={t('Zone', 'Zone')}>
          <ChipGroup value={zone} onChange={setZone} options={[
            { key: 'world', label: `${t('World', 'Monde')} | 197` },
            ...CONTINENTS.map(c => ({ key: c.slug, label: `${t(c.en, c.fr)} | ${c.count}` })),
          ]} />
        </SetupSection>
        <SetupSection label={t('How many flags', 'Combien de drapeaux')}>
          <ChipGroup value={count} onChange={setCount} options={COUNT_OPTIONS.map(n => ({ key: n, label: n === 'all' ? t('All', 'Tous') : String(n) }))} />
        </SetupSection>
      </GameSetup>
    )
  }

  // RESULT
  if (screen === 'result') {
    const pct = targets.length ? Math.round((found.length / targets.length) * 100) : 0
    const zoneLabel = t(CONTINENTS.find(c => c.slug === zone)?.en || 'World', CONTINENTS.find(c => c.slug === zone)?.fr || 'Monde')
    return (
      <GameOver locale={locale} title="FlagLocator"
        headline={found.length === targets.length ? t('Completed', 'Terminé') : t('Game over', 'Partie terminée')}
        subline={`${zoneLabel} | ${MODES.find(m => m.key === mode)[locale === 'fr' ? 'fr' : 'en']}`}
        stats={[
          [`${found.length}/${targets.length}`, t('found', 'trouvés')],
          [`${pct}%`, t('accuracy', 'réussite')],
          [fmtTime(elapsed), t('time', 'temps')],
        ]}
        onPlayAgain={startGame}
        onSettings={() => setScreen('setup')} />
    )
  }

  // PLAYING
  const flagCode = current
  return (
    <div className="kf-gs" style={{ backgroundColor: MAP.ocean, touchAction: 'none' }}>
      <style>{GAME_CSS}</style>
      <PlayBar locale={locale} maxWidth="1100px" onQuit={quitGame}
        center={<span style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <span style={{ width: '60px', height: '40px', flexShrink: 0, borderRadius: '6px', overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {flagCode && <img src={`https://flagcdn.com/w160/${flagCode}.png`} alt={t('Flag to find', 'Drapeau à trouver')} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />}
          </span>
          <span className="kf-hide-narrow" style={{ fontSize: '15px', fontWeight: 800, color: 'white', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t('Where is it?', 'Où est-il ?')}</span>
        </span>}
        right={<>
          <Hearts lives={MAX_ERRORS - errors} max={MAX_ERRORS} size={16} label={t(`${MAX_ERRORS - errors} tries left`, `${MAX_ERRORS - errors} essais restants`)} />
          <span style={pillStyle(false)}>{Math.min(idx + 1, targets.length)}/{targets.length}</span>
          <span style={pillStyle(false)}><GameIcon name="clock" size={13} color={GC.steel} />{fmtTime(elapsed)}</span>
        </>} />

      {/* Map fills the rest */}
      <div style={{ flex: 1, position: 'relative', minHeight: 0, backgroundColor: MAP.ocean }}>
        <svg ref={svgRef} style={{ display: 'block', width: '100%', height: '100%', touchAction: 'none' }} />

        {/* Commandes de zoom : le pincement seul n'etait annonce par rien. */}
        <div style={{ position: 'absolute', top: '10px', right: '10px', display: 'flex', flexDirection: 'column', gap: '6px', zIndex: 6 }}>
          {[
            { label: 'plus', act: () => zoomBy(1.6), aria: t('Zoom in', 'Zoomer') },
            { label: 'minus', act: () => zoomBy(1 / 1.6), aria: t('Zoom out', 'Dézoomer') },
          ].map(b => (
            <button key={b.label} onClick={b.act} aria-label={b.aria}
              style={{ width: '44px', height: '44px', borderRadius: '12px', border: 'none', cursor: 'pointer',
                       backgroundColor: 'rgba(255,255,255,0.92)', color: DS.navy, fontSize: '22px', fontWeight: 800,
                       lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12" />{b.label === 'plus' && <line x1="12" y1="5" x2="12" y2="19" />}</svg>
            </button>
          ))}
          <button onClick={zoomReset} aria-label={t('Reset view', 'Recentrer')}
            style={{ width: '44px', height: '44px', borderRadius: '12px', border: 'none', cursor: 'pointer',
                     backgroundColor: 'rgba(255,255,255,0.92)', color: DS.navy,
                     display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9V5a2 2 0 0 1 2-2h4M21 9V5a2 2 0 0 0-2-2h-4M3 15v4a2 2 0 0 0 2 2h4M21 15v4a2 2 0 0 1-2 2h-4" />
            </svg>
          </button>
        </div>

        {/* Barre de confirmation — rien n'est valide sans ce bouton. */}
        {selected && (
          <div style={{
            position: 'absolute', left: '12px', right: '12px',
            bottom: 'calc(12px + env(safe-area-inset-bottom))', zIndex: 7,
            backgroundColor: DS.surface, borderRadius: '16px', padding: '12px 14px',
            display: 'flex', alignItems: 'center', gap: '12px',
            boxShadow: '0 16px 48px rgba(0,0,0,0.35)',
          }}>
            <span style={{
              width: '14px', height: '14px', borderRadius: '4px', flexShrink: 0,
              backgroundColor: MAP.selected, border: `1px solid ${DS.navyDark}`,
            }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.1em', color: DS.muted, textTransform: 'uppercase' }}>
                {t('Your pick', 'Ton choix')}
              </div>
              <div style={{ fontSize: '16px', fontWeight: 800, color: DS.navy, lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {/* Never show the picked country's name: it would give the answer away in every mode */}
                {t('Country selected', 'Pays sélectionné')}
              </div>
            </div>
            <button onClick={() => setSelected(null)}
              style={{ padding: '11px 16px', borderRadius: '12px', minHeight: '44px',
                       border: `1.5px solid ${DS.border}`, backgroundColor: 'transparent',
                       color: DS.navy, fontSize: '14px', fontWeight: 700, cursor: 'pointer' }}>
              {t('Cancel', 'Annuler')}
            </button>
            <button onClick={validateSelection}
              style={{ padding: '11px 20px', borderRadius: '12px', minHeight: '44px',
                       border: 'none', backgroundColor: DS.navy, color: '#fff',
                       fontSize: '14px', fontWeight: 800, cursor: 'pointer' }}>
              {t('Confirm', 'Valider')}
            </button>
          </div>
        )}

        {/* Aide discrete tant que rien n'est selectionne. */}
        {!selected && !revealCode && (
          <div style={{
            position: 'absolute', left: '50%', transform: 'translateX(-50%)',
            bottom: 'calc(14px + env(safe-area-inset-bottom))', zIndex: 6,
            backgroundColor: 'rgba(14,23,38,0.72)', color: 'rgba(255,255,255,0.9)',
            padding: '7px 14px', borderRadius: '9999px', fontSize: '12px', fontWeight: 600,
            whiteSpace: 'nowrap', pointerEvents: 'none',
          }}>
            {t('Tap a country, then confirm', 'Touche un pays, puis valide')}
          </div>
        )}
      </div>
    </div>
  )
}
