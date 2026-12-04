'use client'

// Identifier un drapeau par photo.
// Ouverture : window.dispatchEvent(new CustomEvent('kf:photo-id')) depuis n'importe quelle page
// (bouton appareil photo de l'en-tête, recherche et bloc de l'accueil).
//
// Étapes : choisir une photo → cadrer le drapeau → résultats (comparaison sur l'appareil
// avec l'index public/data/flag-index.*, voir lib/flagMatch.js) → si rien ne correspond,
// proposer le drapeau ou demander au forum « Quel est ce drapeau ? ».
// La photo n'est envoyée nulle part, sauf si la personne choisit de la proposer ou de la publier.

import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocale } from 'next-intl'
import Link from 'next/link'
import { createClient } from '@/lib/supabase-client'
import { identify as findFlags, SRC } from '@/lib/flagMatch'
import { flagHref } from '@/lib/thematicFlags'
import { track } from '@/lib/track'
import FlagSubmitModal from '@/components/FlagSubmitModal'
import GameIcon from '@/components/games/GameIcon'

const C = { ink: '#0E1726', muted: '#566173', line: '#E3E7ED', sunken: '#EEF1F5', bg: '#F6F7F9', brand: '#2448D8', brandTint: '#EBF0FF', gold: '#F4B400', green: '#12804A', red: '#D62828' }
export const MATCH_THRESHOLD = 72
export const FORUM_PREFILL_KEY = 'kf-forum-prefill'
const FORUM_CATEGORY = 'identifier-un-drapeau'

// ── Index (chargé une seule fois, à la première utilisation) ───────────────────
let indexPromise = null
function loadIndex() {
  if (!indexPromise) {
    indexPromise = Promise.all([
      fetch('/data/flag-index.json').then(r => r.json()),
      fetch('/data/flag-index.bin').then(r => r.arrayBuffer()),
    ]).then(([meta, buf]) => ({ keys: meta.keys, bytes: new Uint8Array(buf) }))
      .catch(e => { indexPromise = null; throw e })
  }
  return indexPromise
}

