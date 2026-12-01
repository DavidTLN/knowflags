import GarticPhoneGame from '@/components/games/GarticPhoneGame'
export default function Page() { return <GarticPhoneGame /> }

// Unfinished or hidden game: kept out of search results
export const metadata = { robots: { index: false, follow: true } }
