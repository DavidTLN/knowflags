// Duplicate URL of /leaderboard: permanent redirect so only one page is indexed.
import { permanentRedirect } from 'next/navigation'

export default async function Page({ params }) {
  const { locale } = await params
  permanentRedirect(`/${locale}/leaderboard`)
}
