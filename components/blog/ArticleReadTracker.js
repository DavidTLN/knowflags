'use client'
// components/blog/ArticleReadTracker.js
//
// article_read : une fois par article, quand le marqueur de fin d'article est
// visible ET qu'au moins 30 s de temps actif (onglet visible) se sont ecoulees.
// Les deux conditions evitent de compter un defilement rapide jusqu'en bas.

import { useEffect, useRef } from 'react'
import { track } from '@/lib/track'

const MIN_ACTIVE_SEC = 30

export default function ArticleReadTracker({ slug }) {
  const ref = useRef(null)

  useEffect(() => {
    if (!slug) return
    let active = 0, atEnd = false, fired = false
    const tick = setInterval(() => {
      if (document.visibilityState === 'visible') active += 1
      maybeFire()
    }, 1000)
    function maybeFire() {
      if (fired || !atEnd || active < MIN_ACTIVE_SEC) return
      fired = true
      clearInterval(tick)
      track('article_read', { content_id: String(slug).toLowerCase(), content_type: 'article', read_time_sec: active })
    }
    const io = new IntersectionObserver(([e]) => { atEnd = e.isIntersecting; maybeFire() }, { threshold: 0.1 })
    if (ref.current) io.observe(ref.current)
    return () => { clearInterval(tick); io.disconnect() }
  }, [slug])

  return <div ref={ref} aria-hidden="true" style={{ height: 1 }} />
}
