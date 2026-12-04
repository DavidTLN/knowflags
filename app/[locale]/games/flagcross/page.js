import FlagCrossGame from '@/components/games/Flag CrossGame'
import { pageAlternates } from '@/lib/seo'

const BASE_URL = 'https://knowflags.com'

export async function generateMetadata({ params }) {
  const { locale } = await params
  const isFr = locale === 'fr'
  const title = isFr ? 'Flag Cross, les mots croisés de drapeaux' : 'Flag Cross, the flag crossword'
  const description = isFr
    ? 'Des mots croisés où chaque case est un drapeau : chacun respecte sa définition, les cases croisées en respectent deux. Grilles sans fin, 3 cœurs.'
    : 'A crossword where every box is a flag that matches its clue, crossings match two. Endless grids, 3 hearts.'
  return {
    title, description,
    alternates: pageAlternates(locale, '/games/flagcross'),
    openGraph: { title, description, url: `${BASE_URL}/${locale}/games/flagcross`, siteName: 'Knowflags', images: [{ url: '/og-image.png', width: 1200, height: 630 }], type: 'website' },
  }
}

export default async function Page({ params }) {
  const { locale } = await params
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Game',
    name: locale === 'fr' ? 'Flag Cross' : 'Flag Cross',
    url: `${BASE_URL}/${locale}/games/flagcross`, genre: 'Educational',
    publisher: { '@type': 'Organization', name: 'Knowflags', url: BASE_URL },
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <FlagCrossGame />
    </>
  )
}
