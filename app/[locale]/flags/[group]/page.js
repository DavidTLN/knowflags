// app/[locale]/flags/[group]/page.js
//
// Listing of a thematic umbrella: /flags/beliefs, /flags/institutions,
// /flags/special. Data comes from public.thematic_flags (server side); the
// filters (category, subtype, source of fiction, search) run in the browser and
// are kept in the URL. Static siblings (flags/regions, flags/cities) win over
// this dynamic segment.

import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase-server'
import ThematicListPage from '@/components/thematic/ThematicListPage'
import { GROUPS, groupByKey, THEMATIC_SELECT } from '@/lib/thematicFlags'

const BASE_URL = 'https://knowflags.com'
export const revalidate = 3600
export const dynamicParams = false

export function generateStaticParams() {
  return ['en', 'fr'].flatMap(locale => GROUPS.map(g => ({ locale, group: g.key })))
}

export async function generateMetadata({ params }) {
  const { locale, group } = await params
  const g = groupByKey(group)
  if (!g) return {}
  const isFr = locale === 'fr'
  const title = isFr ? (/^drapeaux/i.test(g.fr) ? g.fr : `Drapeaux : ${g.fr}`) : (/flags/i.test(g.en) ? g.en : `${g.en} flags`)
  const description = isFr ? g.descFr : g.descEn
  const path = `/flags/${g.key}`
  return {
    title, description,
    alternates: { canonical: `${BASE_URL}/${locale}${path}`, languages: { en: `${BASE_URL}/en${path}`, fr: `${BASE_URL}/fr${path}`, 'x-default': `${BASE_URL}/en${path}` } },
    openGraph: { type: 'website', title, description, url: `${BASE_URL}/${locale}${path}`, siteName: 'Knowflags', images: [{ url: '/og-image.png', width: 1200, height: 630, alt: title }] },
  }
}

export default async function Page({ params }) {
  const { locale, group } = await params
  const g = groupByKey(group)
  if (!g) notFound()
  const supabase = createClient()
  const { data } = await supabase.from('thematic_flags').select(THEMATIC_SELECT)
    .eq('umbrella', g.umbrella).eq('is_published', true)
    .order('sort_order', { ascending: true }).order('name_en', { ascending: true })
  return <ThematicListPage groupKey={g.key} rows={data || []} locale={locale} />
}
