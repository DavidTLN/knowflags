import { plainDashes, pageAlternates } from '@/lib/seo'
import { createClient } from '@/lib/supabase-server'
// app/[locale]/blog/[slug]/page.js

import { getPostBySlug, getAllSlugs, getAllPosts } from '@/lib/contentful'
import BlogPostPage from '@/components/blog/BlogPostPage'
import { notFound } from 'next/navigation'

// Page prérendue : les données Contentful (articles) sont relues au plus toutes les 60 s.
export const revalidate = 60

export const dynamic = 'force-dynamic'

const RELATED_LIMIT = 6

export async function generateStaticParams() {
  try {
    const slugs = await getAllSlugs()
    return slugs.map(slug => ({ slug }))
  } catch {
    return []
  }
}

export async function generateMetadata({ params }) {
  const { locale, slug } = await params
  try {
    const post = await getPostBySlug(slug, locale)
    if (!post) return {}
    const title = plainDashes(post.title)
    const description = plainDashes(post.excerpt)
    return {
      title,
      description,
      alternates: pageAlternates(locale, `/blog/${slug}`),
      openGraph: {
        title,
        description,
        url: `https://knowflags.com/${locale}/blog/${slug}`,
        type: 'article',
        ...(post.publishedAt ? { publishedTime: post.publishedAt } : {}),
        images: post.coverImage ? [post.coverImage] : [],
      },
    }
  } catch {
    return {}
  }
}

// ── Related posts: shared tags first, then most recent ──────────────────────
// ── Countries linked from the article ─────────────────────────────────────
// Internal links blog -> country pages: the countries tagged on the post in
// Contentful (relatedCountries, "all" ignored) first, then the countries the
// article names, in order of first mention. Names are matched case-sensitively
// on whole words to avoid false hits.
function richTextToPlain(node) {
  if (!node) return ''
  if (typeof node.value === 'string') return node.value
  return (node.content || []).map(richTextToPlain).join(' ')
}

const MAX_ARTICLE_COUNTRIES = 12

async function countriesForPost(post, locale) {
  try {
    const supabase = await createClient()
    const { data } = await supabase.from('countries').select('iso_code, name_en, name_fr')
    if (!data?.length) return []
    const byIso = new Map(data.map(c => [String(c.iso_code).toLowerCase(), c]))
    const picked = []
    const add = (iso) => { if (byIso.has(iso) && !picked.includes(iso)) picked.push(iso) }
    for (const iso of post.relatedCountries || []) add(String(iso).toLowerCase())

    const text = `${post.title || ''} ${post.excerpt || ''} ${richTextToPlain(post.body)}`
    const esc = (v) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const hits = []
    for (const c of data) {
      const name = locale === 'fr' ? c.name_fr : c.name_en
      if (!name || name.length < 4) continue
      const m = new RegExp(`(^|[^\\p{L}-])${esc(name)}(?![\\p{L}]|-\\p{L})`, 'u').exec(text)
      if (m) {
        const start = m.index + m[1].length
        hits.push([start, start + name.length, String(c.iso_code).toLowerCase()])
      }
    }
    // A short name inside a longer one ("Guinée" in "Guinée équatoriale") is not a hit
    const kept = hits.filter(([s0, e0], i) => !hits.some(([s1, e1], j) => j !== i && s1 <= s0 && e0 <= e1 && (e1 - s1) > (e0 - s0)))
    kept.sort((a, b) => a[0] - b[0]).forEach(([, , iso]) => add(iso))
    return picked.slice(0, MAX_ARTICLE_COUNTRIES).map(iso => {
      const c = byIso.get(iso)
      return { iso, name: locale === 'fr' ? c.name_fr : c.name_en }
    })
  } catch (err) {
    console.error('Article countries error:', err?.message)
    return []
  }
}

function pickRelated(post, allPosts) {
  const currentTags = new Set((post.tags ?? []).map(tag => String(tag).toLowerCase()))

  return allPosts
    .filter(p => p.slug !== post.slug)
    .map(p => ({
      post: p,
      score: (p.tags ?? []).reduce(
        (acc, tag) => acc + (currentTags.has(String(tag).toLowerCase()) ? 1 : 0),
        0
      ),
      time: p.publishedAt ? new Date(p.publishedAt).getTime() : 0,
    }))
    .sort((a, b) => (b.score - a.score) || (b.time - a.time))
    .slice(0, RELATED_LIMIT)
    .map(entry => entry.post)
}

export default async function PostPage({ params }) {
  const { locale, slug } = await params

  let post = null
  try {
    post = await getPostBySlug(slug, locale)
  } catch (err) {
    console.error('Contentful error:', err?.message)
  }
  if (!post) notFound()

  let relatedPosts = []
  try {
    const allPosts = await getAllPosts(locale)
    relatedPosts = pickRelated(post, allPosts)
  } catch (err) {
    console.error('Contentful related posts error:', err?.message)
  }

  const articleCountries = await countriesForPost(post, locale)

  return <BlogPostPage post={post} relatedPosts={relatedPosts} articleCountries={articleCountries} />
}