import LeaderboardPage from '@/components/LeaderboardPage'
import { pageAlternates } from '@/lib/seo'

export async function generateMetadata({ params }) {
  const { locale } = await params
  const isFr = locale === 'fr'
  const title = isFr ? 'Classement - Meilleurs scores des jeux de drapeaux' : 'Leaderboard - Best Flag Game Scores'
  const description = isFr
    ? 'Classements de la semaine, du mois et de tous les temps pour chaque jeu Knowflags. Connecte-toi pour y ajouter tes scores.'
    : 'Weekly, monthly and all-time rankings for every Knowflags game. Sign in to add your scores.'
  return {
    title,
    description,
    alternates: pageAlternates(locale, '/leaderboard'),
    openGraph: { title, description, url: `https://knowflags.com/${locale}/leaderboard`, type: 'website' },
  }
}

export default function Page() { return <LeaderboardPage /> }
