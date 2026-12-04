// app/[locale]/page.js
import Hero from '@/components/Hero'
import HomeHero from '@/components/home/HomeHero'
import FlagFinder from '@/components/home/FlagFinder'
import { createClient } from '@/lib/supabase-server'
import CategoryGrid from '@/components/CategoryGrid'
import GamesModule from '@/components/GamesModule'
import { PhotoIdBlock } from '@/components/photo/PhotoIdEntry'
import LatestArticles from '@/components/LatestArticles'
import Footer from '@/components/Footer'
import { getAllPosts } from '@/lib/contentful'
import { pageAlternates } from '@/lib/seo'

// Page prérendue : les données Contentful (articles) sont relues au plus toutes les 60 s.
export const revalidate = 60

const BASE_URL = 'https://knowflags.com'

export async function generateMetadata({ params }) {
  const { locale } = await params
  const isFr = locale === 'fr'

  const title = isFr
    ? 'Knowflags - Explorez le monde à travers les drapeaux'
    : 'Knowflags - Explore the World Through Flags'
  const description = isFr
    ? 'Quiz de drapeaux, cartes interactives, faits sur les pays - apprenez la géographie en jouant sur Knowflags.'
    : 'Flag quizzes, interactive maps, country facts - learn world geography while playing on Knowflags.'
  const url = `${BASE_URL}/${locale}`

  return {
    title,
    description,
    alternates: pageAlternates(locale, ''),
    openGraph: {
      title,
      description,
      url,
      siteName: 'Knowflags',
      images: [{ url: '/og-image.png', width: 1200, height: 630, alt: title }],
      locale: isFr ? 'fr_FR' : 'en_US',
      type: 'website',
    },
    twitter: { card: 'summary_large_image', title, description, images: ['/og-image.png'] },
  }
}

export default async function Home({ params }) {
  const { locale } = await params
  const isFr = locale === 'fr'

  let finderRows = []
  try {
    const supabase = await createClient()
    const { data } = await supabase.from('countries')
      .select('iso_code, name_en, name_fr, entity_type, colors, symbols, shape, flag_url')
    finderRows = data || []
  } catch { finderRows = [] }

  let latestPosts = []
  try { latestPosts = (await getAllPosts(locale)).slice(0, 5) } catch { latestPosts = [] }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Knowflags',
    url: BASE_URL,
    description: isFr
      ? 'Quiz de drapeaux et exploration géographique interactive.'
      : 'Flag quizzes and interactive geographical exploration.',
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${BASE_URL}/${locale}/countries?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <main>
        <HomeHero locale={locale} />
        <Hero />
        <CategoryGrid />
        <PhotoIdBlock locale={locale} />
        <FlagFinder rows={finderRows} locale={locale} />
        <GamesModule locale={locale} />
        <LatestArticles posts={latestPosts} locale={locale} />
        <Footer />
      </main>
    </>
  )
}