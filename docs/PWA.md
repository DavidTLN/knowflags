# Knowflags as an installable app (PWA)

Knowflags is a Progressive Web App: it can be installed from the browser on Android,
desktop and iOS, works offline for what the visitor has already opened, and can be
packaged for the Google Play Store, Microsoft Store and Apple App Store.

## What is in the repo

| File | Role |
| --- | --- |
| `app/manifest.js` | Web app manifest, served at `/manifest.webmanifest` (name, colours, icons, shortcuts) |
| `public/sw.js` | Service worker (hand written, no dependency) |
| `public/offline.html` | Bilingual page shown when a page is not saved yet |
| `public/icons/` | 192 and 512 px icons, plus maskable versions (generated from `public/logo-square.svg`) |
| `components/PWAProvider.js` | Registers the worker, install banner (Chromium + iOS instructions), offline notice |
| `app/[locale]/layout.js` | `appleWebApp` metadata, `theme-color`, mounts `PWAProvider` |
| `next.config.mjs` | `no-cache` headers for `/sw.js` and `/offline.html` |

Colours follow the 2026 design system: `theme_color` is ink `#0E1726`, `background_color`
is canvas `#F6F7F9`.

## Offline behaviour

| Content | Strategy |
| --- | --- |
| Pages (HTML and client navigations) | Network first, 3 s timeout, saved copy as fallback. Up to 80 pages. |
| `/_next/static/*` | Cache first (hashed file names) |
| Flag images (local, flagcdn, Supabase Storage, Wikimedia) | Stale while revalidate, up to 600 images |
| Supabase reads on public tables (`countries`, `country_facts`, `country_flag_history`, `flag_taxonomy`, `subnational_flags`, `thematic_flags`, `country_stats`) | Network first, saved copy as fallback |
| Auth, admin, profile, reset-password, `/api/*`, writes | Never stored, never intercepted |

Offline means "what the visitor has already opened": a page or game that was never
loaded on the device shows `offline.html`. The home, games and countries pages for
both languages are pre-cached when the worker installs.

Scores played offline are not synced by the worker. `lib/pendingScore.js` and
`PendingScoreFlusher` already queue scores, check that they behave as expected offline.

Add a new public table to offline play by adding its name to `PUBLIC_TABLES` in `sw.js`.
After a change to `sw.js` that must clear old caches, bump `VERSION` at the top of the file.

## Test it locally

The worker only registers in production builds.

```
npm run build
npm start
```

In Chrome DevTools, Application tab: check Manifest (no warnings), Service Workers
(activated), then tick "Offline" in the Network tab and reload a page you visited. Run
a Lighthouse audit for the installability checks.

## Publishing in the stores

Prerequisites for all three: the site is live over HTTPS (it is), the manifest is valid,
a privacy policy URL exists, and 2 to 8 phone screenshots (1080 x 1920 or similar) are ready.

### Google Play (Trusted Web Activity)

1. Create a Google Play developer account (one-time fee, identity check).
2. Go to pwabuilder.com, enter `https://knowflags.com`, choose Android, generate the
   package (or use Bubblewrap). Keep the signing key safe, losing it blocks updates.
3. Play App Signing gives you a SHA-256 fingerprint. Publish it at
   `public/.well-known/assetlinks.json` so the app opens full screen without a browser bar:

```json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.knowflags.app",
    "sha256_cert_fingerprints": ["REPLACE_WITH_PLAY_APP_SIGNING_SHA256"]
  }
}]
```

4. Upload the `.aab`, fill the store listing, content rating and data safety form
   (Supabase auth, analytics through GTM and Cookiebot), submit for review.

New personal developer accounts must currently run a closed test with a minimum number
of testers for a few weeks before they can publish to production. Check the current rule
in the Play Console.

### Microsoft Store

pwabuilder.com, choose Windows, generate the package, upload it in Partner Center.
Easiest of the three, no extra site file needed.

### Apple App Store

Apple does not accept a bare PWA. PWABuilder generates an iOS project that wraps the site
in a WKWebView, which you build in Xcode on a Mac and submit with an Apple Developer
account (yearly fee). App Review guideline 4.2 rejects apps that are only a repackaged
website, so the listing must show real app value: offline play, daily flag, install
shortcuts. Expect one or two review rounds. Meanwhile iOS users can already install from
Safari with Share, then "Add to Home Screen" (the install banner explains it).

## Known limits

- iOS Safari has no install prompt API and clears site data after a few weeks without a visit.
- Cross-origin images are only saved when the host sends CORS headers (flagcdn, Supabase
  Storage and Wikimedia do).
- No push notifications yet (the daily flag would be the natural first use).
