/* Knowflags service worker
 *
 * Offline strategy (no build step, no dependency):
 *  - Pages (HTML + RSC)    : network first, 3 s timeout, cached copy as fallback
 *  - /_next/static/*       : cache first (file names are content-hashed)
 *  - Images (flags, logos) : stale-while-revalidate, capped
 *  - Public Supabase reads : network first, cached copy as fallback (game data)
 *  - Everything else       : left to the network (auth, writes, analytics, admin)
 *
 * Bump VERSION to drop the old shell and page caches on the next activation.
 */
const VERSION = 'v2'
const SHELL = 'kf-shell-' + VERSION
const PAGES = 'kf-pages-' + VERSION
const STATIC = 'kf-static' // hashed assets: never need versioning
const IMAGES = 'kf-images-' + VERSION
const DATA = 'kf-data-' + VERSION
const META = 'kf-meta'
const KEEP = [SHELL, PAGES, STATIC, IMAGES, DATA, META]

const MAX_PAGES = 80
const MAX_IMAGES = 600
const MAX_DATA = 80
const NAV_TIMEOUT_MS = 3000

const LOCALES = ['en', 'fr']
const OFFLINE_URL = '/offline.html'

// Pages pre-cached at install so the app opens offline right after install.
const PRECACHE = [
  OFFLINE_URL,
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  ...LOCALES.flatMap((l) => ['/' + l, '/' + l + '/games', '/' + l + '/countries']),
]

// Account, admin and auth pages are never stored.
const PRIVATE_PAGE = /^\/(en|fr)\/(auth|admin|profile|reset-password)(\/|$)/
// Only public, read-only tables are kept for offline play.
const PUBLIC_TABLES = [
  'countries', 'country_facts', 'country_flag_history', 'flag_taxonomy',
  'subnational_flags', 'thematic_flags', 'country_stats',
]
// Cross-origin image hosts that send CORS headers: fetched in cors mode so the
// stored copy is not opaque (opaque responses cost a lot of storage quota).
const CORS_IMAGE_HOSTS = ['flagcdn.com', 'upload.wikimedia.org']

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL)
    await Promise.allSettled(PRECACHE.map(async (url) => {
      const res = await fetch(url, { credentials: 'same-origin' })
      if (res.ok && !res.redirected) await cache.put(url, res)
    }))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter((n) => n.startsWith('kf-') && !KEEP.includes(n)).map((n) => caches.delete(n)))
    await self.clients.claim()
  })())
})

self.addEventListener('message', (event) => {
  const data = event.data || {}
  if (data.type === 'SKIP_WAITING') self.skipWaiting()
  // The page tells us its language so the offline start page matches it.
  if (data.type === 'LOCALE' && LOCALES.includes(data.locale)) {
    event.waitUntil(caches.open(META).then((c) => c.put('/__locale', new Response(data.locale))))
  }
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  // Next.js prefetches are partial payloads: never store or answer them.
  if (req.headers.has('next-router-prefetch') || req.headers.has('next-router-segment-prefetch')) return

  if (url.origin === self.location.origin) {
    const path = url.pathname
    if (path.startsWith('/api/') || path === '/sw.js') return
    if (path.startsWith('/_next/static/')) return void event.respondWith(cacheFirst(req, STATIC))
    if (path.startsWith('/_next/image') || req.destination === 'image' || /\.(svg|png|jpe?g|webp|avif|gif|ico)$/i.test(path)) {
      return void event.respondWith(staleWhileRevalidate(req, IMAGES, MAX_IMAGES))
    }
    if (req.mode === 'navigate') return void event.respondWith(handleNavigation(req, url))
    if (req.headers.get('rsc') === '1') return void event.respondWith(handleRsc(req, url))
    return
  }

  // Cross-origin
  if (req.destination === 'image' && (CORS_IMAGE_HOSTS.includes(url.hostname) || isSupabaseStorage(url))) {
    return void event.respondWith(staleWhileRevalidate(req, IMAGES, MAX_IMAGES, true))
  }
  if (isPublicSupabaseRead(url)) {
    return void event.respondWith(networkFirst(req, DATA, MAX_DATA))
  }
})

/* ---------- helpers ---------- */

function isSupabaseStorage(url) {
  return url.hostname.endsWith('.supabase.co') && url.pathname.startsWith('/storage/v1/object/public/')
}

function isPublicSupabaseRead(url) {
  if (!url.hostname.endsWith('.supabase.co')) return false
  const m = url.pathname.match(/^\/rest\/v1\/([a-z_]+)$/)
  return !!m && PUBLIC_TABLES.includes(m[1])
}

