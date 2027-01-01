# Knowflags — notes for coding agents

Bilingual (EN/FR) flag encyclopedia, games and forum. Next.js 16 App Router
(Turbopack), next-intl (`/[locale]/…`), Supabase (Postgres + Storage + Auth),
Contentful (blog), deployed on Vercel from `main`.

## Design system — read before any UI work

`docs/DESIGN_SYSTEM.md` is the source of truth (tokens also in `app/globals.css`
and `lib/ds.js`). In short:

- Canvas `#F6F7F9`, white cards with a 1px `#E3E7ED` border, sunken wells `#EEF1F5`.
- Ink `#0E1726` for text, header, footer, dark bands and dark buttons; muted text
  `#566173`; brand blue `#2448D8` for links and primary actions; gold `#F4B400`
  only for the daily game, rewards, "New" and "Suggest flag".
- Fonts: Schibsted Grotesk for headings (`var(--font-display)`), Inter for body,
  JetBrains Mono for codes, ratios, hex/Pantone and years. Always add a
  sans-serif fallback after a font variable.
- Section titles are plain (28px, weight 700). No green overline with a dash.
- No emoji in the UI; SVG line icons only when they help. Empty states use an SVG.
- The name is written **Knowflags** in visible UI.
- Separators: " | " or "-", never "·"; no em dash in visible text.
- Never reintroduce the retired palette: `#F4F1E6`, `#16324F`, `#0B1F3B`,
  `#E2DDD5`, `#E2E8F0`, `#94A3B8`, `#64748B`.

## Conventions

- Inline styles + CSS variables; no Tailwind utility classes.
- Every string bilingual: `const t = (en, fr) => locale === 'fr' ? fr : en`.
- Mobile first, touch targets ≥ 44px; `isMobile = window.innerWidth < 768`.
- ISO codes lowercase in URLs and the database.
- `createClient()` from `@/lib/supabase-server` in server components,
  `@/lib/supabase-client` in client components.
- Loading states use `<PageLoader />`.
- Games listed in several places must stay in sync (`HIDDEN_GAMES` in Header.js,
  GamesPage.js, GamesModule.js, LeaderboardPage.js, ProfilePage.js). Game card
  illustrations live in `components/games/GameArt.js`; no difficulty labels.
- Game screens reuse `components/games/GameSetup.js` (built on the Camembert game):
  `GameSetup` config screen (ink hero band, mode cards with SVG icons, chips,
  pinned Play button), `PlayBar` during play, `GameOver` end screen. Icons come from
  `GameIcon.js`; never emoji. Frame is `calc(100dvh - 60px)`, no page scroll.
- Daily challenges (`/games/today`, lib/dailyChallenges.js): FlagCross of the day,
  Flag of the day and Camembert of the day, same for everyone, reset at midnight
  Zurich time, progress in localStorage. FlagCross (lib/flagCross.js) builds flag
  crosswords from `countries` (region, colors, symbols, adopted_year); the classic
  mode (`/games/flagcross`) saves scores as game `flagcross`. Every game has a
  "How to play" sheet (components/games/HowToPlay.js).
- Identify a flag by photo (components/photo/): matching runs in the browser against
  public/data/flag-index.* (12 × 8 colour grids). Rebuild with
  `node scripts/games/build_flag_index.mjs <flag-icons 4x3 dir>`; the Flag photo index
  workflow does it when flag images change. Opened anywhere with
  `window.dispatchEvent(new CustomEvent('kf:photo-id'))`.
- Flag detail pages (country, region, city) use `components/detail/` (DetailHero,
  ChapterBar, GamesCTA): full-width blocks only. The flag history always uses the
  existing `FlagTimeline` component (Flag evolution).

## Meta titles and descriptions

- Never use the em dash (—) or en dash (–) in a meta title, meta description,
  Open Graph or Twitter text. Use a plain hyphen with spaces (" - ") or rewrite
  the sentence. Em dashes make the snippets look machine-written.
- Text that comes from Contentful or from members (blog title and excerpt,
  forum topics) goes through `plainDashes()` from `lib/seo.js` before it is
  used in metadata.
- Prefer avoiding dashes altogether in new copy when a comma or a shorter
  sentence works.
- Never end a page title with "| Knowflags": the root layout template adds it.
  Every indexable page sets `alternates: pageAlternates(locale, path)` (lib/seo.js);
  hidden or unfinished pages set `robots: { index: false, follow: true }`.

## Thematic flags

