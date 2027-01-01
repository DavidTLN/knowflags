'use client'

// Après un défi du jour : inviter à créer un compte (série sur tous les appareils)
// et proposer le rappel de série par notification. Rien ne s'affiche quand il n'y a
// rien à proposer (membre connecté avec le rappel déjà actif, ou rappel impossible).
//
// <DailyNudge dark />     dans les écrans de fin (fond encre), version compacte
// <DailyNudge />          dans le hub des défis (carte blanche)

import { useEffect, useState } from 'react'
import { useLocale } from 'next-intl'
import GameIcon from '@/components/games/GameIcon'
import { createClient } from '@/lib/supabase-client'
import { pushAvailability, pushEnabledLocally, enablePush, disablePush } from '@/lib/push'
import { challengesStreak } from '@/lib/dailyChallenges'
import { zurichDayKey } from '@/lib/dailyFlag'
import { track } from '@/lib/track'

const C = { ink: '#0E1726', muted: '#566173', line: '#E3E7ED', brand: '#2448D8', green: '#12804A' }

export default function DailyNudge({ dark = false }) {
  const locale = useLocale()
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const [ready, setReady] = useState(false)
  const [loggedIn, setLoggedIn] = useState(true)
  const [push, setPush] = useState('unsupported')   // ok | ios-install | unsupported | denied | on
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    createClient().auth.getSession().then(({ data }) => {
      if (!live) return
      setLoggedIn(!!data?.session)
      setPush(pushEnabledLocally() ? 'on' : pushAvailability())
      setReady(true)
    }).catch(() => { if (live) { setLoggedIn(false); setReady(true) } })
    return () => { live = false }
  }, [])

  async function turnOn() {
    setBusy(true)
    const today = zurichDayKey()
    const ok = await enablePush({ locale, streak: challengesStreak(today), lastPlayed: today }).catch(() => false)
    setBusy(false)
    setPush(ok ? 'on' : pushAvailability())
    track('daily_reminder_optin', { optin_result: ok ? 'granted' : 'refused' })
  }

  if (!ready) return null
  const showAccount = !loggedIn
  const showPush = push === 'ok' || push === 'on'
  if (!showAccount && !showPush) return null
  if (dark && !showAccount && push === 'on') return null

  const next = typeof window !== 'undefined' ? window.location.pathname + window.location.search : `/${locale}/games/today`
  const signupHref = `/${locale}/auth/login?mode=signup&next=${encodeURIComponent(next)}`

  const text = dark ? '#FFFFFF' : C.ink
  const sub = dark ? 'rgba(255,255,255,0.65)' : C.muted
  const btn = (primary) => ({
    minHeight: '44px', padding: '8px 14px', borderRadius: '10px', fontSize: '14px', fontWeight: 700, fontFamily: 'inherit',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer', textDecoration: 'none',
    flex: '1 1 160px', transition: 'background-color 0.12s ease',
    ...(primary
      ? { backgroundColor: dark ? '#FFFFFF' : C.brand, color: dark ? C.ink : '#FFFFFF', border: 'none' }
      : { backgroundColor: 'transparent', color: text, border: `1.5px solid ${dark ? 'rgba(255,255,255,0.3)' : C.line}` }),
  })

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', gap: '8px', padding: dark ? '10px 12px' : '14px', borderRadius: '12px',
      backgroundColor: dark ? 'rgba(255,255,255,0.06)' : '#FFFFFF', border: `1px solid ${dark ? 'rgba(255,255,255,0.12)' : C.line}`,
    }}>
      <div style={{ fontSize: '14px', fontWeight: 700, color: text }}>
        {showAccount ? t('Keep your streak on all your devices', 'Garde ta série sur tous tes appareils') : t('Never lose your streak', 'Ne perds plus ta série')}
      </div>
      {!dark && (
        <div style={{ fontSize: '13px', lineHeight: 1.4, color: sub }}>
          {showAccount
            ? t('A free account saves your daily results, so your phone and your computer show the same streak.', 'Un compte gratuit garde tes résultats : ton téléphone et ton ordinateur affichent la même série.')
            : t('One reminder at 6 pm if you have not played yet. At most one a day.', 'Un rappel à 18h si tu n’as pas encore joué. Un par jour au maximum.')}
        </div>
      )}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {showAccount && (
          <a href={signupHref} onClick={() => track('daily_signup_prompt_click')} style={btn(true)}>
            <GameIcon name="user" size={16} color={dark ? C.ink : '#FFFFFF'} />{t('Create an account', 'Créer un compte')}
          </a>
        )}
        {push === 'ok' && (
          <button type="button" disabled={busy} onClick={turnOn} style={{ ...btn(!showAccount), opacity: busy ? 0.6 : 1 }}>
            <GameIcon name="bell" size={16} color={!showAccount ? (dark ? C.ink : '#FFFFFF') : text} />{t('Remind me at 6 pm', 'Me rappeler à 18h')}
          </button>
        )}
        {push === 'on' && (
          <span style={{ ...btn(false), cursor: 'default', borderStyle: 'dashed' }}>
            <GameIcon name="check" size={16} color={dark ? '#7BE0A6' : C.green} />{t('Reminder on', 'Rappel activé')}
          </span>
        )}
        {push === 'on' && !dark && (
          <button type="button" onClick={async () => { await disablePush(); setPush(pushAvailability()); track('daily_reminder_optout') }}
            style={{ ...btn(false), flex: '0 0 auto', border: 'none', color: C.muted, fontWeight: 600 }}>
            {t('Turn off', 'Désactiver')}
          </button>
        )}
      </div>
    </div>
  )
}
