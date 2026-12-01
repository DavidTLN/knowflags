'use client'

// components/detail/ChapterBar.js
//
// Sticky bar under the header listing the blocks of a detail page. Highlights
// the block in view and scrolls to a block on click. Each click is pushed to
// the dataLayer ("chapter_click") so GTM can measure whether people use it.
//
// Blocks must be wrapped in an element with id `ch-<key>` (see ChapterAnchor).

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { track } from '@/lib/track'
import { getPageType } from '@/lib/page-context'

const INK = '#0E1726', MUTED = '#566173', LINE = '#E3E7ED'
const HEADER_H = 60
const BAR_H = 56

// section_view : le bloc reste visible a 50 % pendant 1 s, une fois par bloc et par page.
export function ChapterAnchor({ id, children }) {
  const ref = useRef(null)
  const pathname = usePathname()
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    let timer = null, done = false
    const io = new IntersectionObserver(([e]) => {
      if (done) return
      if (e.isIntersecting) {
        timer = setTimeout(() => {
          done = true
          track('section_view', { section_id: id, content_id: getPageType(pathname).id })
          io.disconnect()
        }, 1000)
      } else { clearTimeout(timer) }
    }, { threshold: 0.5 })
    io.observe(el)
    return () => { clearTimeout(timer); io.disconnect() }
  }, [id, pathname])
  return <div ref={ref} id={`ch-${id}`} style={{ scrollMarginTop: `${HEADER_H + BAR_H + 12}px` }}>{children}</div>
}

export default function ChapterBar({ chapters = [], title, flagSrc, page = 'country' }) {
  const [active, setActive] = useState(chapters[0]?.key || null)

  useEffect(() => {
    const els = chapters.map(c => document.getElementById(`ch-${c.key}`)).filter(Boolean)
    if (!els.length || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((entries) => {
      const visible = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
      if (visible[0]) setActive(visible[0].target.id.replace(/^ch-/, ''))
    }, { rootMargin: `-${HEADER_H + BAR_H + 20}px 0px -55% 0px`, threshold: 0 })
    els.forEach(el => io.observe(el))
    return () => io.disconnect()
  }, [chapters])

  if (chapters.length < 2) return null

  const go = (key) => {
    setActive(key)
    const el = document.getElementById(`ch-${key}`)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    try { if (Array.isArray(window.dataLayer)) window.dataLayer.push({ event: 'chapter_click', chapter: key, page_type: page }) } catch { /* no GTM */ }
  }

  return (
    <div style={{ position: 'sticky', top: `${HEADER_H}px`, zIndex: 20, backgroundColor: 'rgba(255,255,255,0.96)', backdropFilter: 'blur(8px)', borderBottom: `1px solid ${LINE}`, boxShadow: '0 4px 12px rgba(14,23,38,0.04)' }}>
      <nav aria-label="Sections" className="kf-chapbar"
        style={{ maxWidth: '1200px', margin: '0 auto', height: `${BAR_H}px`, padding: '0 24px', display: 'flex', alignItems: 'center', gap: '6px', overflowX: 'auto', scrollbarWidth: 'none' }}>
        {title && (
          <span className="kf-chapbar-id" style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', flexShrink: 0, marginRight: '10px' }}>
            {flagSrc && <img src={flagSrc} alt="" style={{ height: '22px', width: 'auto', borderRadius: '2px', boxShadow: '0 0 0 1px rgba(14,23,38,0.1)' }} />}
            <span style={{ fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: '16px', fontWeight: 700, color: INK, whiteSpace: 'nowrap' }}>{title}</span>
          </span>
        )}
        {chapters.map(c => {
          const on = c.key === active
          return (
            <button key={c.key} type="button" onClick={() => go(c.key)} aria-current={on ? 'true' : undefined}
              style={{ flexShrink: 0, height: '38px', padding: '0 14px', borderRadius: '9999px', border: 'none', cursor: 'pointer', fontSize: '14px', fontWeight: 600, whiteSpace: 'nowrap', backgroundColor: on ? INK : 'transparent', color: on ? '#FFFFFF' : MUTED, transition: 'background-color 0.15s ease, color 0.15s ease' }}>
              {c.label}
            </button>
          )
        })}
      </nav>
      <style>{`.kf-chapbar::-webkit-scrollbar{display:none}@media (max-width:767px){.kf-chapbar{padding:0 12px!important}.kf-chapbar-id{display:none!important}}`}</style>
    </div>
  )
}
