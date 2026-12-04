// app/sitemap.js
//
// Served at https://knowflags.com/sitemap.xml
//
// IMPORTANT — semantique de <lastmod>
// -----------------------------------
// <lastmod> = date de derniere modification DE LA PAGE, jamais la date d'un
// evenement historique decrit par la page.
// Utiliser `countries.last_flag_change` provoquait 160 erreurs "Date non valide"
// dans la Search Console : 80 pays ont une derniere modification de drapeau
// anterieure a 1970 (Monaco 1339, Danemark 1370, Royaume-Uni 1801...), et Google
// rejette ces dates.
//
// Regles appliquees ici :
//  1. source = `updated_at` (timestamp reel de modification de la ligne en base)
//  2. toute date est bornee : >= LASTMOD_FLOOR et <= maintenant
//  3. si aucune date fiable n'existe, <lastmod> est simplement OMIS
//     (une date absente vaut mieux qu'une date fausse : Google finit par
//      ignorer completement un lastmod juge non fiable)

import { createClient } from '@/lib/supabase-server'

const BASE = 'https://knowflags.com'
const LOCALES = ['en', 'fr']

// Plancher : rien sur le site n'est plus ancien que la mise en ligne.
// Toute date anterieure est ecretee a cette valeur.
const LASTMOD_FLOOR = new Date('2025-01-01T00:00:00.000Z')

// Regenere le sitemap une fois par jour.
export const revalidate = 86400

// Pages de détail des drapeaux de villes et de régions (≈ 4 600 URL) retirées du
// sitemap pour l'instant. Ajoutées le 15 novembre, elles ont fait passer le sitemap
// de 600 à 5 106 URL : les robots les ont découvertes d'un coup (pic de requêtes
// Vercel du 16 novembre, plafond Hobby de 1 M de requêtes par mois). Elles restent
// en ligne et accessibles par les liens internes. À remettre (true) une fois les
// pages pays indexées et ces pages rendues côté serveur.
const INCLUDE_SUBNATIONAL_DETAIL = false

// ── Helpers ──────────────────────────────────────────────────────────────────

// Normalise et borne une date. Retourne null si inutilisable.
function lastmod(value) {
  if (!value) return null
  const d = value instanceof Date ? value : new Date(value)
  const t = d.getTime()
  if (Number.isNaN(t)) return null
  const now = Date.now()
  if (t > now) return new Date(now)             // pas de date dans le futur
  if (t < LASTMOD_FLOOR.getTime()) return LASTMOD_FLOOR
  return d
}

// Bloc hreflang (self-referencing + x-default) pour un chemin sans locale.
function alt(path) {
  return {
    languages: {
      en: `${BASE}/en${path}`,
      fr: `${BASE}/fr${path}`,
      'x-default': `${BASE}/en${path}`,
    },
  }
}

// Construit une entree ; `lastModified` n'est ajoute que s'il est fiable.
function entry(locale, path, { priority, changeFrequency, date }) {
  const d = lastmod(date)
  return {
    url: `${BASE}/${locale}${path}`,
    ...(d ? { lastModified: d } : {}),
    changeFrequency,
    priority,
    alternates: alt(path),
  }
}

// Date la plus recente d'une liste (ou null).
function newest(dates) {
  const valid = dates.map(lastmod).filter(Boolean)
  if (!valid.length) return null
  return new Date(Math.max(...valid.map(d => d.getTime())))
}

async function safe(fn, fallback) {
  try {
    return await fn()
  } catch (e) {
    console.error('sitemap:', e?.message)
    return fallback
  }
}

// ── Pages statiques ──────────────────────────────────────────────────────────
// `dated: true`  → lastmod pilote par la fraicheur du contenu (voir plus bas)
// `dated: false` → aucun lastmod emis (page structurelle, pas de signal fiable)