Movements, communities, religions, organisations, ensigns, signals, heraldry and
fictional flags live in `public.thematic_flags` (4 umbrellas: identity,
institutions, special, fictional; taxonomy in `lib/thematicFlags.js`). Pages:
`/flags/beliefs`, `/flags/institutions`, `/flags/special`, `/flags/fictional` and
`/flags/<group>/<slug>`. The header menu lists Political, Community and Religious
flags as separate entries that open `/flags/beliefs?category=…`; other
sub-categories are page filters only. Suggestions use flag_type `thematic`
(classification in `submissions.metadata.thematic`) and are inserted on approval.
Names never contain "flag" / "drapeau" (we are on a flag site; country names don't
either): use the people, movement or body itself ("Kurds (Ala Rengîn)" / "Kurdes
(Ala Rengîn)", "Buddhism" / "Bouddhisme"). Only exceptions: flags whose name is the
object itself (Chequered flag, White flag). The detail page title adds "flag".
Never draw or upload copyrighted fictional artwork on your own initiative. Fictional
flag images come from Wikimedia Commons (free licences), or from a file DLN provides
and asks to use (credit the maker and link the source he gives). Every image keeps
`image_credit` (author | licence | source) and `image_source_url`; without an image, a
placeholder shows. The credit shows on the detail page only when the licence requires
attribution (CC BY, CC BY-SA, GPL); public domain and CC0 images show none. Never
remove it for those licences.

## Images are always self-hosted

Never hotlink a flag image (Wikimedia, Reddit, fan wikis…): download it and serve it
from the site. Thematic flags go in `public/flags/thematic/<slug>.<ext>` (the file is
named exactly like the row's slug, keeping the original extension; organisations in
`public/flags/organisations/`), and `image_url` is that local path. For Wikimedia
Commons files, add `"<slug>": {"url": <original upload.wikimedia.org URL>, "local":
"/flags/thematic/<slug>.<ext>"}` to `scripts/wikimedia-images.json` and push: the
"Wikimedia images" workflow downloads them on GitHub and commits them (Wikimedia
rate-limits the agent sandbox). Then set `image_url` once the files are on `main`.

## Country facts (quiz data)

`country_facts` feed a guess-the-country quiz: never name the country, its
capital, cities, monuments or local words in a fact; 8–12 sourced facts per
country across flag / history / culture / geography / fun; check for leaks with
an `ilike` query after inserting.

## Emails

- Submission accepted / rejected emails: `lib/emails/submission.js`, sent from
  `app/api/review-submission` with Resend. They use the published Resend templates
  `kf-submission-{accepted|rejected}-{fr|en}` (variables FLAG_NAME, PAGE_URL,
  PROFILE_URL, IMAGE_HTML, NOTE_HTML) and fall back to the same layout rendered in
  code. Regenerate the template HTML with `node scripts/emails/resend_templates.mjs`.
  Vercel needs `RESEND_API_KEY` (and optionally `RESEND_FROM`).
- Auth emails (confirm signup, reset password, magic link, change email) are sent by
  Supabase through Resend SMTP. Their HTML lives in `supabase/email-templates/`
  (generated by `scripts/emails/supabase_auth_templates.mjs`, French then English)
  and is pasted in Supabase > Authentication > Emails > Templates.

## Suggest a flag (components/FlagSubmitModal.js)

- Regions and cities come from `flag_taxonomy` (the public pages' table), not
  `subnational_flags`. No slug fields: identifiers are built from the names.
- A city can be added with a new region or with no region (`metadata.no_region`).
- Former flags: of a country (`country_flag_history`), or of a region / city
  (`metadata.history_level`; stored in `flag_taxonomy.metadata.flag_history`, shown
  with `FlagTimeline` on the region / city page).
- Subtype `info`: information correction without an image. Approval changes no data
  (the admin applies the fix first) and sends the "correction" email.

## Member profiles

Public profile at `/members/[username]` (`components/members/MemberProfile.js`), fed by
the `public_member_profile(username)` SQL function (counts, accepted flags, best
scores, forum). `/forum/u/[username]` redirects there. Player badges live in
`lib/badges.js` (shared with the private Profile page). "Suggested by" credits on flag
pages use `flag_submission_credit(submission_id)` and `components/detail/SubmittedBy.js`.

## Daily loop (sync, share, reminder)

- Members: finished Daily Flag Crossword / Camembert days are copied to
  `daily_challenge_state` (lib/dailySync.js, mounted by `components/DailySyncProvider.js`);
  Flag of the day results stay in `daily_flag_results` and are mirrored locally in
  `kf-daily-remote-v1` for the hub and the streak. Views re-read on the `kf:daily-sync` event.
- Combined share text (no answer revealed): `challengesShareText()` in lib/dailyChallenges.js.
- `components/games/DailyNudge.js` after a challenge: "Create an account" (login `?mode=signup&next=`)
  and the reminder opt-in. Emoji are allowed in share text only, never in the UI.
- Streak reminder = Web Push, no third party. Client: lib/push.js (VAPID public key), handlers in
  public/sw.js. Server: Supabase function `daily-reminder` (supabase/functions/), called hourly by
  pg_cron job `kf-daily-reminder`; sends at 18:00 Zurich, max one a day, only to subscriptions that
  played in the last 7 days but not today. VAPID private key and cron secret live in
  `private.app_secrets` (read through `push_worker_config()`, service role only).
