// app/[locale]/layout.js

import { NextIntlClientProvider } from 'next-intl'
import { getMessages, setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { Inter, Schibsted_Grotesk, JetBrains_Mono } from 'next/font/google'
import Header from '@/components/Header'
import AnalyticsPageView from '@/components/AnalyticsPageView'
import LocaleSync from '@/components/LocaleSync'
import PWAProvider from '@/components/PWAProvider'
import DailySyncProvider from '@/components/DailySyncProvider'
import Script from 'next/script'
import '../globals.css'

// ── Inter — variable font, all weights in one request ─────────────────────────
const inter = Inter({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
})

// ── Schibsted Grotesk — display face for headings (new design system) ───────
const display = Schibsted_Grotesk({
  subsets: ['latin'],
  weight: ['600', '700', '800', '900'],
  variable: '--font-display',
  display: 'swap',
})

// ── JetBrains Mono — data: codes, ratios, hex values, years ─────────────────
const mono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500'],
  variable: '--font-mono',
  display: 'swap',
})

const BASE_URL = 'https://knowflags.com'
const GTM_ID   = 'GTM-W6DS4C7M'

// Bump this when the favicon files change — forces browsers to drop the cached icon.
const ICON_VERSION = '3'

// ── Inline strings hoisted out of the JSX ────────────────────────────────────
// Keeping these outside the tree avoids multi-line template literals inside
// JSX children, which are fragile when the file is copied or reformatted.

const CRITICAL_CSS = [
  '*, *::before, *::after { box-sizing: border-box; }',
  'html { overflow-x: clip; }',
  'body { overflow-x: clip; max-width: 100vw; }',
  'img, video, canvas { max-width: 100%; }',
].join('\n')

const GTM_CONSENT_JS = [
  'window.dataLayer = window.dataLayer || [];',
  'function gtag(){dataLayer.push(arguments);}',
  "gtag('consent', 'default', {",
  "  'ad_storage': 'denied',",
  "  'ad_user_data': 'denied',",
  "  'ad_personalization': 'denied',",
  "  'analytics_storage': 'denied',",
  "  'functionality_storage': 'denied',",
  "  'personalization_storage': 'denied',",
  "  'security_storage': 'granted',",
  "  'wait_for_update': 500",
  '});',
  "gtag('set', 'ads_data_redaction', true);",
  "gtag('set', 'url_passthrough', true);",
  // App installee (PWA / app Android) ou navigateur : lu par GTM comme user
  // property GA4 "app_display_mode" (standalone | twa | browser).
  "try{var kfm=(document.referrer||'').indexOf('android-app://')===0?'twa':",
  "(window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true)?'standalone':'browser';",
  "dataLayer.push({app_display_mode:kfm});}catch(e){}",
].join('\n')

const GTM_LOADER_JS =
  "(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});" +
  "var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';" +
  "j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;" +
  "f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','" + GTM_ID + "');"

export const metadata = {
  title: {
    default:  'Knowflags - Explore the World Through Flags',
    template: '%s | Knowflags',
  },
  description: 'Flag quizzes, country facts and interactive maps - learn world geography on Knowflags.',
  metadataBase: new URL(BASE_URL),
  openGraph: {
    siteName: 'Knowflags',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Knowflags' }],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    images: ['/og-image.png'],
  },
  applicationName: 'Knowflags',
  appleWebApp: {
    capable: true,
    title: 'Knowflags',
    statusBarStyle: 'black',
  },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: '/favicon.svg?v=' + ICON_VERSION, type: 'image/svg+xml' },
      { url: '/favicon.ico?v=' + ICON_VERSION, sizes: '32x32' },
    ],
    shortcut: '/favicon.svg?v=' + ICON_VERSION,
    apple:    '/apple-touch-icon.png?v=' + ICON_VERSION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
  },
}

export const viewport = {
  width:        'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor:   '#0E1726',
}

const LOCALES = ['en', 'fr']

// Rendu statique (ISR) : les deux langues sont connues à la compilation.
export function generateStaticParams() {
  return LOCALES.map(locale => ({ locale }))
}

export default async function RootLayout({ children, params }) {
  const { locale } = await params
  if (!LOCALES.includes(locale)) notFound()
  // Indispensable au rendu statique : sans cet appel, next-intl lit la langue dans
  // les en-têtes de la requête, ce qui rend TOUTES les pages dynamiques
  // (cache-control: no-store, aucun cache CDN, chaque visite de Google recalcule la page).
  setRequestLocale(locale)
  const messages = await getMessages()

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type':    'WebSite',
    name:        'Knowflags',
    url:         BASE_URL,
    logo:        BASE_URL + '/logo.svg',
    description: locale === 'fr'
      ? 'Quiz de drapeaux et exploration géographique interactive.'
      : 'Flag quizzes and interactive geographical exploration.',
    inLanguage: locale,
    potentialAction: {
      '@type':  'SearchAction',
      target:   { '@type': 'EntryPoint', urlTemplate: BASE_URL + '/' + locale + '/countries?q={search_term_string}' },
      'query-input': 'required name=search_term_string',
    },
  }

  const fontClass = inter.variable + ' ' + display.variable + ' ' + mono.variable

  return (
    <html lang={locale} className={fontClass}>
      <head>
        <style dangerouslySetInnerHTML={{ __html: CRITICAL_CSS }} />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        {/* GTM Consent Mode defaults */}
        <Script
          id="gtm-consent"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: GTM_CONSENT_JS }}
        />

        {/* Cookiebot CMP */}
        <Script
          id="cookiebot"
          src="https://consent.cookiebot.com/uc.js"
          data-cbid="6b85d18d-21c9-47ff-a2a6-36665635891e"
          data-blockingmode="auto"
          data-gtm={GTM_ID}
          strategy="beforeInteractive"
        />

        {/* Google Tag Manager */}
        <Script
          id="gtm-script"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{ __html: GTM_LOADER_JS }}
        />
      </head>

      <body style={{ paddingTop: '60px' }}>
        <noscript>
          <iframe
            src={'https://www.googletagmanager.com/ns.html?id=' + GTM_ID}
            height="0"
            width="0"
            style={{ display: 'none', visibility: 'hidden' }}
          />
        </noscript>

        <NextIntlClientProvider messages={messages}>
          {/* Aligne la langue affichee sur la preference du compte, puis
              rafraichit le cookie NEXT_LOCALE lu par le middleware.
              Ne rend rien : doit rester a l'interieur du provider (useLocale). */}
          <LocaleSync />
          <Header />
          {children}
          <AnalyticsPageView />
          {/* Service worker, install prompt, offline notice. Renders nothing by default. */}
          <PWAProvider />
          <DailySyncProvider />
        </NextIntlClientProvider>
      </body>
    </html>
  )
}