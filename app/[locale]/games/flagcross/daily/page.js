import FlagCrossDaily from '@/components/games/Flag CrossDaily'
import { pageAlternates } from '@/lib/seo'

const BASE_URL = 'https://knowflags.com'

export async function generateMetadata({ params }) {
  const { locale } = await params
  const isFr = locale === 'fr'
  const title = isFr ? 'Drapeaux croisés du jour, une grille de drapeaux par jour' : 'Daily Flag Crossword, a new flag crossword every day'
  const description = isFr
    ? 'La même grille de drapeaux pour tout le monde, chaque jour. Essais illimités : vert du premier coup, orange au 2e, rouge au-delà.'
    : 'The same flag crossword for everyone, every day. Unlimited tries: green first time, orange on the 2nd try, red beyond.'
  return {
    title, description,
    alternates: pageAlternates(locale, '/games/flagcross/daily'),
    openGraph: { title, description, url: `${BASE_URL}/${locale}/games/flagcross/daily`, siteName: 'Knowflags', images: [{ url: '/og-image.png', width: 1200, height: 630 }], type: 'website' },
  }
}

export default async function Page({ params }) {
  const { locale } = await params
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Game',
    name: locale === 'fr' ? 'Drapeaux croisés du jour' : 'Daily Flag Crossword',
    url: `${BASE_URL}/${locale}/games/flagcross/daily`, genre: 'Educational',
    publisher: { '@type': 'Organization', name: 'Knowflags', url: BASE_URL },
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <FlagCrossDaily />
    </>
  )
}