function cacheablePage(res) {
  if (!res || res.status !== 200 || res.redirected || res.type === 'opaque') return false
  const cc = res.headers.get('cache-control') || ''
  return !/no-store|private/i.test(cc)
}

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName)
  const keys = await cache.keys()
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i])
}

async function put(cacheName, req, res, max) {
  const cache = await caches.open(cacheName)
  await cache.put(req, res)
  if (max) await trim(cacheName, max)
}

async function offlinePage() {
  const cached = await caches.match(OFFLINE_URL, { cacheName: SHELL })
  return cached || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } })
}

async function storedLocale() {
  const res = await caches.match('/__locale', { cacheName: META })
  const l = res ? await res.text() : ''
  return LOCALES.includes(l) ? l : null
}

/* ---------- strategies ---------- */

async function cacheFirst(req, cacheName) {
  const cached = await caches.match(req, { cacheName })
  if (cached) return cached
  const res = await fetch(req)
  if (res.ok) await put(cacheName, req, res.clone())
  return res
}

async function staleWhileRevalidate(req, cacheName, max, corsUpgrade) {
  const cached = await caches.match(req, { cacheName })
  const refresh = (async () => {
    let res
    if (corsUpgrade) {
      try {
        res = await fetch(new Request(req.url, { mode: 'cors', credentials: 'omit' }))
      } catch (e) {
        res = await fetch(req)
      }
    } else {
      res = await fetch(req)
    }
    if (res && res.ok && res.type !== 'opaque') await put(cacheName, req, res.clone(), max)
    return res
  })()
  if (cached) {
    refresh.catch(() => {})
    return cached
  }
  return refresh
}

async function networkFirst(req, cacheName, max) {
  try {
    const res = await fetch(req)
    if (res.ok && res.type !== 'opaque') await put(cacheName, req, res.clone(), max)
    return res
  } catch (e) {
    const cached = await caches.match(req, { cacheName, ignoreVary: true })
    if (cached) return cached
    throw e
  }
}

async function handleNavigation(req, url) {
  if (PRIVATE_PAGE.test(url.pathname)) {
    try { return await fetch(req) } catch (e) { return offlinePage() }
  }

  const network = fetch(req).then(async (res) => {
    if (cacheablePage(res)) await put(PAGES, req.url, res.clone(), MAX_PAGES)
    return res
  })
  const find = async () =>
    (await caches.match(req.url, { cacheName: PAGES, ignoreVary: true })) ||
    (await caches.match(req.url, { cacheName: SHELL, ignoreVary: true }))

  const cached = await find()
  try {
    if (!cached) return await network
    // A slow connection should not block a page we already have.
    const timeout = new Promise((resolve) => setTimeout(() => resolve(cached), NAV_TIMEOUT_MS))
    return await Promise.race([network, timeout])
  } catch (e) {
    if (cached) return cached
    return offlineFallback(url)
  }
}

async function offlineFallback(url) {
  // Same page without the query string, then the language home, then the offline page.
  const noQuery = await caches.match(url.origin + url.pathname, { ignoreVary: true })
  if (noQuery) return noQuery
  const locale = (await storedLocale()) || 'en'
  const prefixed = LOCALES.some((l) => url.pathname === '/' + l || url.pathname.startsWith('/' + l + '/'))
  if (!prefixed || url.pathname === '/') {
    const home = await caches.match(url.origin + '/' + locale, { ignoreVary: true })
    if (home) return home
  }
  return offlinePage()
}

async function handleRsc(req, url) {
  if (PRIVATE_PAGE.test(url.pathname)) return fetch(req)
  try {
    const res = await fetch(req)
    if (cacheablePage(res)) await put(PAGES, req, res.clone(), MAX_PAGES)
    return res
  } catch (e) {
    // Exact match only: an HTML copy of the page must never answer an RSC request.
    const cached = await caches.match(req, { cacheName: PAGES, ignoreVary: true })
    if (cached) return cached
    throw e // Next.js then falls back to a full page load, handled above
  }
}

// ── Daily streak reminder (Web Push, sent by the Supabase function daily-reminder) ──
self.addEventListener('push', (event) => {
  let data = {}
  try { data = event.data ? event.data.json() : {} } catch (e) { data = {} }
  const title = data.title || 'Knowflags'
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: data.tag || 'kf-daily',
    renotify: false,
    data: { url: data.url || '/en/games/today' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const path = (event.notification.data && event.notification.data.url) || '/en/games/today'
  const target = new URL(path, self.location.origin).href
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const w of wins) {
      if (w.url.startsWith(self.location.origin) && 'focus' in w) {
        await w.focus()
        if ('navigate' in w) { try { await w.navigate(target) } catch (e) { /* cross-origin or not controlled */ } }
        return
      }
    }
    await self.clients.openWindow(target)
  })())
})
