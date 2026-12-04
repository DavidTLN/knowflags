import CamembertDaily from '@/components/games/CamembertDaily'
import { pageAlternates } from '@/lib/seo'

const BASE_URL = 'https://knowflags.com'

export async function generateMetadata({ params }) {
  const { locale } = await params
  const isFr = locale === 'fr'
  const title = isFr ? 'Camembert du jour, un drapeau à deviner d’après ses couleurs' : 'Camembert of the day, guess the flag from its colour chart'
  const description = isFr
    ? 'Un camembert de couleurs par jour, le même pour tout le monde. Trouve le drapeau en 5 essais.'
    : 'One colour chart a day, the same for everyone. Find the flag in 5 guesses.'
  return {
    title, description,
    alternates: pageAlternates(locale, '/games/camembert/daily'),
    openGraph: { title, description, url: `${BASE_URL}/${locale}/games/camembert/daily`, siteName: 'Knowflags', images: [{ url: '/og-image.png', width: 1200, height: 630 }], type: 'website' },
  }
}

export default async function Page({ params }) {
  const { locale } = await params
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Game',
    name: locale === 'fr' ? 'Camembert du jour' : 'Camembert of the day',
    url: `${BASE_URL}/${locale}/games/camembert/daily`, genre: 'Educational',
    publisher: { '@type': 'Organization', name: 'Knowflags', url: BASE_URL },
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <CamembertDaily />
    </>
  )
}
