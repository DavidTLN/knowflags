// app/[locale]/members/[username]/page.js
//
// Profil public d'un membre : drapeaux ajoutés, scores, badges, forum.
// (Avant : /forum/u/[username], qui redirige désormais ici.)

import { cache } from 'react'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase-server'
import { pageAlternates } from '@/lib/seo'
import MemberProfile from '@/components/members/MemberProfile'
import Footer from '@/components/Footer'

const getMember = cache(async (username) => {
  const supabase = await createClient()
  const { data } = await supabase.rpc('public_member_profile', { p_username: username })
  return data || null
})

export async function generateMetadata({ params }) {
  const { locale, username } = await params
  const member = await getMember(decodeURIComponent(username))
  const isFr = locale === 'fr'
  if (!member) return { title: isFr ? 'Membre introuvable' : 'Member not found', robots: { index: false } }
  const accepted = member.counts?.accepted || 0
  return {
    title: isFr ? `${member.username}, membre de Knowflags` : `${member.username}, Knowflags member`,
    description: isFr
      ? `${member.username} sur Knowflags : ${accepted} drapeau${accepted > 1 ? 'x' : ''} ajouté${accepted > 1 ? 's' : ''}, meilleurs scores, badges et messages du forum.`
      : `${member.username} on Knowflags: ${accepted} flag${accepted === 1 ? '' : 's'} added, best scores, badges and forum posts.`,
    alternates: pageAlternates(locale, `/members/${encodeURIComponent(member.username)}`),
    // Pages fines : accessibles par les liens, hors de l'index
    robots: { index: false, follow: true },
  }
}

export default async function MemberPage({ params }) {
  const { locale, username } = await params
  const member = await getMember(decodeURIComponent(username))
  if (!member) notFound()
  return (
    <>
      <MemberProfile member={member} locale={locale} />
      <Footer />
    </>
  )
}