// Clés de l'index → fiches du site (nom, lien, image). Les clés sans fiche sont ignorées.
async function resolveMatches(matches, locale) {
  const sb = createClient()
  const isos = matches.filter(m => m.key.startsWith('c:')).map(m => m.key.slice(2))
  const hist = matches.filter(m => m.key.startsWith('/flags/history/')).map(m => m.key)
  const sub = matches.filter(m => /^\/flags\/(regions|cities)\//.test(m.key)).map(m => m.key)
  const them = matches.filter(m => /^\/flags\/(thematic|organisations)\//.test(m.key)).map(m => m.key)
  const histIsos = hist.map(p => p.split('/').pop().split('-')[0])
  const [co, hi, su, th] = await Promise.all([
    sb.from('countries').select('iso_code, name_en, name_fr').in('iso_code', [...new Set([...isos, ...histIsos])]),
    hist.length ? sb.from('country_flag_history').select('iso_code, image_url, date_start, date_end').in('image_url', hist) : { data: [] },
    sub.length ? sb.from('subnational_flags').select('slug, name_en, name_fr, flag_type, image_path').in('image_path', sub) : { data: [] },
    them.length ? sb.from('thematic_flags').select('slug, name_en, name_fr, umbrella, image_url, is_published').in('image_url', them) : { data: [] },
  ])
  const nm = (r) => (locale === 'fr' ? r.name_fr : r.name_en) || r.name_en || r.name_fr
  const countries = Object.fromEntries((co.data || []).map(c => [c.iso_code, c]))
  const L = (en, fr) => (locale === 'fr' ? fr : en)
  const out = [], seen = new Set()
  for (const m of matches) {
    let item = null
    if (m.key.startsWith('c:')) {
      const c = countries[m.key.slice(2)]
      if (c) item = { name: nm(c), kind: L('Country', 'Pays'), href: `/${locale}/countries/${c.iso_code}`, img: `https://flagcdn.com/w160/${c.iso_code}.png` }
    } else if (m.key.startsWith('/flags/history/')) {
      const h = (hi.data || []).find(r => r.image_url === m.key)
      const c = h && countries[h.iso_code]
      if (h && c) {
        const span = [h.date_start, h.date_end].map(d => d ? String(d).slice(0, 4) : '').filter(Boolean).join('-')
        item = { name: nm(c), kind: L(`Former flag${span ? ` | ${span}` : ''}`, `Ancien drapeau${span ? ` | ${span}` : ''}`), href: `/${locale}/countries/${c.iso_code}`, img: m.key }
      }
    } else if (/^\/flags\/(regions|cities)\//.test(m.key)) {
      const s = (su.data || []).find(r => r.image_path === m.key)
      if (s) item = { name: nm(s), kind: s.flag_type === 'city' ? L('City', 'Ville') : L('Region', 'Région'), href: `/${locale}/flags/${s.flag_type === 'city' ? 'cities' : 'regions'}/${s.slug}`, img: m.key }
    } else {
      const r = (th.data || []).find(x => x.image_url === m.key && x.is_published)
      if (r) item = { name: nm(r), kind: L('Thematic flag', 'Drapeau thématique'), href: flagHref(locale, r), img: m.key }
    }
    if (item && !seen.has(item.href + item.img)) { seen.add(item.href + item.img); out.push({ ...item, score: m.score }) }
    if (out.length >= 5) break
  }
  return out
}

// ── Cadrage ──────────────────────────────────────────────────────────────────
function Cropper({ src, rect, setRect, onReady }) {
  const boxRef = useRef(null)
  const drag = useRef(null)
  const clamp = (r) => {
    const w = Math.max(0.12, Math.min(1, r.w)), h = Math.max(0.12, Math.min(1, r.h))
    return { w, h, x: Math.max(0, Math.min(1 - w, r.x)), y: Math.max(0, Math.min(1 - h, r.y)) }
  }
  const onDown = (mode) => (e) => {
    e.preventDefault(); e.stopPropagation()
    const b = boxRef.current.getBoundingClientRect()
    drag.current = { mode, sx: e.clientX, sy: e.clientY, r: rect, bw: b.width, bh: b.height }
    boxRef.current.setPointerCapture?.(e.pointerId)
  }
  const onMove = (e) => {
    const d = drag.current
    if (!d) return
    const dx = (e.clientX - d.sx) / d.bw, dy = (e.clientY - d.sy) / d.bh
    const r = { ...d.r }
    if (d.mode === 'move') { r.x += dx; r.y += dy }
    if (d.mode.includes('l')) { r.x += dx; r.w -= dx }
    if (d.mode.includes('r')) r.w += dx
    if (d.mode.includes('t')) { r.y += dy; r.h -= dy }
    if (d.mode.includes('b')) r.h += dy
    setRect(clamp(r))
  }
  const onUp = () => { drag.current = null }
  const handle = (mode, pos) => (
    <span onPointerDown={onDown(mode)} aria-hidden="true"
      style={{ position: 'absolute', width: '34px', height: '34px', ...pos, touchAction: 'none', cursor: 'nwse-resize', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <span style={{ width: '16px', height: '16px', borderRadius: '4px', backgroundColor: '#FFFFFF', boxShadow: '0 1px 4px rgba(0,0,0,0.4)' }} />
    </span>
  )
  return (
    <div ref={boxRef} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      style={{ position: 'relative', display: 'inline-block', maxWidth: '100%', touchAction: 'none', userSelect: 'none', lineHeight: 0 }}>
      <img src={src} alt="" onLoad={onReady} draggable={false} style={{ display: 'block', maxWidth: '100%', maxHeight: 'min(52dvh, 460px)', objectFit: 'contain' }} />
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none',
        background: 'rgba(0,0,0,0.5)', clipPath: `polygon(0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${rect.x * 100}% ${rect.y * 100}%, ${rect.x * 100}% ${(rect.y + rect.h) * 100}%, ${(rect.x + rect.w) * 100}% ${(rect.y + rect.h) * 100}%, ${(rect.x + rect.w) * 100}% ${rect.y * 100}%, ${rect.x * 100}% ${rect.y * 100}%)` }} />
      <div onPointerDown={onDown('move')}
        style={{ position: 'absolute', left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.w * 100}%`, height: `${rect.h * 100}%`, border: '2px solid #FFFFFF', boxSizing: 'border-box', cursor: 'move', touchAction: 'none' }}>
        {handle('tl', { left: '-17px', top: '-17px' })}
        {handle('tr', { right: '-17px', top: '-17px' })}
        {handle('bl', { left: '-17px', bottom: '-17px' })}
        {handle('br', { right: '-17px', bottom: '-17px' })}
      </div>
    </div>
  )
}

export default function FlagPhotoIdentify() {
  const locale = useLocale()
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState('pick')          // pick | crop | busy | results | nomatch
  const [src, setSrc] = useState(null)
  const [rect, setRect] = useState({ x: 0.1, y: 0.2, w: 0.8, h: 0.6 })
  const [results, setResults] = useState([])
  const [cropUrl, setCropUrl] = useState(null)
  const [error, setError] = useState('')
  const [submitOpen, setSubmitOpen] = useState(false)
  const [submitFile, setSubmitFile] = useState(null)
  const imgRef = useRef(null)
  const cameraRef = useRef(null)
  const fileRef = useRef(null)

  const reset = useCallback(() => {
    setStep('pick'); setSrc(null); setResults([]); setCropUrl(null); setError(''); setRect({ x: 0.1, y: 0.2, w: 0.8, h: 0.6 })
  }, [])
  const close = useCallback(() => { setOpen(false); reset() }, [reset])

  useEffect(() => {
    const onOpen = (e) => { setOpen(true); track('photo_id_open', { surface: e?.detail?.surface || 'unknown' }); loadIndex().catch(() => {}) }
    window.addEventListener('kf:photo-id', onOpen)
    return () => window.removeEventListener('kf:photo-id', onOpen)
  }, [])
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape' && !submitOpen) close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close, submitOpen])
  useEffect(() => () => { if (src) URL.revokeObjectURL(src) }, [src])

  function onFile(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (!f.type.startsWith('image/')) { setError(t('This file is not an image.', 'Ce fichier n’est pas une image.')); return }
    setError(''); setSrc(URL.createObjectURL(f)); setStep('crop')
  }

  // Cadre de départ au ratio 3:2, centré
  function onImgReady() {
    const img = imgRef.current?.querySelector?.('img') || null
    const el = img || document.querySelector('[data-kf-crop] img')
    if (!el) return
    const ar = el.naturalWidth / el.naturalHeight
    let w = 0.8, h = (w * ar) / 1.5
    if (h > 0.8) { h = 0.8; w = (h * 1.5) / ar }
    setRect({ x: (1 - w) / 2, y: (1 - h) / 2, w, h })
  }

  async function identify() {
    const el = document.querySelector('[data-kf-crop] img')
    if (!el) return
    setStep('busy'); setError('')
    try {
      const sx = rect.x * el.naturalWidth, sy = rect.y * el.naturalHeight, sw = rect.w * el.naturalWidth, sh = rect.h * el.naturalHeight
      // Analyse sur une copie réduite à SRC px de côté (proportions gardées)
      const k = SRC / Math.max(sw, sh), aw = Math.max(8, Math.round(sw * k)), ah = Math.max(8, Math.round(sh * k))
      const cv = document.createElement('canvas'); cv.width = aw; cv.height = ah
      const ctx = cv.getContext('2d', { willReadFrequently: true })
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(el, sx, sy, sw, sh, 0, 0, aw, ah)
      const pixels = ctx.getImageData(0, 0, aw, ah).data
      // Photo recadrée (pour la proposer ou la publier si la personne le choisit)
      const out = document.createElement('canvas')
      const scale = Math.min(1, 900 / Math.max(sw, sh))
      out.width = Math.round(sw * scale); out.height = Math.round(sh * scale)
      out.getContext('2d').drawImage(el, sx, sy, sw, sh, 0, 0, out.width, out.height)
      setCropUrl(out.toDataURL('image/jpeg', 0.85))
      const index = await loadIndex()
      const raw = findFlags(index, pixels, aw, ah, 40)
      const list = await resolveMatches(raw, locale)
      setResults(list)
      const best = list[0]?.score || 0
      track('photo_id_result', { matched: best >= MATCH_THRESHOLD, best_score: best })
      setStep(best >= MATCH_THRESHOLD ? 'results' : 'nomatch')
    } catch (e) {
      console.error('Photo ID:', e?.message)
      setError(t('The analysis did not work. Try again with another photo.', 'L’analyse n’a pas fonctionné. Réessaie avec une autre photo.'))
      setStep('crop')
    }
  }

  async function suggest() {
    if (cropUrl) {
      const blob = await (await fetch(cropUrl)).blob()
      setSubmitFile(new File([blob], 'photo-drapeau.jpg', { type: 'image/jpeg' }))
    }
    track('photo_id_suggest', {})
    setSubmitOpen(true)
  }
  function askForum() {
    try {
      window.sessionStorage.setItem(FORUM_PREFILL_KEY, JSON.stringify({
        title: t('Which flag is this?', 'Quel est ce drapeau ?'),
        text: t('I took this photo and could not find the flag on Knowflags. Does anyone know it?', 'J’ai pris cette photo et je n’ai pas trouvé le drapeau sur Knowflags. Quelqu’un le connaît ?'),
        photo: cropUrl,
      }))
    } catch { /* stockage indisponible : le sujet s'ouvrira vide */ }
    track('photo_id_forum', {})
    window.location.href = `/${locale}/forum/${FORUM_CATEGORY}/new?prefill=photo`
  }

  if (!open) return null
  const badge = (s) => s >= 85 ? [t('Very likely', 'Très probable'), '#DCF3E6', C.green] : [t('Likely', 'Probable'), C.brandTint, C.brand]
  const btn = (bg, color, border = 'none') => ({ width: '100%', minHeight: '52px', borderRadius: '12px', border, backgroundColor: bg, color, fontSize: '16px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', textDecoration: 'none' })

  return (
    <>
      <style>{`@media (min-width: 768px) { .kf-sheet-wrap { align-items: center !important; padding: 24px !important; } .kf-sheet { border-radius: 20px !important; max-height: calc(100dvh - 48px) !important; } }`}</style>
      <div role="presentation" onClick={close} className="kf-sheet-wrap" style={{ position: 'fixed', inset: 0, zIndex: 1200, backgroundColor: 'rgba(14,23,38,0.6)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
        <div role="dialog" aria-modal="true" aria-label={t('Identify a flag', 'Identifier un drapeau')} onClick={e => e.stopPropagation()} className="kf-sheet"
          style={{ width: '100%', maxWidth: '560px', maxHeight: '94dvh', overflowY: 'auto', backgroundColor: step === 'crop' || step === 'busy' ? C.ink : '#FFFFFF', color: step === 'crop' || step === 'busy' ? '#FFFFFF' : C.ink,
            borderRadius: '20px 20px 0 0', padding: '10px 16px calc(18px + env(safe-area-inset-bottom))', fontFamily: 'var(--font-body), Inter, system-ui, sans-serif' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
            {step !== 'pick' && step !== 'busy' && (
              <button type="button" onClick={() => setStep(step === 'crop' ? 'pick' : 'crop')} aria-label={t('Back', 'Retour')}
                style={{ width: '44px', height: '44px', border: 'none', background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'inherit' }}>
                <GameIcon name="chevronLeft" size={22} color="currentColor" />
              </button>
            )}
            <h2 style={{ margin: 0, flex: 1, color: 'inherit', fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: '20px', fontWeight: 800 }}>
              {step === 'crop' ? t('Frame the flag', 'Cadre le drapeau') : step === 'busy' ? t('Looking…', 'Recherche…') : step === 'nomatch' ? t('Not found', 'Pas trouvé') : step === 'results' ? t('Results', 'Résultats') : t('Identify a flag', 'Identifier un drapeau')}
            </h2>
            <button type="button" onClick={close} aria-label={t('Close', 'Fermer')}
              style={{ width: '44px', height: '44px', border: 'none', background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'inherit' }}>
              <GameIcon name="close" size={20} color="currentColor" />
            </button>
          </div>

          <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={onFile} style={{ display: 'none' }} />
          <input ref={fileRef} type="file" accept="image/*" onChange={onFile} style={{ display: 'none' }} />

          {step === 'pick' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <p style={{ margin: '0 0 4px', fontSize: '15px', lineHeight: 1.5, color: C.muted }}>
                {t('Seen a flag in the street, on a trip or on TV? Take a photo: we compare it with our flags.', 'Tu as vu un drapeau dans la rue, en voyage ou à la télé ? Prends-le en photo : on le compare à nos drapeaux.')}
              </p>
              <button type="button" onClick={() => cameraRef.current?.click()} style={btn(C.brand, '#FFFFFF')}>
                <CameraIcon size={20} color="#FFFFFF" />{t('Take a photo', 'Prendre une photo')}
              </button>
              <button type="button" onClick={() => fileRef.current?.click()} style={btn('#FFFFFF', C.ink, `1.5px solid ${C.line}`)}>
                <GameIcon name="upload" size={20} color={C.ink} />{t('Upload an image', 'Importer une image')}
              </button>
              {error && <p role="alert" style={{ margin: 0, fontSize: '13px', color: C.red }}>{error}</p>}
              <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', backgroundColor: C.sunken, borderRadius: '10px', padding: '12px', marginTop: '4px' }}>
                <GameIcon name="shield" size={18} color={C.green} />
                <span style={{ fontSize: '13px', lineHeight: 1.45, color: C.muted }}>{t('The analysis runs on your device. Your photo is not sent anywhere.', 'L’analyse se fait sur ton appareil. Ta photo n’est envoyée nulle part.')}</span>
              </div>
            </div>
          )}

          {(step === 'crop' || step === 'busy') && src && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' }}>
              <div data-kf-crop ref={imgRef} style={{ width: '100%', display: 'flex', justifyContent: 'center', opacity: step === 'busy' ? 0.6 : 1 }}>
                <Cropper src={src} rect={rect} setRect={setRect} onReady={onImgReady} />
              </div>
              <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.45, color: 'rgba(255,255,255,0.75)', textAlign: 'center' }}>
                {t('Move the corners to fit the flag closely, without the sky or the pole.', 'Déplace les coins pour cadrer le drapeau au plus près, sans le ciel ni le mât.')}
              </p>
              {error && <p role="alert" style={{ margin: 0, fontSize: '13px', color: '#FCA5A5' }}>{error}</p>}
              <button type="button" onClick={identify} disabled={step === 'busy'} style={btn(C.brand, '#FFFFFF')}>
                {step === 'busy' ? t('Comparing with our flags…', 'Comparaison avec nos drapeaux…') : t('Identify this flag', 'Identifier ce drapeau')}
              </button>
            </div>
          )}

          {step === 'results' && results[0] && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ border: `1px solid ${C.line}`, borderRadius: '14px', overflow: 'hidden' }}>
                <div style={{ backgroundColor: C.sunken, padding: '18px', display: 'flex', justifyContent: 'center', gap: '14px', alignItems: 'center' }}>
                  {cropUrl && <img src={cropUrl} alt={t('Your photo', 'Ta photo')} style={{ width: '38%', maxHeight: '120px', objectFit: 'contain', borderRadius: '6px' }} />}
                  <GameIcon name="arrowRight" size={18} color={C.muted} />
                  <img src={results[0].img} alt="" style={{ width: '42%', maxHeight: '120px', objectFit: 'contain', borderRadius: '4px', boxShadow: '0 0 0 1px rgba(14,23,38,0.12)' }} />
                </div>
                <div style={{ padding: '14px 16px' }}>
                  {(() => { const [l, bg, fg] = badge(results[0].score); return (
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '4px' }}>
                      <span style={{ backgroundColor: bg, color: fg, fontSize: '11px', fontWeight: 700, padding: '3px 8px', borderRadius: '9999px', textTransform: 'uppercase' }}>{l}</span>
                      <span style={{ fontFamily: 'var(--font-mono), JetBrains Mono, monospace', fontSize: '13px', fontWeight: 700, color: fg }}>{results[0].score}%</span>
                    </div>) })()}
                  <div style={{ fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: '24px', fontWeight: 800 }}>{results[0].name}</div>
                  <div style={{ fontSize: '14px', color: C.muted, marginBottom: '12px' }}>{results[0].kind}</div>
                  <Link prefetch={false} href={results[0].href} onClick={close} style={btn(C.ink, '#FFFFFF')}>{t('See the flag', 'Voir le drapeau')}</Link>
                </div>
              </div>
              {results.length > 1 && (
                <div>
                  <div style={{ fontWeight: 700, fontSize: '15px', marginBottom: '4px' }}>{t('Other possibilities', 'Autres possibilités')}</div>
                  {results.slice(1).map(r => (
                    <Link key={r.href + r.img} prefetch={false} href={r.href} onClick={close}
                      style={{ display: 'flex', alignItems: 'center', gap: '12px', minHeight: '56px', padding: '6px 0', borderTop: `1px solid ${C.line}`, textDecoration: 'none', color: C.ink }}>
                      <img src={r.img} alt="" loading="lazy" style={{ width: '44px', height: '30px', objectFit: 'contain', borderRadius: '3px', boxShadow: '0 0 0 1px rgba(14,23,38,0.12)', backgroundColor: '#FFFFFF' }} />
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: 'block', fontWeight: 600, fontSize: '15px' }}>{r.name}</span>
                        <span style={{ display: 'block', fontSize: '12px', color: C.muted }}>{r.kind}</span>
                      </span>
                      <span style={{ fontFamily: 'var(--font-mono), JetBrains Mono, monospace', fontSize: '13px', color: C.muted }}>{r.score}%</span>
                    </Link>
                  ))}
                </div>
              )}
              <button type="button" onClick={() => setStep('nomatch')} style={{ minHeight: '44px', border: 'none', background: 'none', color: C.brand, fontWeight: 700, fontSize: '15px', cursor: 'pointer', fontFamily: 'inherit' }}>
                {t('None of these?', 'Aucun ne correspond ?')}
              </button>
            </div>
          )}

          {step === 'nomatch' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.5, color: C.muted }}>
                {results[0] && results[0].score < MATCH_THRESHOLD
                  ? t(`The closest flag is only ${results[0].score}% similar. This flag may not be on Knowflags yet.`, `Le plus proche ne ressemble qu’à ${results[0].score} %. Ce drapeau n’est peut-être pas encore sur Knowflags.`)
                  : t('This flag may not be on Knowflags yet.', 'Ce drapeau n’est peut-être pas encore sur Knowflags.')}
              </p>
              {results[0] && results[0].score < MATCH_THRESHOLD && (
                <button type="button" onClick={() => setStep('results')} style={{ alignSelf: 'flex-start', minHeight: '44px', border: 'none', background: 'none', padding: 0, color: C.brand, fontWeight: 700, fontSize: '14px', cursor: 'pointer', fontFamily: 'inherit' }}>
                  {t('See the closest flags', 'Voir les plus proches')}
                </button>
              )}
              <div style={{ border: `1px solid ${C.line}`, borderRadius: '14px', padding: '14px' }}>
                <div style={{ fontWeight: 700, fontSize: '16px' }}>{t('You know what it is?', 'Tu sais ce que c’est ?')}</div>
                <p style={{ margin: '2px 0 10px', fontSize: '14px', lineHeight: 1.45, color: C.muted }}>{t('Suggest it, your photo is attached. We add it after checking.', 'Propose-le, ta photo est jointe. On l’ajoute après vérification.')}</p>
                <button type="button" onClick={suggest} style={btn(C.gold, C.ink)}>{t('Suggest this flag', 'Proposer ce drapeau')}</button>
              </div>
              <div style={{ border: `1px solid ${C.line}`, borderRadius: '14px', padding: '14px' }}>
                <div style={{ fontWeight: 700, fontSize: '16px' }}>{t('You don’t know?', 'Tu ne sais pas ?')}</div>
                <p style={{ margin: '2px 0 10px', fontSize: '14px', lineHeight: 1.45, color: C.muted }}>{t('Ask the community in "Which flag is this?". The topic is pre-filled with your photo.', 'Demande à la communauté dans « Quel est ce drapeau ? ». Le sujet est pré-rempli avec ta photo.')}</p>
                <button type="button" onClick={askForum} style={btn('#FFFFFF', C.ink, `1.5px solid ${C.line}`)}>{t('Ask the forum', 'Demander au forum')}</button>
              </div>
              <p style={{ margin: 0, fontSize: '12px', color: C.muted, textAlign: 'center' }}>{t('A free account is needed to suggest or post.', 'Compte gratuit requis pour proposer ou publier.')}</p>
            </div>
          )}
        </div>
      </div>
      {submitOpen && <FlagSubmitModal onClose={() => { setSubmitOpen(false); close() }} initialFile={submitFile} initialPreview={cropUrl} />}
    </>
  )
}

// Bouton appareil photo réutilisable (en-tête, recherche de l'accueil, bloc de l'accueil)
export function openPhotoId(surface) {
  window.dispatchEvent(new CustomEvent('kf:photo-id', { detail: { surface } }))
}

export function CameraIcon({ size = 20, color = 'currentColor' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" />
    </svg>
  )
}
