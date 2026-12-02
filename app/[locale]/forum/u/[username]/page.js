// app/[locale]/forum/u/[username]/page.js
//
// Public forum member profile: stats, forum badges, latest approved topics.
// (This route previously held a stale copy of the admin forum page, so every
// author link in the forum redirected visitors to the home page.)

import { cache } from 'react'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase-server'
import { pageAlternates } from '@/lib/seo'
import ForumMemberProfile from '@/components/forum/ForumMemberProfile'

const getMember = cache(async (username) => {
  const supabase = await createClient()
  const { data: stats } = await supabase
    .from('forum_user_stats')
    .select('user_id, username, avatar_url, joined_at, topic_count, reply_count, forum_role, country')
    .eq('username', username)
    .maybeSingle()
  if (!stats) return null
  const [badgesRes, topicsRes] = await Promise.all([
    supabase.from('forum_user_badges')
      .select('badge_id, awarded_at, forum_badges(slug, name_fr, name_en, icon, color)')
      .eq('user_id', stats.user_id),
    supabase.from('forum_topics')
      .select('id, title, slug, reply_count, created_at, forum_categories(slug, name_fr, name_en)')
      .eq('author_id', stats.user_id).eq('moderation', 'approved')
      .order('created_at', { ascending: false }).limit(10),
  ])
  return { stats, badges: badgesRes.data || [], topics: topicsRes.data || [] }
})

export async function generateMetadata({ params }) {
  const { locale, username } = await params
  const name = decodeURIComponent(username)
  const member = await getMember(name)
  if (!member) return { title: locale === 'fr' ? 'Membre introuvable' : 'Member not found', robots: { index: false } }
  const isFr = locale === 'fr'
  return {
    title: isFr ? `${member.stats.username} - Membre du forum` : `${member.stats.username} - Forum member`,
    description: isFr
      ? `Profil de ${member.stats.username} sur le forum Knowflags : sujets, réponses et badges.`
      : `${member.stats.username} on the Knowflags forum: topics, replies and badges.`,
    alternates: pageAlternates(locale, `/forum/u/${encodeURIComponent(member.stats.username)}`),
    // Thin pages: reachable through forum links, kept out of the index
    robots: { index: false, follow: true },
  }
}

export default async function ForumMemberPage({ params }) {
  const { locale, username } = await params
  const member = await getMember(decodeURIComponent(username))
  if (!member) notFound()
  return <ForumMemberProfile stats={member.stats} badges={member.badges} topics={member.topics} locale={locale} />
}
