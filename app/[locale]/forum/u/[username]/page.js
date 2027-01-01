// app/[locale]/forum/u/[username]/page.js
// Ancienne adresse du profil public : redirige vers /members/[username].
import { permanentRedirect } from 'next/navigation'

export default async function OldMemberPage({ params }) {
  const { locale, username } = await params
  permanentRedirect(`/${locale}/members/${username}`)
}
