'use client'

// PWAProvider — registers the service worker, offers the install prompt and shows
// an offline notice. Renders nothing until one of those is needed. Mount once in
// the locale layout, inside NextIntlClientProvider (uses useLocale).

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useLocale } from 'next-intl'
import { C, S } from '@/lib/ds'
import { track } from '@/lib/track'

const DISMISS_KEY = 'kf-install-dismissed'
const DISMISS_DAYS = 30
const SHOW_DELAY_MS = 15000

function isStandalone() {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
}

function isIos() {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  const iPadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
  return /iphone|ipad|ipod/i.test(ua) || iPadOs
}

function recentlyDismissed() {
  try {
    const ts = Number(localStorage.getItem(DISMISS_KEY) || 0)
    return ts && Date.now() - ts < DISMISS_DAYS * 86400000
  } catch (e) {
    return false
  }
}

const Icon = ({ d, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
       strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
)

const DownloadIcon = <Icon d={<><path d="M12 3v12" /><path d="M7 10l5 5 5-5" /><path d="M5 21h14" /></>} />
const OfflineIcon = <Icon d={<><path d="M2 8.8a15 15 0 0 1 20 0" /><path d="M5 12.4a10 10 0 0 1 14 0" /><path d="M8.5 16a5 5 0 0 1 7 0" /><path d="M3 3l18 18" /></>} />
const ShareIcon = <Icon size={18} d={<><path d="M12 15V3" /><path d="M8 7l4-4 4 4" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></>} />

export default function PWAProvider() {
  const locale = useLocale()
  const pathname = usePathname()
  const t = (en, fr) => (locale === 'fr' ? fr : en)

  const deferredPrompt = useRef(null)
  const [canInstall, setCanInstall] = useState(false)
  const [iosHint, setIosHint] = useState(false)
  const [bannerOpen, setBannerOpen] = useState(false)
  const [offline, setOffline] = useState(false)

  // 1. Register the service worker (production only: it would cache dev builds).
  useEffect(() => {
    if (!('serviceWorker' in navigator) || process.env.NODE_ENV !== 'production') return
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {})
  }, [])

  // 2. Tell the worker which language is in use (for the offline start page).
  useEffect(() => {
    if (!('serviceWorker' in navigator) || process.env.NODE_ENV !== 'production') return
    navigator.serviceWorker.ready.then((reg) => {
      reg.active?.postMessage({ type: 'LOCALE', locale })
    }).catch(() => {})
  }, [locale])

  // 3. Install prompt (Chromium) and iOS instructions (Safari has no prompt event).
  useEffect(() => {
    if (isStandalone()) return

    const onPrompt = (e) => {
      e.preventDefault()
      deferredPrompt.current = e
      setCanInstall(true)
    }
    const onInstalled = () => {
      track('pwa_installed', { install_platform: isIos() ? 'ios' : 'chromium' })
      deferredPrompt.current = null
      setCanInstall(false)
      setIosHint(false)
      setBannerOpen(false)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  // 4. Show the banner once the visitor has had time to look around. The check runs
  //    when the timer fires, so a late beforeinstallprompt event is still honoured.
  useEffect(() => {
    if (isStandalone() || recentlyDismissed()) return
    const id = setTimeout(() => {
      if (deferredPrompt.current) { setBannerOpen(true); track('pwa_install_banner_shown', { install_platform: 'chromium' }) }
      else if (isIos()) { setIosHint(true); setBannerOpen(true); track('pwa_install_banner_shown', { install_platform: 'ios' }) }
    }, SHOW_DELAY_MS)
    return () => clearTimeout(id)
  }, [])

  // 5. Offline notice.
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine)
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  function dismiss() {
    setBannerOpen(false)
    track('pwa_install_banner_dismissed')
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())) } catch (e) {}
  }

  async function install() {
    const evt = deferredPrompt.current
    if (!evt) return
    evt.prompt()
    const choice = await evt.userChoice.catch(() => null)
    track('pwa_install_prompt_answer', { install_outcome: choice?.outcome || 'unknown' })
    deferredPrompt.current = null
    setCanInstall(false)
    setBannerOpen(false)
  }

  // Never interrupt a game in progress.
  const inGame = /\/games\/[^/]+/.test(pathname || '')
  const showBanner = bannerOpen && !inGame && !offline

  const card = {
    position: 'fixed', left: '16px', right: '16px', bottom: 'max(16px, env(safe-area-inset-bottom))',
    maxWidth: '440px', margin: '0 auto', zIndex: 1000,
    backgroundColor: C.surface, border: '1px solid ' + C.border, borderRadius: '16px',
    boxShadow: S.lg, padding: '16px', fontFamily: 'var(--font-body), system-ui, sans-serif',
  }
  const primary = {
    minHeight: '44px', padding: '10px 20px', borderRadius: '10px', border: 'none',
    backgroundColor: C.ink, color: '#FFFFFF', fontSize: '14px', fontWeight: 600,
    cursor: 'pointer', transition: 'background-color 0.12s ease',
  }
  const secondary = {
    minHeight: '44px', padding: '10px 16px', borderRadius: '10px', backgroundColor: 'transparent',
    border: '1.5px solid ' + C.borderStrong, color: C.ink, fontSize: '14px', fontWeight: 600,
    cursor: 'pointer', transition: 'all 0.12s ease',
  }

  return (
    <>
      {offline && (
        <div role="status" style={{
          position: 'fixed', top: '68px', left: '50%', transform: 'translateX(-50%)', zIndex: 1000,
          maxWidth: 'calc(100vw - 32px)', display: 'flex', alignItems: 'center', gap: '8px',
          padding: '8px 14px', borderRadius: '9999px', backgroundColor: C.ink, color: '#FFFFFF',
          fontSize: '13px', fontWeight: 600, boxShadow: S.md, fontFamily: 'var(--font-body), system-ui, sans-serif',
        }}>
          {OfflineIcon}
          <span>{t('Offline. Saved pages still work.', 'Hors ligne. Les pages enregistrées restent disponibles.')}</span>
        </div>
      )}

      {showBanner && (
        <div role="dialog" aria-label={t('Install Knowflags', 'Installer Knowflags')} style={card}>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/icon-192.png" alt="" width={44} height={44} style={{ borderRadius: '10px', flexShrink: 0 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ margin: 0, fontFamily: 'var(--font-display), system-ui, sans-serif', fontSize: '16px', fontWeight: 700, color: C.ink }}>
                {t('Install Knowflags', 'Installer Knowflags')}
              </p>
              <p style={{ margin: '4px 0 0', fontSize: '13px', lineHeight: 1.5, color: C.muted }}>
                {canInstall
                  ? t('Add the app to your device. Play and browse flags even without a connection.',
                      'Ajoutez l’application à votre appareil. Jouez et explorez les drapeaux même sans connexion.')
                  : (
                    <span style={{ display: 'inline-flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px' }}>
                      {t('Tap', 'Touchez')} {ShareIcon} {t('then “Add to Home Screen”.', 'puis « Sur l’écran d’accueil ».')}
                    </span>
                  )}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '12px' }}>
            <button type="button" onClick={dismiss} style={secondary}>{t('Not now', 'Plus tard')}</button>
            {canInstall && (
              <button type="button" onClick={install} style={{ ...primary, display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                {DownloadIcon}{t('Install', 'Installer')}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  )
}
