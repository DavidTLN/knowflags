# Knowflags design system (2026)

The source of truth for every new screen. Code tokens live in `app/globals.css`
(CSS variables) and `lib/ds.js` (JS constants). The visual reference is the
"Knowflags" Design System artifact and the "KnowFlags Redesign" canvas.

## Principles

1. **The flags are the colour.** The interface stays neutral (cool greys, white,
   ink) so flags stand out. Never tint a whole page with a brand colour.
2. **Words before icons.** Plain text labels, few icons, no emoji anywhere in the UI.
   Use simple SVG line icons only when they help.
3. **Gold is a reward.** Gold marks the daily game, achievements, "Suggest a flag"
   and "New" badges. Nothing else.
4. **Blocks one after another.** Pages are a stack of clear blocks with a plain
   title. No tabs to hide content.

## Brand

- Logo: the existing square mark (`/logo-square.svg`), unchanged.
- Name: **Knowflags**, one capital (never "KnowFlags" in visible UI). Wordmark in
  Inter 900, 26px (22px on phones), letter-spacing -0.5px, white on the header.

## Colour tokens

| Token | Hex | Use |
|---|---|---|
| `canvas` / `--color-bg` | `#F6F7F9` | Page background |
| `surface` | `#FFFFFF` | Cards, panels, modals |
| `bg-alt` | `#FAFBFC` | Nested panels (filter column) |
| `sunken` | `#EEF1F5` | Flag frames, inactive chips, wells |
| `line` / `--color-border` | `#E3E7ED` | Default borders, dividers |
| `line-strong` | `#C9D0DA` | Inputs, outlined buttons |
| `ink` / `--color-ink` | `#0E1726` | Text, header, footer, dark bands, dark buttons, active chips |
| `ink-hover` | `#1F2B40` | Hover of ink buttons |
| `muted` | `#566173` | Secondary text, captions, labels |
| `light` | `#8A94A6` | Placeholders, tertiary text |
| `brand` | `#2448D8` | Links, primary actions, focus ring |
| `brand-tint` | `#EBF0FF` | Selected item background, info panels |
| `gold` | `#F4B400` | Accent (see principle 3) |
| `gold-tint` / `gold-ink` | `#FFF4D6` / `#7A4B00` | Leaderboard and reward panels |
| `success` / tint | `#12804A` / `#DCF3E6` | Correct answers, "Current" badges |
| `danger` / tint | `#D62828` / `#FEE2E2` | Errors, destructive actions |

Retired (do not use): beige `#F4F1E6`, navy `#16324F` / `#0B1F3B`, slate
`#E2E8F0` `#94A3B8` `#64748B`, warm greys `#E2DDD5` `#8A8278`.

Continent tiles keep their own tints (`lib`-level `CONTINENTS` map: Europe
`#EBF1FB`, Africa `#FDF0E8`, Asia `#E8F5EE`, Americas purples, Oceania `#E8F6FC`).

## Typography

| Role | Font | Notes |
|---|---|---|
| Display / headings | Schibsted Grotesk (`var(--font-display)`) | h1 44–60px weight 800, tracking -0.035em; section titles 28px (24px phone) weight 700, tracking -0.02em |
| Body | Inter (`var(--font-body)`) | 15–18px, weight 400–600, line-height 1.5–1.6 |
| Data | JetBrains Mono (`var(--font-mono)`) | ISO codes, ratios, hex and Pantone values, years ("Since 1889") |
| Label | Inter 12px, weight 600, uppercase, 0.06em | Small group labels ("COLOURS", "FILTERS") |

Always add a sans-serif fallback after a font variable:
`fontFamily: 'var(--font-display), Inter, sans-serif'`.

## Spacing, radius, shadow

- Spacing scale: 4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48 / 64 / 80px.
- Page width 1200px, side padding 24px (16px under 768px).
- Space between home blocks: 64px desktop, 40px phone.
- Radius: chips and pills 9999px, buttons 10px, small cards 12–14px, cards 16px,
  hero cards 20px.
- Shadows only on hover or floating elements: `0 8px 28px rgba(14,23,38,0.12)`.
  Cards at rest have a 1px `line` border and no shadow.

## Components

- **Section header**: plain title (Schibsted, 28px, 700) with an optional link on
  the right in `brand` ("All countries →"). No green overline, no dash.
- **Card**: white, 1px `#E3E7ED` border, radius 16px, padding 24–28px (18px phone).
  Hover: translateY(-3px) and the shadow above.
- **Flag frame**: `sunken` background, 3:2, the flag centred with
  `object-fit: contain` and a 1px hairline (`drop-shadow(0 0 0.6px rgba(14,23,38,0.45))`).
- **Button primary**: `brand` background, white text, 44–48px high, radius 10px.
- **Button dark**: `ink` background, white text. **Button secondary**: white, 1px
  `line-strong` border, ink text. **Gold button**: only for the daily game and
  Suggest a flag, with ink text.
- **Chip / filter**: 34–36px high, radius 9999px, no border. Inactive `sunken` with
  ink text; active `ink` with white text. Removable active filters show a small ×.
- **Segmented control**: `sunken` track, 4px padding, active segment `ink`.
- **Colour swatch**: round, inset 1px hairline; selected = 2px white + 2px ink ring.
- **Input**: white, 1px `line-strong`, radius 10–14px; focus border `brand` with
  `0 0 0 3px rgba(36,72,216,0.15)`.
- **Header**: ink, 60–64px, logo + Knowflags wordmark, text links, search, gold
  "Suggest flag" button, Sign in. Mobile: burger menu with Suggest flag inside.
- **Footer**: ink, logo, copyright "Knowflags", language, "Pay me a coffee" (gold).
  No social media links until official accounts exist.
- **Flag of the day card**: ink card, gold "Flag of the day | n° X" label, mystery
  flag, "Can you find today's flag?", 5 guess bars, gold Play button. Always above
  the fold on the home page.
- **Game card**: illustration (`components/games/GameArt.js`), game name, one line
  of description. No difficulty label.
- **Empty state**: SVG search icon + one sentence. Never an emoji.

## Layout rules

- Mobile first; touch targets at least 44px.
- Bilingual EN/FR on every string: `t('English', 'Français')`.
- Game screens: full height `calc(100dvh - 60px)`, ink background during play,
  light end screen.
- Flag detail pages (country, region, city) share one template:
  `components/detail/DetailHero.js` (white band: breadcrumb and flag on the left;
  codes line with "Report an issue" on the same row, the name alone as h1, lead,
  quick facts grid on the right), then the sticky `ChapterBar` (one pill per block,
  wrap each block in `ChapterAnchor`), then full-width blocks one after another.
  No half-width blocks.
- Country page order: design (description, design & symbolism), flag evolution,
  etiquette & protocol, map, subnational flags (regions/cities tabs + search), did
  you know, `GamesCTA` (links to the games page), more from the region, continents.
  The flag history always uses the existing Flag evolution component (`FlagTimeline`).
- Region and city pages keep their own blocks (about, colours & symbols, where it
  belongs, cities, twin towns, did you know, other regions) in the same template.

## Writing rules

- Separator between short items: " | " (or a simple "-"). Never "·".
- No em dash in visible text; use a colon, a full stop or parentheses instead.
  Year ranges use a hyphen: 1889-1960.
