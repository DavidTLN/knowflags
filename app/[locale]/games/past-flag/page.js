import PastFlagGame from '@/components/games/PastFlagGame'
import { pageAlternates } from '@/lib/seo'

export async function generateMetadata({ params }) {
  const { locale } = await params
  const isFr = locale === 'fr'
  const title = isFr ? 'PastFlag - Devine le pays d’après un drapeau historique' : 'PastFlag - Guess the Country from a Historical Flag'
  const description = isFr
    ? 'Un drapeau d’autrefois apparaît : retrouve le pays auquel il appartenait et devine son époque pour un bonus. 10 manches de 20 secondes.'
    : 'A flag from the past appears: find the country it belonged to, and guess when it was adopted for a bonus. 10 rounds, 20 seconds each.'
  return {
    title,
    description,
    alternates: pageAlternates(locale, '/games/past-flag'),
    openGraph: { title, description, url: `https://knowflags.com/${locale}/games/past-flag`, type: 'website' },
  }
}

export default function Page() { return <PastFlagGame /> }