const STATIC_PATHS = [
  { path: '',               priority: 1.0, changeFrequency: 'weekly',  dated: 'content' },
  { path: '/countries',     priority: 0.9, changeFrequency: 'weekly',  dated: 'countries' },
  { path: '/blog',          priority: 0.8, changeFrequency: 'weekly',  dated: 'blog' },
  { path: '/games',         priority: 0.7, changeFrequency: 'monthly', dated: null },
  { path: '/games/daily',   priority: 0.7, changeFrequency: 'daily',   dated: null },
  { path: '/games/flag-reveal',  priority: 0.6, changeFrequency: 'monthly', dated: null },
  { path: '/games/flag-quiz',    priority: 0.6, changeFrequency: 'monthly', dated: null },
  { path: '/games/flag-drawing', priority: 0.6, changeFrequency: 'monthly', dated: null },
  { path: '/games/camembert',    priority: 0.6, changeFrequency: 'monthly', dated: null },
  { path: '/games/today',        priority: 0.7, changeFrequency: 'daily',   dated: null },
  { path: '/games/flagcross',    priority: 0.6, changeFrequency: 'monthly', dated: null },
  { path: '/games/flagcross/daily', priority: 0.6, changeFrequency: 'daily', dated: null },
  { path: '/games/camembert/daily', priority: 0.6, changeFrequency: 'daily', dated: null },
  { path: '/games/flag-ranker',  priority: 0.6, changeFrequency: 'monthly', dated: null },
  { path: '/games/flag-locator', priority: 0.6, changeFrequency: 'monthly', dated: null },
  { path: '/games/past-flag',    priority: 0.6, changeFrequency: 'monthly', dated: null },
  { path: '/forum',         priority: 0.7, changeFrequency: 'daily',   dated: 'forum' },
  { path: '/flags/cities',  priority: 0.6, changeFrequency: 'monthly', dated: 'cities' },
  { path: '/flags/regions', priority: 0.6, changeFrequency: 'monthly', dated: null },
  { path: '/flags/beliefs',      priority: 0.6, changeFrequency: 'monthly', dated: null },
  { path: '/flags/institutions', priority: 0.6, changeFrequency: 'monthly', dated: null },
  { path: '/flags/special',      priority: 0.6, changeFrequency: 'monthly', dated: null },
  { path: '/flags/fictional',    priority: 0.6, changeFrequency: 'monthly', dated: null },
  { path: '/true-size',     priority: 0.5, changeFrequency: 'monthly', dated: null },
  { path: '/leaderboard',   priority: 0.4, changeFrequency: 'daily',   dated: null },
]

const CONTINENT_SLUGS = [
  'europe', 'africa', 'asia',
  'north-americas', 'central-americas', 'south-americas', 'oceania',
]

// ── Sitemap ──────────────────────────────────────────────────────────────────

