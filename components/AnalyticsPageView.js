'use client'
// components/AnalyticsPageView.js
//
// Monte une seule fois dans app/[locale]/layout.js, APRES {children}, pour que
// l'effet de la page (TrackEntity) passe avant celui-ci. Pousse un page_view a
// chaque changement de route, avec le contexte de page complet (cles page_*,
// null quand non applicable, pour ne rien laisser fuiter de la page precedente).

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useLocale } from 'next-intl'
import { createClient } from '@/lib/supabase-client'
import { track, once } from '@/lib/track'
import { getPageContext } from '@/lib/page-context'
import { consumePageEntity } from '@/lib/pageEntity'
import { consumeAuthIntent } from '@/lib/authTrack'

function consentGranted() {
  try { return !!window.Cookiebot?.consent?.statistics } catch { return false }
}

function isInternal() {
  try { return window.localStorage.getItem('kf_internal') === '1' } catch { return false }
}

export default function AnalyticsPageView() {
  const pathname = usePathname()
  const locale = useLocale()
  const [session, setSession] = useState(undefined) // undefined = pas encore lu
  const sessionRef = useRef(undefined)

  // Etat de connexion : lu une fois, puis suivi (sans declencher de page_view).
  useEffect(() => {
    const supabase = createClient()
    let alive = true
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return
      sessionRef.current = data?.session || null
      setSession(data?.session || null)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      sessionRef.current = s || null
    })
    return () => { alive = false; sub?.subscription?.unsubscribe() }
  }, [])

  // Retour d'une connexion Google / GitHub : sign_up si le compte vient d'etre
  // cree (created_at et last_sign_in_at a moins d'une minute), sinon login.
  useEffect(() => {
    if (!session?.user) return
    const intent = consumeAuthIntent()
    if (!intent) return
    const u = session.user
    const created = Date.parse(u.created_at || ''), last = Date.parse(u.last_sign_in_at || '')
    const isNew = Number.isFinite(created) && Number.isFinite(last) && Math.abs(last - created) < 60 * 1000
    track(isNew ? 'sign_up' : 'login', { method: intent.method })
  }, [session])

  // Un page_view par route, une fois la session connue.
  useEffect(() => {
    if (session === undefined) return
    const url = window.location.href
    if (!once('pv:' + url, 800)) return
    const entity = consumePageEntity()
    let previous = null
    try { previous = sessionStorage.getItem('kf_prev_url') } catch { /* ignore */ }
    track('page_view', {
      ...getPageContext(pathname, entity),
      ui_locale: locale,
      user_status: session ? 'member' : 'guest',
      // UUID Supabase, jamais d'email ni de pseudo. Seulement apres consentement.
      auth_user_id: session?.user?.id && consentGranted() ? session.user.id : null,
      previous_page_url: previous || document.referrer || null,
      traffic_type: isInternal() ? 'internal' : null,
    })
    try { sessionStorage.setItem('kf_prev_url', url) } catch { /* ignore */ }
  }, [pathname, locale, session])

  return null
}
