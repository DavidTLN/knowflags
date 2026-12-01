// app/manifest.js
//
// Served at https://knowflags.com/manifest.webmanifest
// Makes Knowflags installable (Android, desktop, iOS "Add to Home Screen") and is
// the input for store packaging (PWABuilder / Bubblewrap), see docs/PWA.md.
//
// start_url and shortcuts have no language prefix on purpose: the middleware sends
// the visitor to the language saved in the NEXT_LOCALE cookie.

export default function manifest() {
  return {
    id: '/',
    name: 'Knowflags',
    short_name: 'Knowflags',
    description: 'Flag quizzes, country facts and interactive maps. Learn world geography through flags.',
    lang: 'en',
    dir: 'ltr',
    start_url: '/?source=pwa',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: '#F6F7F9',
    theme_color: '#0E1726',
    categories: ['education', 'games', 'reference'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Games', short_name: 'Games', url: '/games', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Countries', short_name: 'Countries', url: '/countries', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  }
}
