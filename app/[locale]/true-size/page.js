import { pageAlternates } from '@/lib/seo'
import TrueSizeMap from '@/components/TrueSizeMap'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }) {
  const { locale } = await params
  const isFr = locale === 'fr'
  const title = isFr ? 'Carte taille réelle - Compare la vraie taille des pays' : 'True Size Map - Compare the Real Size of Countries'
  const description = isFr
    ? 'Fais glisser un pays sur la carte pour voir sa vraie taille, sans la déformation de Mercator.'
    : 'Drag any country across the map to see its true size without the Mercator distortion.'
  return {
    title,
    description,
    alternates: pageAlternates(locale, '/true-size'),
    openGraph: { title, description, url: `https://knowflags.com/${locale}/true-size`, type: 'website' },
  }
}

export default function TrueSizePage() {
  return <TrueSizeMap />
}