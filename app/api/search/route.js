// app/api/search/route.js
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { getAllPosts } from '@/lib/contentful'
import { CATEGORIES } from '@/lib/thematicFlags'

export const runtime = 'nodejs'

export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const raw    = (searchParams.get('q') || '').trim()
  const locale = searchParams.get('locale') === 'fr' ? 'fr' : 'en'

  // Sanitize: strip characters that would break the PostgREST `.or(...)` filter
  const q = raw.replace(/[,%()]/g, ' ').trim()
  if (q.length < 2) return NextResponse.json({ countries: [], places: [], thematic: [], posts: [] })

  const like = `%${q}%`

  // ── Countries (Supabase) ────────────────────────────────────────────────
  let countries = []
  try {
    const supabase = await createClient()
    const { data } = await supabase
      .from('countries')
      .select('iso_code, name_en, name_fr, region')
      .or(`name_en.ilike.${like},name_fr.ilike.${like}`)
      .order(locale === 'fr' ? 'name_fr' : 'name_en')
      .limit(8)

    countries = (data || []).map(c => ({
      iso:    c.iso_code.toLowerCase(),
      name:   locale === 'fr' ? c.name_fr : c.name_en,
      region: c.region || null,
    }))
  } catch (e) {
    console.error('search: countries failed', e)
  }

  // ── Cities and regions (flag_taxonomy) ──────────────────────────────────
  let places = []
  try {
    const supabase = await createClient()
    const { data } = await supabase
      .from('flag_taxonomy')
      .select('slug, flag_type, name_en, name_fr, image_path, parent:parent_id(name_en, name_fr), country:country_id(name_en, name_fr)')
      .in('flag_type', ['city', 'region'])
      .or(`name_en.ilike.${like},name_fr.ilike.${like}`)
      .order(locale === 'fr' ? 'name_fr' : 'name_en')
      .limit(8)

    const pick = (o) => o ? ((locale === 'fr' ? o.name_fr : o.name_en) || o.name_en || o.name_fr) : null
    places = (data || []).map(f => ({
      slug: f.slug,
      type: f.flag_type,
      name: (locale === 'fr' ? f.name_fr : f.name_en) || f.name_en || f.name_fr,
      image_path: f.image_path || null,
      place: [pick(f.parent), pick(f.country)].filter((v, i, a) => v && a.indexOf(v) === i).join(', ') || null,
    }))
  } catch (e) {
    console.error('search: cities and regions failed', e)
  }

  // ── Thematic flags (Supabase): movements, communities, religions, organisations,
  // ensigns, signals, heraldry, fictional flags ────────────────────────────────
  let thematic = []
  try {
    const supabase = await createClient()
    const { data } = await supabase
      .from('thematic_flags')
      .select('slug, umbrella, category, name_en, name_fr, image_url')
      .eq('is_published', true)
      .or(`name_en.ilike.${like},name_fr.ilike.${like}`)
      .order(locale === 'fr' ? 'name_fr' : 'name_en')
      .limit(8)

    thematic = (data || []).map(f => ({
      slug:     f.slug,
      umbrella: f.umbrella,
      name:     (locale === 'fr' ? f.name_fr : f.name_en) || f.name_en || f.name_fr,
      category: CATEGORIES[f.category] ? (locale === 'fr' ? CATEGORIES[f.category].fr : CATEGORIES[f.category].en) : null,
      image:    f.image_url && f.image_url.startsWith('http') ? f.image_url : null,
    }))
  } catch (e) {
    console.error('search: thematic flags failed', e)
  }

  // ── Blog posts (Contentful) ─────────────────────────────────────────────
  let posts = []
  try {
    const all = await getAllPosts(locale)
    const ql  = q.toLowerCase()
    posts = (all || [])
      .filter(p =>
        (p.title || '').toLowerCase().includes(ql) ||
        (p.excerpt || '').toLowerCase().includes(ql)
      )
      .slice(0, 5)
      .map(p => ({ slug: p.slug, title: p.title, excerpt: p.excerpt || '' }))
  } catch (e) {
    console.error('search: posts failed', e)
  }

  return NextResponse.json({ countries, places, thematic, posts })
}