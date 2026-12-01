// app/[locale]/games/flag-drawing/page.js
import FlagDrawing from '@/components/games/FlagDrawing'

const BASE_URL = 'https://knowflags.com'

export async function generateMetadata({ params }) {
  const { locale } = await params
  const isFr = locale === 'fr'
  const title = isFr
    ? 'Dessin de drapeaux - Redessine un drapeau de mémoire'
    : 'Flag Draw - Draw a Flag from Memory'
  const description = isFr
    ? 'Reproduis des drapeaux du monde à la main. Couleurs extraites automatiquement, score de similarité.'
    : 'Reproduce world flags by hand. Auto-extracted colors, similarity score.'
  return {
    title,
    description,
    alternates: {
      canonical: `${BASE_URL}/${locale}/games/flag-drawing`,
      languages: {
        en: `${BASE_URL}/en/games/flag-drawing`,
        fr: `${BASE_URL}/fr/games/flag-drawing`,
        'x-default': `${BASE_URL}/en/games/flag-drawing`,
      },
    },
    openGraph: {
      title,
      description,
      url: `${BASE_URL}/${locale}/games/flag-drawing`,
      siteName: 'Knowflags',
      images: [{ url: '/og-image.png', width: 1200, height: 630 }],
      type: 'website',
    },
  }
}

export default async function FlagDrawingPage({ params }) {
  const { locale } = await params
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Game',
    name: 'Flag Draw',
    description: locale === 'fr'
      ? 'Reproduis des drapeaux à la main.'
      : 'Reproduce flags by hand.',
    url: `${BASE_URL}/${locale}/games/flag-drawing`,
    genre: 'Educational',
    publisher: { '@type': 'Organization', name: 'Knowflags', url: BASE_URL },
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <FlagDrawing />
    </>
  )
}