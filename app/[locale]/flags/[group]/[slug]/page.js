// app/[locale]/flags/[group]/[slug]/page.js
//
// Detail page of a thematic flag (movement, community, religion, organisation,
// ensign, signal, fictional flag...). Rendered on the server for SEO, using the
// shared detail template (hero band + chapter bar).

import { notFound, permanentRedirect } from 'next/navigation'
import { createClient } from '@/lib/supabase-server'
import ThematicDetailPage from '@/components/thematic/ThematicDetailPage'
import { groupByKey, groupOfUmbrella, CATEGORIES, THEMATIC_SELECT } from '@/lib/thematicFlags'

const BASE_URL = 'https://knowflags.com'
export const revalidate = 3600
export const dynamicParams = true

async function getFlag(slug) {
  const supabase = createClient()
  const { data } = await supabase.from('thematic_flags').select('*').eq('slug', String(slug).toLowerCase()).eq('is_published', true).maybeSingle()
  return data
}

export async function generateStaticParams() {
  try {
    const { data } = await createClient().from('thematic_flags').select('slug, umbrella').eq('is_published', true)
    return (data || []).flatMap(r => ['en', 'fr'].map(locale => ({ locale, group: groupOfUmbrella(r.umbrella)?.key, slug: r.slug }))).filter(p => p.group)
  } catch {
    return []
  }
}

export async function generateMetadata({ params }) {
  const { locale, group, slug } = await params
  const row = await getFlag(slug)
  if (!row) return { title: locale === 'fr' ? 'Drapeau introuvable' : 'Flag not found' }
  const isFr = locale === 'fr'
  const name = isFr ? row.name_fr : row.name_en
  const cat = CATEGORIES[row.category]
  const title = isFr ? `${name} : drapeau, histoire et signification` : `${name}: flag, history and meaning`
  const description = (isFr ? row.summary_fr : row.summary_en) || (isFr ? cat?.descFr : cat?.descEn)
  const path = `/flags/${group}/${row.slug}`
  return {
    title, description,
    alternates: { canonical: `${BASE_URL}/${locale}${path}`, languages: { en: `${BASE_URL}/en${path}`, fr: `${BASE_URL}/fr${path}`, 'x-default': `${BASE_URL}/en${path}` } },
    openGraph: { type: 'article', title, description, url: `${BASE_URL}/${locale}${path}`, siteName: 'Knowflags',
      images: [{ url: row.image_url && row.image_url.startsWith('http') ? row.image_url : '/og-image.png', alt: title }] },
  }
}

export default async function Page({ params }) {
  const { locale, group, slug } = await params
  const g = groupByKey(group)
  if (!g) notFound()
  const row = await getFlag(slug)
  if (!row) notFound()
  const rowGroup = groupOfUmbrella(row.umbrella)
  if (rowGroup && rowGroup.key !== g.key) permanentRedirect(`/${locale}/flags/${rowGroup.key}/${row.slug}`)

  const { data: related } = await createClient().from('thematic_flags').select(THEMATIC_SELECT)
    .eq('category', row.category).eq('is_published', true).neq('id', row.id)
    .order('sort_order', { ascending: true }).limit(12)

  return <ThematicDetailPage row={row} related={related || []} locale={locale} />
}