export default async function sitemap() {
  const supabase = await safe(async () => await createClient(), null)

  // ── Pays ───────────────────────────────────────────────────────────────────
  const countries = await safe(async () => {
    if (!supabase) return []
    const { data } = await supabase
      .from('countries')
      .select('iso_code, updated_at')
      .order('iso_code')
    return data || []
  }, [])

  // ── Drapeaux de villes ─────────────────────────────────────────────────────
  const cityFlags = await safe(async () => {
    if (!supabase) return []
    const { data } = await supabase
      .from('flag_taxonomy')
      .select('slug, updated_at')
      .eq('flag_type', 'city')
    return data || []
  }, [])

  // ── Drapeaux de régions (seulement celles qui ont un drapeau : les autres sont en noindex)
  const regionFlags = await safe(async () => {
    if (!supabase) return []
    const out = []
    for (let from = 0; ; from += 1000) {
      const { data } = await supabase
        .from('flag_taxonomy')
        .select('slug, updated_at')
        .eq('flag_type', 'region').not('image_path', 'is', null)
        .order('slug').range(from, from + 999)
      out.push(...(data || []))
      if (!data || data.length < 1000) break
    }
    return out
  }, [])

  // ── Drapeaux thematiques (mouvements, organisations, fiction...) ───────────
  const thematicFlags = await safe(async () => {
    if (!supabase) return []
    const { data } = await supabase.from('thematic_flags').select('slug, umbrella, updated_at').eq('is_published', true)
    return data || []
  }, [])

  // ── Articles de blog ───────────────────────────────────────────────────────
  const posts = await safe(async () => {
    const { getAllPosts } = await import('@/lib/contentful')
    const items = (await getAllPosts('en')) || []
    return items.map(p => ({
      slug: p.slug,
      date: p.updatedAt || p.publishedAt || null,
    }))
  }, [])

  // ── Forum : categories publiques ───────────────────────────────────────────
  // Seules les sections visibles sans compte sont listees. Une section masquee
  // ou reservee aux membres renverrait une page vide (ou un 403) au crawler.
  const forumCategories = await safe(async () => {
    if (!supabase) return []
    const { data } = await supabase
      .from('forum_categories')
      .select('id, slug, updated_at, parent_id')
      .eq('is_hidden', false)
      .eq('min_role_to_view', 'public')
      .order('position')
    return data || []
  }, [])

  const publicCategoryIds = new Set(forumCategories.map(c => c.id))
  const categorySlugById = {}
  forumCategories.forEach(c => { categorySlugById[c.id] = c.slug })

  // ── Forum : sujets ─────────────────────────────────────────────────────────
  // La policy RLS `forum_topics_read` ne renvoie deja que les sujets approuves
  // et non archives au client anonyme ; le filtre explicite documente l'intention
  // et protege le sitemap si la policy evolue.
  const forumTopics = await safe(async () => {
    if (!supabase) return []
    const { data } = await supabase
      .from('forum_topics')
      .select('slug, category_id, last_post_at, updated_at, created_at')
      .eq('moderation', 'approved')
      .neq('status', 'archived')
      .order('last_post_at', { ascending: false })
      .limit(5000)
    return (data || []).filter(t => t.slug && publicCategoryIds.has(t.category_id))
  }, [])

  // ── Dates agregees pour les pages d'index ──────────────────────────────────
  const countriesDate = newest(countries.map(c => c.updated_at))
  const citiesDate    = newest(cityFlags.map(f => f.updated_at))
  const blogDate      = newest(posts.map(p => p.date))
  const forumDate     = newest(forumTopics.map(t => t.last_post_at || t.updated_at || t.created_at))
  const contentDate   = newest([countriesDate, citiesDate, blogDate])

  const AGGREGATES = {
    content: contentDate,
    countries: countriesDate,
    cities: citiesDate,
    blog: blogDate,
    forum: forumDate,
  }

  const entries = []

  for (const locale of LOCALES) {
    // Pages statiques
    for (const s of STATIC_PATHS) {
      entries.push(entry(locale, s.path, {
        priority: s.priority,
        changeFrequency: s.changeFrequency,
        date: s.dated ? AGGREGATES[s.dated] : null,
      }))
    }

    // Continents — pas de lastmod fiable (contenu semi-statique)
    for (const slug of CONTINENT_SLUGS) {
      entries.push(entry(locale, `/continents/${slug}`, {
        priority: 0.7,
        changeFrequency: 'monthly',
        date: countriesDate,
      }))
    }

    // Pays
    for (const c of countries) {
      if (!c.iso_code) continue
      entries.push(entry(locale, `/countries/${c.iso_code.toLowerCase()}`, {
        priority: 0.8,
        changeFrequency: 'monthly',
        date: c.updated_at,
      }))
    }

    // Villes
    for (const f of INCLUDE_SUBNATIONAL_DETAIL ? cityFlags : []) {
      if (!f.slug) continue
      entries.push(entry(locale, `/flags/cities/${f.slug}`, {
        priority: 0.5,
        changeFrequency: 'monthly',
        date: f.updated_at,
      }))
    }

    // Régions
    for (const f of INCLUDE_SUBNATIONAL_DETAIL ? regionFlags : []) {
      if (!f.slug) continue
      entries.push(entry(locale, `/flags/regions/${f.slug}`, {
        priority: 0.5,
        changeFrequency: 'monthly',
        date: f.updated_at,
      }))
    }

    // Drapeaux thematiques
    const UMBRELLA_PATH = { identity: 'beliefs', institutions: 'institutions', special: 'special', fictional: 'fictional' }
    for (const f of thematicFlags) {
      if (!f.slug || !UMBRELLA_PATH[f.umbrella]) continue
      entries.push(entry(locale, `/flags/${UMBRELLA_PATH[f.umbrella]}/${f.slug}`, {
        priority: 0.5,
        changeFrequency: 'monthly',
        date: f.updated_at,
      }))
    }

    // Blog
    for (const p of posts) {
      if (!p.slug) continue
      entries.push(entry(locale, `/blog/${p.slug}`, {
        priority: 0.7,
        changeFrequency: 'monthly',
        date: p.date,
      }))
    }

    // Forum — sections
    for (const c of forumCategories) {
      if (!c.slug) continue
      entries.push(entry(locale, `/forum/${c.slug}`, {
        priority: 0.5,
        changeFrequency: 'daily',
        date: c.updated_at,
      }))
    }

    // Forum — sujets
    for (const tpc of forumTopics) {
      const catSlug = categorySlugById[tpc.category_id]
      if (!catSlug) continue
      entries.push(entry(locale, `/forum/${catSlug}/${tpc.slug}`, {
        priority: 0.4,
        changeFrequency: 'weekly',
        date: tpc.last_post_at || tpc.updated_at || tpc.created_at,
      }))
    }
  }

  return entries
}