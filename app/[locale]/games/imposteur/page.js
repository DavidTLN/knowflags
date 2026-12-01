import ImposteurGame from '@/components/games/ImposteurGame'
export default function Page() { return <ImposteurGame /> }

// Unfinished or hidden game: kept out of search results
export const metadata = { robots: { index: false, follow: true } }
