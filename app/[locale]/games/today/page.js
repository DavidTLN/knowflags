import DailyChallenges from '@/components/games/DailyChallenges'
import { pageAlternates } from '@/lib/seo'

const BASE_URL = 'https://knowflags.com'

export async function generateMetadata({ params }) {
  const { locale } = await params
  const isFr = locale === 'fr'
  const title = isFr ? 'Défis du jour : drapeaux croisés, drapeau et camembert du jour' : 'Daily challenges: flag crossword, flag and camembert of the day'
  const description = isFr
    ? 'Trois défis de drapeaux chaque jour, les mêmes pour tout le monde : Drapeaux croisés du jour, Drapeau du jour et Camembert du jour.'
    : 'Three flag challenges every day, the same for everyone: Daily Flag Crossword, Flag of the day and Camembert of the day.'
  return {
    title, description,
    alternates: pageAlternates(locale, '/games/today'),
    openGraph: { title, description, url: `${BASE_URL}/${locale}/games/today`, siteName: 'Knowflags', images: [{ url: '/og-image.png', width: 1200, height: 630 }], type: 'website' },
  }
}

export default async function Page({ params }) {
  const { locale } = await params
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Game',
    name: locale === 'fr' ? 'Défis du jour' : 'Daily challenges',
    url: `${BASE_URL}/${locale}/games/today`, genre: 'Educational',
    publisher: { '@type': 'Organization', name: 'Knowflags', url: BASE_URL },
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <DailyChallenges />
    </>
  )
}
