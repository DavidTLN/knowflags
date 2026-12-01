import QuiEstCeGame from '@/components/games/QuiEstCeGame'
export default function Page() { return <QuiEstCeGame /> }

// Unfinished or hidden game: kept out of search results
export const metadata = { robots: { index: false, follow: true } }
