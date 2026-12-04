'use client'

// Member profile, on the 2026 design system: ink hero band (avatar, name, key
// numbers), section tabs, white cards on the canvas. SVG line icons from
// GameIcon only, never emoji.

import { usePathname, useRouter } from 'next/navigation'
import { switchLocale } from '@/lib/locale'
import { useState, useEffect, useRef } from 'react'
import { useLocale } from 'next-intl'
import Link from 'next/link'
import { createClient } from '@/lib/supabase-client'
import Footer from '@/components/Footer'
import PageLoader from '@/components/PageLoader'
import GameIcon from '@/components/games/GameIcon'
import AvatarFlagPicker from '@/components/AvatarFlagPicker'
import { flagSrc } from '@/components/UserAvatar'

const C = {
  ink: '#0E1726', muted: '#566173', light: '#8A94A6', steel: '#A9B4C6',
  canvas: '#F6F7F9', surface: '#FFFFFF', sunken: '#EEF1F5', line: '#E3E7ED', strong: '#C9D0DA',
  brand: '#2448D8', brandLight: '#E8EDFC', gold: '#F4B400', goldLight: '#FEF3C7', goldDark: '#7A4B00',
  green: '#12804A', greenLight: '#DCF3E6', red: '#D62828', redLight: '#FEE2E2',
}
const DISPLAY = 'var(--font-display), system-ui, sans-serif'

const CSS = `
.kf-pf-stats { display: grid; gap: 8px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.kf-pf-grid2 { display: grid; gap: 10px; grid-template-columns: 1fr; }
.kf-pf-tabs { display: flex; gap: 2px; overflow-x: auto; scrollbar-width: none; }
.kf-pf-tabs::-webkit-scrollbar { display: none; }
.kf-pf-tab { transition: color 0.12s ease, border-color 0.12s ease; }
.kf-pf-tab:hover { color: #FFFFFF !important; }
.kf-pf-row { transition: border-color 0.12s ease; }
a.kf-pf-row:hover { border-color: ${C.strong} !important; }
.kf-pf-btn:focus-visible, .kf-pf-tab:focus-visible { outline: 2px solid ${C.brand}; outline-offset: 2px; }
@media (min-width: 640px) { .kf-pf-stats { grid-template-columns: repeat(4, minmax(0, 1fr)); } .kf-pf-grid2 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
`

const BADGES = [
  { id: 'first_game',    icon: 'flag',     en: 'First Game',         fr: 'Première partie',      en_d: 'Played your first game',         fr_d: 'Première partie jouée',          condition: s => s.total_games >= 1 },
  { id: 'streak_5',      icon: 'flame',    en: 'On Fire',            fr: 'En feu',               en_d: '5-game win streak',              fr_d: 'Série de 5 victoires',           condition: s => s.best_streak >= 5 },
  { id: 'streak_10',     icon: 'bolt',     en: 'Unstoppable',        fr: 'Inarrêtable',          en_d: '10-game win streak',             fr_d: 'Série de 10 victoires',          condition: s => s.best_streak >= 10 },
  { id: 'flags_10',      icon: 'flag',     en: 'Flag Collector',     fr: 'Collectionneur',       en_d: '10 flags found',                 fr_d: '10 drapeaux trouvés',            condition: s => s.mastered >= 10 },
  { id: 'flags_50',      icon: 'globe',    en: 'World Explorer',     fr: 'Explorateur',          en_d: '50 flags found',                 fr_d: '50 drapeaux trouvés',            condition: s => s.mastered >= 50 },
  { id: 'flags_100',     icon: 'medal',    en: 'Vexillologist',      fr: 'Vexillologue',         en_d: '100 flags found',                fr_d: '100 drapeaux trouvés',           condition: s => s.mastered >= 100 },
  { id: 'games_50',      icon: 'target',   en: 'Dedicated',          fr: 'Assidu',               en_d: '50 games played',                fr_d: '50 parties jouées',              condition: s => s.total_games >= 50 },
  { id: 'games_100',     icon: 'trophy',   en: 'Champion',           fr: 'Champion',             en_d: '100 games played',               fr_d: '100 parties jouées',             condition: s => s.total_games >= 100 },
  { id: 'artist',        icon: 'brush',    en: 'Artist',             fr: 'Artiste',              en_d: 'Drew a flag with 90%+ accuracy', fr_d: 'Dessiné un drapeau à 90 %+',     condition: s => s.best_drawing >= 90 },
  { id: 'perfectionist', icon: 'sparkle',  en: 'Perfectionist',      fr: 'Perfectionniste',      en_d: 'Drew a flag with 100% accuracy', fr_d: 'Dessiné un drapeau à 100 %',     condition: s => s.best_drawing >= 100 },
  { id: 'scholar',       icon: 'layers',   en: 'Scholar',            fr: 'Érudit',               en_d: 'Played 3 different games',       fr_d: 'Joué à 3 jeux différents',       condition: s => s.games_per_type >= 3 },
  { id: 'polyglot',      icon: 'message',  en: 'Polyglot',           fr: 'Polyglotte',           en_d: 'Used the site in both languages', fr_d: 'Utilisé le site dans les deux langues', condition: s => s.used_both_locales },
  { id: 'submitted_1',   icon: 'upload',   en: 'First Submission',   fr: 'Première soumission',  en_d: 'Submitted your first flag',      fr_d: 'Premier drapeau soumis',         condition: s => s.submitted >= 1 },
  { id: 'submitted_5',   icon: 'upload',   en: 'Contributor',        fr: 'Contributeur',         en_d: '5 flags submitted',              fr_d: '5 drapeaux soumis',              condition: s => s.submitted >= 5 },
  { id: 'submitted_10',  icon: 'layers',   en: 'Active Contributor', fr: 'Contributeur actif',   en_d: '10 flags submitted',             fr_d: '10 drapeaux soumis',             condition: s => s.submitted >= 10 },
  { id: 'submitted_25',  icon: 'history',  en: 'Archivist',          fr: 'Archiviste',           en_d: '25 flags submitted',             fr_d: '25 drapeaux soumis',             condition: s => s.submitted >= 25 },
  { id: 'submitted_50',  icon: 'building', en: 'Vexillographer',     fr: 'Vexillographe',        en_d: '50 flags submitted',             fr_d: '50 drapeaux soumis',             condition: s => s.submitted >= 50 },
  { id: 'accepted_1',    icon: 'check',    en: 'Verified',           fr: 'Vérifié',              en_d: 'First flag accepted',            fr_d: 'Premier drapeau accepté',        condition: s => s.accepted >= 1 },
  { id: 'accepted_5',    icon: 'star',     en: 'Trusted Source',     fr: 'Source fiable',        en_d: '5 flags accepted',               fr_d: '5 drapeaux acceptés',            condition: s => s.accepted >= 5 },
  { id: 'accepted_10',   icon: 'shield',   en: 'Expert',             fr: 'Expert',               en_d: '10 flags accepted',              fr_d: '10 drapeaux acceptés',           condition: s => s.accepted >= 10 },
  { id: 'accepted_25',   icon: 'medal',    en: 'Master Contributor', fr: 'Maître contributeur',  en_d: '25 flags accepted',              fr_d: '25 drapeaux acceptés',           condition: s => s.accepted >= 25 },
  { id: 'accepted_50',   icon: 'crown',    en: 'Flag Legend',        fr: 'Légende des drapeaux', en_d: '50 flags accepted',              fr_d: '50 drapeaux acceptés',           condition: s => s.accepted >= 50 },
]

// Hidden games keep their stats card (player archive) but lose the Play link.
const HIDDEN_GAMES = ['subflag-quiz', 'capital-city', 'flag-clue']

// Same order as the game lists in Header.js / GamesPage.js
const GAMES_META = {
  'flag-reveal':  { icon: 'grid',    en: 'Reveal the flag',    fr: 'Révèle le drapeau' },
  'flag-quiz':    { icon: 'list',    en: 'Flag Quiz',          fr: 'Quiz Drapeaux' },
  'capital-city': { icon: 'building', en: 'Capital City',      fr: 'Capitale' },
  'flag-drawing': { icon: 'brush',   en: 'Flag Draw',          fr: 'Dessin de drapeaux' },
  'camembert':    { icon: 'pie',     en: 'The Camembert Game', fr: 'Le jeu du camembert' },
  'flagcross':    { icon: 'grid',    en: 'Flag Cross',          fr: 'Flag Cross' },
  'flag-ranker':  { icon: 'sort',    en: 'FlagRanker',         fr: 'FlagRanker' },
  'flag-clue':    { icon: 'bulb',    en: 'FlagClue',           fr: 'FlagClue' },
  'flag-locator': { icon: 'pin',     en: 'FlagLocator',        fr: 'FlagLocator' },
  'past-flag':    { icon: 'history', en: 'PastFlag',           fr: 'PastFlag' },
  'subflag-quiz': { icon: 'map',     en: 'SubFlag Quiz',       fr: 'SubFlag Quiz' },
}

const CAPITAL_MODES = {
  capital_city_flag_mcq:  { en: 'Flag to capital | multiple choice',    fr: 'Drapeau vers capitale | QCM' },
  capital_city_flag_type: { en: 'Flag to capital | typed',              fr: 'Drapeau vers capitale | saisie' },
  capital_city_flag_both: { en: 'Flag to capital | mixed',              fr: 'Drapeau vers capitale | mixte' },
  capital_city_name_mcq:  { en: 'Country to capital | multiple choice', fr: 'Pays vers capitale | QCM' },
  capital_city_name_type: { en: 'Country to capital | typed',           fr: 'Pays vers capitale | saisie' },
  capital_city_name_both: { en: 'Country to capital | mixed',           fr: 'Pays vers capitale | mixte' },
  capital_city_both_mcq:  { en: 'Mixed | multiple choice',              fr: 'Mixte | QCM' },
  capital_city_both_type: { en: 'Mixed | typed',                        fr: 'Mixte | saisie' },
  capital_city_both_both: { en: 'Mixed | mixed',                        fr: 'Mixte | mixte' },
}

const SUBMISSION_ICON = { country: 'globe', region: 'map', city: 'building', organisation: 'users', thematic: 'flag' }

function formatDuration(secs) {
  if (!secs) return '-'
  const m = Math.floor(secs / 60), s = secs % 60
  return m > 0 ? `${m} min ${s} s` : `${s} s`
}

// Same flag drawings as Header.js and Footer.js for the language picker
function FlagFR() { return (<svg width="20" height="14" viewBox="0 0 3 2" style={{ borderRadius: '2px', flexShrink: 0 }}><rect width="1" height="2" fill="#002395"/><rect x="1" width="1" height="2" fill="#fff"/><rect x="2" width="1" height="2" fill="#ED2939"/></svg>) }
function FlagGB() { return (<svg width="20" height="14" viewBox="0 0 60 40" style={{ borderRadius: '2px', flexShrink: 0 }}><rect width="60" height="40" fill="#012169"/><line x1="0" y1="0" x2="60" y2="40" stroke="#fff" strokeWidth="8"/><line x1="60" y1="0" x2="0" y2="40" stroke="#fff" strokeWidth="8"/><line x1="0" y1="0" x2="60" y2="40" stroke="#C8102E" strokeWidth="4"/><line x1="60" y1="0" x2="0" y2="40" stroke="#C8102E" strokeWidth="4"/><rect x="0" y="15" width="60" height="10" fill="#fff"/><rect x="25" y="0" width="10" height="40" fill="#fff"/><rect x="0" y="17" width="60" height="6" fill="#C8102E"/><rect x="27" y="0" width="6" height="40" fill="#C8102E"/></svg>) }

// Avatar with the member's flag (profiles.country) in the bottom-right corner,
// or the Knowflags logo when none is chosen. Same badge as components/UserAvatar.js.
function Avatar({ username, avatarUrl, country, size = 80 }) {
  const initials = (username || '?').slice(0, 2).toUpperCase()
  const b = Math.round(size * 0.4)
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <div style={{ width: size, height: size, borderRadius: '9999px', backgroundColor: '#1F2B40', border: '3px solid rgba(255,255,255,0.14)', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        {avatarUrl
          ? <img src={avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <span style={{ fontSize: size * 0.34, fontWeight: 800, color: 'white', fontFamily: DISPLAY }}>{initials}</span>}
      </div>
      <span aria-hidden="true" style={{ position: 'absolute', right: -Math.round(b * 0.15), bottom: -Math.round(b * 0.1), width: b, height: b, borderRadius: '9999px', overflow: 'hidden', backgroundColor: 'white', border: '2px solid white', boxShadow: '0 1px 3px rgba(14,23,38,0.3)' }}>
        <img src={country ? flagSrc(country, 80) : '/logo-square.svg'} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </span>
    </div>
  )
}

function IconSquare({ name, size = 36, tone = 'neutral' }) {
  const tones = { neutral: [C.sunken, C.ink], gold: [C.goldLight, C.goldDark], green: [C.greenLight, C.green], brand: [C.brandLight, C.brand], locked: [C.sunken, C.light] }
  const [bg, fg] = tones[tone] || tones.neutral
  return (
    <span style={{ width: size, height: size, borderRadius: Math.round(size * 0.28), backgroundColor: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <GameIcon name={name} size={Math.round(size * 0.5)} color={fg} />
    </span>
  )
}

function StatTile({ icon, value, label }) {
  return (
    <div style={{ backgroundColor: C.surface, borderRadius: '12px', border: `1px solid ${C.line}`, padding: '14px', display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
      <IconSquare name={icon} />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: '22px', fontWeight: 800, color: C.ink, fontFamily: DISPLAY, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value ?? '-'}</div>
        <div style={{ fontSize: '12px', color: C.muted }}>{label}</div>
      </div>
    </div>
  )
}

function SectionTitle({ children, right }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px', margin: '0 0 12px' }}>
      <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: C.ink, fontFamily: DISPLAY, letterSpacing: '-0.01em' }}>{children}</h2>
      {right}
    </div>
  )
}

function EmptyState({ icon, text, cta }) {
  return (
    <div style={{ backgroundColor: C.surface, border: `1px dashed ${C.strong}`, borderRadius: '12px', padding: '32px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
      <IconSquare name={icon} size={44} />
      <p style={{ margin: 0, fontSize: '14px', color: C.muted, maxWidth: '360px', lineHeight: 1.5 }}>{text}</p>
      {cta}
    </div>
  )
}

const card = { backgroundColor: C.surface, borderRadius: '12px', border: `1px solid ${C.line}` }
const btnPrimary = { minHeight: '44px', padding: '0 20px', borderRadius: '10px', backgroundColor: C.ink, color: 'white', border: 'none', fontSize: '14px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', textDecoration: 'none' }
const btnSecondary = { ...btnPrimary, backgroundColor: 'transparent', color: C.ink, border: `1.5px solid ${C.strong}` }
const inputStyle = { width: '100%', boxSizing: 'border-box', padding: '11px 14px', borderRadius: '10px', border: `1.5px solid ${C.line}`, fontSize: '14px', color: C.ink, backgroundColor: C.surface, outline: 'none', fontFamily: 'inherit' }

export default function ProfilePage() {
  const locale = useLocale()
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const pathname = usePathname()
  const router = useRouter()

  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [stats, setStats] = useState([])
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('overview')
  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({ username: '', bio: '' })
  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState('')
  const [avatarBusy, setAvatarBusy] = useState(false)
  const [flagPickerOpen, setFlagPickerOpen] = useState(false)
  const [gameScores, setGameScores] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [forumStats, setForumStats] = useState(null)
  const [forumBadges, setForumBadges] = useState([])
  const [forumTopics, setForumTopics] = useState([])
  const [showAllHistory, setShowAllHistory] = useState(false)
  const fileRef = useRef(null)

  useEffect(() => {
    const supabase = createClient()
    async function load(uid) {
      const [pR, sR, hR, gR, subR] = await Promise.all([
        supabase.from('profiles').select('*').eq('user_id', uid).single(),
        supabase.from('player_stats').select('*').eq('user_id', uid),
        supabase.from('game_scores_log').select('*').eq('user_id', uid).order('played_at', { ascending: false }).limit(200),
        supabase.from('game_scores').select('*').eq('user_id', uid),
        supabase.from('submissions').select('id, status, created_at, label_en, label_fr, flag_type, entity_code').eq('user_id', uid).order('created_at', { ascending: false }),
      ])
      if (pR.data) setProfile(pR.data)
      if (sR.data) setStats(sR.data)
      if (hR.data) setHistory(hR.data)
      if (gR.data) setGameScores(gR.data)
      if (subR.data) setSubmissions(subR.data)

      const [fsR, fbR, ftR] = await Promise.all([
        supabase.from('forum_user_stats').select('*').eq('user_id', uid).maybeSingle(),
        supabase.from('forum_user_badges').select('badge_id, awarded_at, forum_badges(slug, name_fr, name_en, icon, color)').eq('user_id', uid),
        supabase.from('forum_topics').select('id, title, slug, category_id, reply_count, created_at, forum_categories(slug)')
          .eq('author_id', uid).eq('moderation', 'approved').order('created_at', { ascending: false }).limit(5),
      ])
      if (fsR.data) setForumStats(fsR.data)
      if (fbR.data) setForumBadges(fbR.data)
      if (ftR.data) setForumTopics(ftR.data)
      setLoading(false)
    }
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) { setUser(session.user); load(session.user.id) }
      else setLoading(false)
    })
  }, [])

  // ── Aggregates ──────────────────────────────────────────────────────────
  const loggedGames = new Set(history.map(h => h.game))
  const statGames = new Set(stats.filter(s => s.games_played > 0).map(s => s.game))
  const totalGames = Math.max(stats.reduce((a, s) => a + (s.games_played || 0), 0), history.length)
  const totalScore = history.reduce((a, h) => a + (h.score || 0), 0)
  const bestStreak = Math.max(0, ...stats.map(s => s.streak_best || 0))
  const curStreak = Math.max(0, ...stats.map(s => s.streak_current || 0))
  const bestDrawing = Math.max(0, ...stats.filter(s => s.game === 'flag-drawing').map(s => s.drawing_best_score || 0))
  const gamesPerType = new Set([...loggedGames, ...statGames]).size
  const masteredCount = stats.reduce((a, s) => a + (s.flags_found || 0), 0)

  const submittedCount = submissions.length
  const acceptedCount = submissions.filter(s => s.status === 'accepted').length
  const pendingCount = submissions.filter(s => s.status === 'pending' || s.status === 'manual_review').length
  const rejectedCount = submissions.filter(s => s.status === 'rejected').length

  const agg = { total_games: totalGames, best_streak: bestStreak, mastered: masteredCount, used_both_locales: false, best_drawing: bestDrawing, games_per_type: gamesPerType, submitted: submittedCount, accepted: acceptedCount }
  const unlocked = BADGES.filter(b => b.condition(agg))
  const locked = BADGES.filter(b => !b.condition(agg))

  // Per game: stats row + best logged score + games count from the log
  const perGame = Object.entries(GAMES_META).map(([key, meta]) => {
    const s = stats.find(x => x.game === key)
    const logs = history.filter(h => h.game === key)
    const best = logs.reduce((m, h) => Math.max(m, h.score || 0), 0)
    return { key, meta, s, played: Math.max(s?.games_played || 0, logs.length), best, last: logs[0]?.played_at }
  })
  const playedGames = perGame.filter(g => g.played > 0)

  function startEdit() {
    setEditForm({ username: profile?.username || '', bio: profile?.bio || '' })
    setEditing(true)
    setActiveTab('settings')
  }

  async function saveProfile() {
    if (!user) return
    setSaving(true); setSaveMsg('')
    const supabase = createClient()
    const updates = { username: editForm.username.trim(), bio: editForm.bio.trim(), updated_at: new Date().toISOString() }
    const { error } = await supabase.from('profiles').update(updates).eq('user_id', user.id)
    if (!error) {
      setProfile(p => ({ ...p, ...updates }))
      setSaveMsg(t('Saved', 'Enregistré'))
      setTimeout(() => { setSaveMsg(''); setEditing(false) }, 1500)
    } else {
      console.error('saveProfile error:', error)
      setSaveMsg(t('Could not save. Try again in a moment.', 'Enregistrement impossible. Réessaie dans un instant.'))
    }
    setSaving(false)
  }

  async function uploadAvatar(e) {
    const file = e.target.files?.[0]
    if (!file || !user) return
    setAvatarBusy(true)
    const supabase = createClient()
    const ext = file.name.split('.').pop()
    const path = `avatars/${user.id}.${ext}`
    const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true })
    if (!error) {
      const { data } = supabase.storage.from('avatars').getPublicUrl(path)
      await supabase.from('profiles').update({ avatar_url: data.publicUrl }).eq('user_id', user.id)
      setProfile(p => ({ ...p, avatar_url: data.publicUrl }))
    }
    setAvatarBusy(false)
  }

  const TABS = [
    { id: 'overview', en: 'Overview', fr: 'Résumé' },
    { id: 'games', en: 'Games', fr: 'Jeux' },
    { id: 'badges', en: 'Badges', fr: 'Badges', count: unlocked.length },
    { id: 'submissions', en: 'Submissions', fr: 'Soumissions', count: submittedCount || null },
    { id: 'forum', en: 'Forum', fr: 'Forum' },
    { id: 'settings', en: 'Settings', fr: 'Paramètres' },
  ]

  const fmtDate = (d, withYear) => new Date(d).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) })

  if (loading) return <PageLoader label={t('Loading your profile…', 'Chargement de ton profil…')} />

  if (!user) return (
    <>
      <div style={{ minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: C.canvas, padding: '24px', fontFamily: 'var(--font-body), system-ui, sans-serif' }}>
        <div style={{ textAlign: 'center', maxWidth: '360px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          <IconSquare name="user" size={56} />
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700, color: C.ink, fontFamily: DISPLAY }}>{t('Sign in to see your profile', 'Connecte-toi pour voir ton profil')}</h1>
          <p style={{ margin: 0, color: C.muted, fontSize: '14px', lineHeight: 1.6 }}>{t('Track your streaks, scores and badges across every game.', 'Suis tes séries, tes scores et tes badges dans tous les jeux.')}</p>
          <Link prefetch={false} href={`/${locale}/login`} style={btnPrimary}>{t('Sign in', 'Se connecter')}</Link>
        </div>
      </div>
      <Footer />
    </>
  )

  const displayName = profile?.username || user.email?.split('@')[0]
  const recent = showAllHistory ? history.slice(0, 50) : history.slice(0, 8)

  const historyList = (
    history.length === 0
      ? <EmptyState icon="flag" text={t('No games played yet. Your scores will show up here.', 'Aucune partie jouée. Tes scores apparaîtront ici.')}
          cta={<Link prefetch={false} href={`/${locale}/games`} style={btnPrimary}>{t('Browse games', 'Voir les jeux')}</Link>} />
      : (
        <div style={{ ...card, overflow: 'hidden' }}>
          {recent.map((h, i) => {
            const meta = GAMES_META[h.game]
            return (
              <div key={h.id || i} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 14px', borderTop: i ? `1px solid ${C.line}` : 'none' }}>
                <IconSquare name={meta?.icon || 'flag'} size={32} />
                <span style={{ flex: 1, minWidth: 0, fontSize: '14px', fontWeight: 600, color: C.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{meta ? t(meta.en, meta.fr) : h.game}</span>
                {h.score > 0 && <span style={{ fontSize: '13px', fontWeight: 700, color: C.ink, fontVariantNumeric: 'tabular-nums' }}>{h.score.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')} pts</span>}
                <span style={{ fontSize: '12px', color: C.muted, flexShrink: 0, minWidth: '56px', textAlign: 'right' }}>{fmtDate(h.played_at)}</span>
              </div>
            )
          })}
          {history.length > 8 && (
            <button type="button" className="kf-pf-btn" onClick={() => setShowAllHistory(v => !v)}
              style={{ width: '100%', minHeight: '44px', border: 'none', borderTop: `1px solid ${C.line}`, backgroundColor: C.surface, color: C.brand, fontSize: '13px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>
              {showAllHistory ? t('Show less', 'Afficher moins') : t(`Show more (${Math.min(history.length, 50)})`, `Afficher plus (${Math.min(history.length, 50)})`)}
            </button>
          )}
        </div>
      )
  )

  return (
    <>
      <style>{CSS}</style>
      <div style={{ backgroundColor: C.canvas, minHeight: '100vh', fontFamily: 'var(--font-body), system-ui, sans-serif', color: C.ink }}>

        {/* Hero band */}
        <div style={{ backgroundColor: C.ink, color: 'white', padding: '28px 16px 0' }}>
          <div style={{ maxWidth: '960px', margin: '0 auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '20px', flexWrap: 'wrap' }}>
              <input type="file" ref={fileRef} accept="image/*" style={{ display: 'none' }} onChange={uploadAvatar} />
              <button type="button" className="kf-pf-btn" onClick={() => fileRef.current?.click()} aria-label={t('Change profile picture', 'Changer la photo de profil')}
                style={{ position: 'relative', padding: 0, border: 'none', background: 'none', cursor: 'pointer', borderRadius: '9999px' }}>
                <Avatar username={displayName} avatarUrl={profile?.avatar_url} country={profile?.country} size={76} />
                <span style={{ position: 'absolute', top: 0, right: -4, width: '26px', height: '26px', borderRadius: '9999px', backgroundColor: 'white', border: `2px solid ${C.ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <GameIcon name={avatarBusy ? 'refresh' : 'pencil'} size={13} color={C.ink} />
                </span>
              </button>
              <div style={{ flex: 1, minWidth: '180px' }}>
                <h1 style={{ margin: 0, fontSize: 'clamp(24px, 4vw, 32px)', fontWeight: 800, fontFamily: DISPLAY, letterSpacing: '-0.02em', lineHeight: 1.1, color: 'white' }}>{displayName}</h1>
                {profile?.bio && <p style={{ margin: '4px 0 0', fontSize: '14px', color: 'rgba(255,255,255,0.7)', lineHeight: 1.5 }}>{profile.bio}</p>}
                <div style={{ display: 'flex', gap: '6px', marginTop: '10px', flexWrap: 'wrap' }}>
                  {[
                    ['flame', `${curStreak}`, t('streak', 'série'), curStreak > 0 ? C.gold : C.steel],
                    ['check', `${masteredCount}`, t('flags found', 'drapeaux trouvés'), C.steel],
                    ['medal', `${unlocked.length}/${BADGES.length}`, t('badges', 'badges'), C.steel],
                  ].map(([ic, v, l, col]) => (
                    <span key={ic} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '5px 10px', borderRadius: '9999px', backgroundColor: 'rgba(255,255,255,0.08)', fontSize: '12px', fontWeight: 600, color: 'rgba(255,255,255,0.85)' }}>
                      <GameIcon name={ic} size={13} color={col} filled={ic === 'flame'} />
                      <strong style={{ color: 'white', fontVariantNumeric: 'tabular-nums' }}>{v}</strong> {l}
                    </span>
                  ))}
                </div>
              </div>
              <button type="button" className="kf-pf-btn" onClick={startEdit}
                style={{ ...btnSecondary, color: 'white', border: '1px solid rgba(255,255,255,0.22)', backgroundColor: 'rgba(255,255,255,0.06)', fontWeight: 600, fontSize: '13px' }}>
                <GameIcon name="pencil" size={15} color="white" />{t('Edit profile', 'Modifier le profil')}
              </button>
            </div>
            <nav className="kf-pf-tabs" role="tablist" aria-label={t('Profile sections', 'Sections du profil')}>
              {TABS.map(tab => {
                const on = activeTab === tab.id
                return (
                  <button key={tab.id} type="button" role="tab" aria-selected={on} className="kf-pf-tab" onClick={() => setActiveTab(tab.id)}
                    style={{ minHeight: '44px', padding: '0 14px', border: 'none', background: 'transparent', fontSize: '14px', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: 'inherit',
                      color: on ? 'white' : 'rgba(255,255,255,0.55)', borderBottom: on ? '2px solid white' : '2px solid transparent', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    {t(tab.en, tab.fr)}
                    {tab.count ? <span style={{ fontSize: '11px', fontWeight: 700, padding: '1px 7px', borderRadius: '9999px', backgroundColor: 'rgba(255,255,255,0.12)', color: 'white' }}>{tab.count}</span> : null}
                  </button>
                )
              })}
            </nav>
          </div>
        </div>

        {/* Content */}
        <div style={{ maxWidth: '960px', margin: '0 auto', padding: '24px 16px 48px', display: 'flex', flexDirection: 'column', gap: '28px' }}>

          {activeTab === 'overview' && (<>
            <section>
              <SectionTitle>{t('Your numbers', 'Tes chiffres')}</SectionTitle>
              <div className="kf-pf-stats">
                <StatTile icon="flag" value={totalGames} label={t('Games played', 'Parties jouées')} />
                <StatTile icon="sparkle" value={totalScore.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')} label={t('Total points', 'Points cumulés')} />
                <StatTile icon="flame" value={bestStreak} label={t('Best streak', 'Meilleure série')} />
                <StatTile icon="check" value={masteredCount} label={t('Flags found', 'Drapeaux trouvés')} />
              </div>
            </section>

            <section>
              <SectionTitle right={<button type="button" className="kf-pf-btn" onClick={() => setActiveTab('games')} style={{ background: 'none', border: 'none', color: C.brand, fontSize: '13px', fontWeight: 700, cursor: 'pointer', minHeight: '44px', fontFamily: 'inherit' }}>{t('All games', 'Tous les jeux')}</button>}>
                {t('Your games', 'Tes jeux')}
              </SectionTitle>
              {playedGames.length === 0
                ? <EmptyState icon="target" text={t('Play a game to see your scores here.', 'Joue une partie pour voir tes scores ici.')} cta={<Link prefetch={false} href={`/${locale}/games`} style={btnPrimary}>{t('Browse games', 'Voir les jeux')}</Link>} />
                : (
                  <div className="kf-pf-grid2">
                    {playedGames.map(g => (
                      <div key={g.key} style={{ ...card, padding: '14px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <IconSquare name={g.meta.icon} size={40} tone="brand" />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: '15px', fontWeight: 700, color: C.ink }}>{t(g.meta.en, g.meta.fr)}</div>
                          <div style={{ fontSize: '12px', color: C.muted }}>
                            {g.played} {t(g.played > 1 ? 'games' : 'game', g.played > 1 ? 'parties' : 'partie')}
                            {g.best > 0 && ` | ${t('best', 'record')} ${g.best.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')} pts`}
                          </div>
                        </div>
                        {g.s?.streak_current > 0 && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '9999px', backgroundColor: C.goldLight, color: C.goldDark, fontSize: '12px', fontWeight: 700 }}>
                            <GameIcon name="flame" filled size={12} color={C.goldDark} />{g.s.streak_current}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
            </section>

            <section>
              <SectionTitle>{t('Recent games', 'Parties récentes')}</SectionTitle>
              {historyList}
            </section>
          </>)}

          {activeTab === 'games' && (<>
            <section>
              <SectionTitle>{t('By game', 'Par jeu')}</SectionTitle>
              <div className="kf-pf-grid2">
                {perGame.filter(g => g.played > 0 || !HIDDEN_GAMES.includes(g.key)).map(({ key, meta, s, played, best, last }) => {
                  const capitalModes = gameScores.filter(g => g.mode?.startsWith('capital_city_'))
                  const rows = key === 'capital-city'
                    ? capitalModes.map(gs => [CAPITAL_MODES[gs.mode] ? t(CAPITAL_MODES[gs.mode].en, CAPITAL_MODES[gs.mode].fr) : gs.mode, `${gs.best_streak} ${t('best streak', 'meilleure série')}`])
                    : [
                        [t('Games played', 'Parties jouées'), played],
                        [t('Best score', 'Meilleur score'), best > 0 ? `${best.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-US')} pts` : '-'],
                        [t('Best streak', 'Meilleure série'), s?.streak_best || 0],
                        ...(key === 'flag-drawing' ? [[t('Best accuracy', 'Meilleure précision'), `${s?.drawing_best_score || 0} %`]] : []),
                        ...(s?.longest_game ? [[t('Longest game', 'Partie la plus longue'), formatDuration(s.longest_game)]] : []),
                      ]
                  return (
                    <div key={key} style={{ ...card, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px', borderBottom: `1px solid ${C.line}` }}>
                        <IconSquare name={meta.icon} size={36} tone={played ? 'brand' : 'neutral'} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: '15px', fontWeight: 700, color: C.ink }}>{t(meta.en, meta.fr)}</div>
                          <div style={{ fontSize: '12px', color: C.muted }}>{last ? `${t('Last played', 'Dernière partie')} ${fmtDate(last, true)}` : t('Not played yet', 'Pas encore joué')}</div>
                        </div>
                        {!HIDDEN_GAMES.includes(key) && (
                          <Link prefetch={false} href={`/${locale}/games/${key}`} className="kf-pf-btn"
                            style={{ minHeight: '36px', padding: '0 12px', borderRadius: '9999px', border: `1.5px solid ${C.strong}`, color: C.ink, fontSize: '13px', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            {t('Play', 'Jouer')}<GameIcon name="chevronRight" size={14} color={C.ink} />
                          </Link>
                        )}
                      </div>
                      {rows.length === 0
                        ? <p style={{ margin: 0, padding: '14px', fontSize: '13px', color: C.muted }}>{t('No games played yet', 'Aucune partie jouée')}</p>
                        : (
                          <dl style={{ margin: 0, padding: '4px 14px 8px' }}>
                            {rows.map(([l, v]) => (
                              <div key={l} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '7px 0', borderTop: `1px solid ${C.sunken}`, fontSize: '13px' }}>
                                <dt style={{ color: C.muted }}>{l}</dt>
                                <dd style={{ margin: 0, fontWeight: 700, color: C.ink, fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>{v}</dd>
                              </div>
                            ))}
                          </dl>
                        )}
                    </div>
                  )
                })}
              </div>
            </section>
            <section>
              <SectionTitle>{t('Game history', 'Historique des parties')}</SectionTitle>
              {historyList}
            </section>
          </>)}

          {activeTab === 'badges' && (<>
            <section>
              <SectionTitle>{t(`Unlocked | ${unlocked.length}`, `Débloqués | ${unlocked.length}`)}</SectionTitle>
              {unlocked.length === 0
                ? <EmptyState icon="medal" text={t('No badges yet. Play games and submit flags to unlock them.', 'Pas encore de badge. Joue et propose des drapeaux pour les débloquer.')} />
                : (
                  <div className="kf-pf-grid2">
                    {unlocked.map(b => (
                      <div key={b.id} style={{ ...card, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <IconSquare name={b.icon} size={40} tone="gold" />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: '14px', fontWeight: 700, color: C.ink }}>{t(b.en, b.fr)}</div>
                          <div style={{ fontSize: '12px', color: C.muted }}>{t(b.en_d, b.fr_d)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
            </section>
            <section>
              <SectionTitle>{t(`To unlock | ${locked.length}`, `À débloquer | ${locked.length}`)}</SectionTitle>
              <div className="kf-pf-grid2">
                {locked.map(b => (
                  <div key={b.id} style={{ ...card, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: '12px', backgroundColor: C.canvas }}>
                    <IconSquare name={b.icon} size={40} tone="locked" />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: C.muted }}>{t(b.en, b.fr)}</div>
                      <div style={{ fontSize: '12px', color: C.light }}>{t(b.en_d, b.fr_d)}</div>
                    </div>
                    <GameIcon name="lock" size={15} color={C.light} />
                  </div>
                ))}
              </div>
            </section>
          </>)}

          {activeTab === 'submissions' && (
            <section>
              <SectionTitle>{t('Your flag submissions', 'Tes propositions de drapeaux')}</SectionTitle>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px', marginBottom: '16px' }}>
                {[[pendingCount, t('Pending', 'En attente'), C.goldLight, C.goldDark], [acceptedCount, t('Accepted', 'Acceptés'), C.greenLight, C.green], [rejectedCount, t('Rejected', 'Refusés'), C.redLight, C.red]].map(([v, l, bg, fg]) => (
                  <div key={l} style={{ borderRadius: '12px', padding: '12px', backgroundColor: bg, textAlign: 'center' }}>
                    <div style={{ fontSize: '22px', fontWeight: 800, color: fg, fontFamily: DISPLAY }}>{v}</div>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: fg }}>{l}</div>
                  </div>
                ))}
              </div>
              {submissions.length === 0
                ? <EmptyState icon="upload" text={t('No submissions yet. Use "Suggest flag" in the header to add a missing flag.', 'Aucune proposition. Utilise « Proposer un drapeau » dans l’en-tête pour ajouter un drapeau manquant.')} />
                : (
                  <div style={{ ...card, overflow: 'hidden' }}>
                    {submissions.map((s, i) => {
                      const st = s.status === 'accepted' ? [C.greenLight, C.green, t('Accepted', 'Accepté')]
                        : s.status === 'rejected' ? [C.redLight, C.red, t('Rejected', 'Refusé')]
                          : [C.goldLight, C.goldDark, t('Pending', 'En attente')]
                      return (
                        <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 14px', borderTop: i ? `1px solid ${C.line}` : 'none' }}>
                          <IconSquare name={SUBMISSION_ICON[s.flag_type] || 'flag'} size={32} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: '14px', fontWeight: 700, color: C.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{(locale === 'fr' ? s.label_fr : null) || s.label_en || '-'}</div>
                            <div style={{ fontSize: '12px', color: C.muted }}>{s.flag_type}{s.entity_code ? ` | ${s.entity_code}` : ''} | {fmtDate(s.created_at, true)}</div>
                          </div>
                          <span style={{ padding: '3px 8px', borderRadius: '9999px', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', backgroundColor: st[0], color: st[1], flexShrink: 0 }}>{st[2]}</span>
                        </div>
                      )
                    })}
                  </div>
                )}
            </section>
          )}

          {activeTab === 'forum' && (<>
            <section>
              <SectionTitle>{t('Forum activity', 'Activité sur le forum')}</SectionTitle>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
                {[
                  [forumStats?.topic_count ?? 0, t('Topics', 'Sujets')],
                  [forumStats?.reply_count ?? 0, t('Replies', 'Réponses')],
                  [forumStats?.forum_role === 'admin' || profile?.is_admin ? t('Admin', 'Admin') : forumStats?.forum_role === 'moderator' ? t('Moderator', 'Modérateur') : t('Member', 'Membre'), t('Role', 'Rôle')],
                ].map(([v, l]) => (
                  <div key={l} style={{ ...card, padding: '12px', textAlign: 'center' }}>
                    <div style={{ fontSize: '20px', fontWeight: 800, color: C.ink, fontFamily: DISPLAY }}>{v}</div>
                    <div style={{ fontSize: '12px', color: C.muted }}>{l}</div>
                  </div>
                ))}
              </div>
            </section>
            {forumBadges.length > 0 && (
              <section>
                <SectionTitle>{t('Forum badges', 'Badges du forum')}</SectionTitle>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {forumBadges.map(fb => {
                    const b = fb.forum_badges || {}
                    return (
                      <span key={fb.badge_id} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', ...card, borderRadius: '9999px', padding: '6px 14px' }}>
                        <span style={{ width: '10px', height: '10px', borderRadius: '9999px', backgroundColor: b.color || C.brand }} />
                        <span style={{ fontSize: '13px', fontWeight: 700, color: C.ink }}>{t(b.name_en, b.name_fr)}</span>
                      </span>
                    )
                  })}
                </div>
              </section>
            )}
            <section>
              <SectionTitle right={<Link prefetch={false} href={`/${locale}/forum`} style={{ color: C.brand, fontSize: '13px', fontWeight: 700, textDecoration: 'none' }}>{t('Open the forum', 'Ouvrir le forum')}</Link>}>
                {t('Recent topics', 'Sujets récents')}
              </SectionTitle>
              {forumTopics.length === 0
                ? <EmptyState icon="message" text={t('No topics started yet.', 'Aucun sujet lancé pour le moment.')} />
                : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {forumTopics.map(tp => (
                      <Link prefetch={false} key={tp.id} href={`/${locale}/forum/${tp.forum_categories?.slug || ''}/${tp.slug}`} className="kf-pf-row"
                        style={{ ...card, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: '12px', textDecoration: 'none' }}>
                        <IconSquare name="message" size={32} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: '14px', fontWeight: 700, color: C.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tp.title}</div>
                          <div style={{ fontSize: '12px', color: C.muted }}>{fmtDate(tp.created_at, true)} | {tp.reply_count || 0} {t('replies', 'réponses')}</div>
                        </div>
                        <GameIcon name="chevronRight" size={16} color={C.light} />
                      </Link>
                    ))}
                  </div>
                )}
            </section>
          </>)}

          {activeTab === 'settings' && (
            <section style={{ maxWidth: '560px' }}>
              <SectionTitle>{t('Account settings', 'Paramètres du compte')}</SectionTitle>
              <div style={{ ...card, overflow: 'hidden', marginBottom: '16px' }}>
                <div style={{ padding: '16px', borderBottom: `1px solid ${C.line}`, display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{ borderRadius: '9999px', backgroundColor: C.ink }}><Avatar username={displayName} avatarUrl={profile?.avatar_url} country={profile?.country} size={52} /></div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: C.ink }}>{t('Profile picture', 'Photo de profil')}</div>
                    <div style={{ fontSize: '12px', color: C.muted }}>{t('JPG or PNG, 2 MB max', 'JPG ou PNG, 2 Mo max')}</div>
                  </div>
                  <button type="button" className="kf-pf-btn" onClick={() => fileRef.current?.click()} style={{ ...btnSecondary, minHeight: '40px', fontSize: '13px' }}>
                    {avatarBusy ? t('Uploading…', 'Envoi…') : t('Change', 'Changer')}
                  </button>
                </div>

                {/* Avatar flag: profiles.country, saved at once */}
                <div style={{ padding: '16px', borderBottom: `1px solid ${C.line}` }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: flagPickerOpen ? '14px' : 0 }}>
                    <img src={profile?.country ? flagSrc(profile.country, 80) : '/logo-square.svg'} alt=""
                      style={{ width: '44px', height: '30px', objectFit: profile?.country ? 'cover' : 'contain', borderRadius: '3px', boxShadow: profile?.country ? '0 0 0 1px rgba(14,23,38,0.12)' : 'none', flexShrink: 0 }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: C.ink }}>{t('Avatar flag', 'Drapeau de l’avatar')}</div>
                      <div style={{ fontSize: '12px', color: C.muted, lineHeight: 1.5 }}>{t('Shown in the corner of your picture: header, leaderboard and forum.', 'Affiché dans le coin de ta photo : en-tête, classement et forum.')}</div>
                    </div>
                    <button type="button" className="kf-pf-btn" aria-expanded={flagPickerOpen} onClick={() => setFlagPickerOpen(o => !o)} style={{ ...btnSecondary, minHeight: '40px', fontSize: '13px' }}>
                      {flagPickerOpen ? t('Close', 'Fermer') : t('Choose', 'Choisir')}
                    </button>
                  </div>
                  {flagPickerOpen && (
                    <AvatarFlagPicker userId={user.id} value={profile?.country || null} locale={locale}
                      onChange={(code) => setProfile(p => ({ ...p, country: code }))} />
                  )}
                </div>

                {/* Interface language: saved at once through switchLocale (cookie + profiles.locale) */}
                <div style={{ padding: '16px', borderBottom: `1px solid ${C.line}`, display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: '180px' }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: C.ink }}>{t('Interface language', 'Langue de l’interface')}</div>
                    <div style={{ fontSize: '12px', color: C.muted, lineHeight: 1.5 }}>{t('Saved to your account and applied on every device.', 'Enregistrée sur ton compte et appliquée sur tous tes appareils.')}</div>
                  </div>
                  <div role="radiogroup" aria-label={t('Interface language', 'Langue de l’interface')} style={{ display: 'flex', gap: '8px' }}>
                    {[{ code: 'fr', label: 'Français' }, { code: 'en', label: 'English' }].map(({ code, label }) => {
                      const active = locale === code
                      return (
                        <button key={code} type="button" role="radio" aria-checked={active} className="kf-pf-btn"
                          onClick={() => switchLocale({ pathname, router, from: locale, to: code, surface: 'profile' })}
                          style={{ display: 'flex', alignItems: 'center', gap: '8px', minHeight: '44px', padding: '0 14px', borderRadius: '10px', cursor: active ? 'default' : 'pointer', fontFamily: 'inherit',
                            backgroundColor: active ? C.ink : C.surface, border: `1.5px solid ${active ? C.ink : C.line}`, fontSize: '13px', fontWeight: 600, color: active ? 'white' : C.ink }}>
                          {code === 'fr' ? <FlagFR /> : <FlagGB />}<span>{label}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div style={{ padding: '16px', borderBottom: `1px solid ${C.line}` }}>
                  <label htmlFor="pf-username" style={{ display: 'block', fontSize: '14px', fontWeight: 700, color: C.ink, marginBottom: '8px' }}>{t('Username', 'Nom d’utilisateur')}</label>
                  <input id="pf-username" value={editing ? editForm.username : (profile?.username || '')}
                    onChange={e => setEditForm(f => ({ ...f, username: e.target.value }))} onFocus={() => !editing && startEdit()}
                    style={{ ...inputStyle, borderColor: editing ? C.ink : C.line }} />
                </div>
                <div style={{ padding: '16px', borderBottom: `1px solid ${C.line}` }}>
                  <label htmlFor="pf-bio" style={{ display: 'block', fontSize: '14px', fontWeight: 700, color: C.ink, marginBottom: '8px' }}>Bio</label>
                  <textarea id="pf-bio" value={editing ? editForm.bio : (profile?.bio || '')}
                    onChange={e => setEditForm(f => ({ ...f, bio: e.target.value }))} onFocus={() => !editing && startEdit()}
                    rows={3} style={{ ...inputStyle, resize: 'vertical', borderColor: editing ? C.ink : C.line }} />
                </div>
                <div style={{ padding: '16px' }}>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: C.ink, marginBottom: '8px' }}>Email</div>
                  <div style={{ ...inputStyle, color: C.muted, backgroundColor: C.sunken, border: `1px solid ${C.line}` }}>{user.email}</div>
                  <div style={{ fontSize: '12px', color: C.muted, marginTop: '6px' }}>{t('The email address cannot be changed here.', 'L’adresse e-mail ne se modifie pas ici.')}</div>
                </div>
              </div>

              {editing && (
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '24px' }}>
                  <button type="button" className="kf-pf-btn" onClick={saveProfile} disabled={saving} style={{ ...btnPrimary, opacity: saving ? 0.7 : 1, cursor: saving ? 'default' : 'pointer' }}>
                    {saving ? t('Saving…', 'Enregistrement…') : t('Save changes', 'Enregistrer')}
                  </button>
                  <button type="button" className="kf-pf-btn" onClick={() => setEditing(false)} style={btnSecondary}>{t('Cancel', 'Annuler')}</button>
                  {saveMsg && <span role="status" style={{ fontSize: '13px', fontWeight: 600, color: saveMsg === t('Saved', 'Enregistré') ? C.green : C.red }}>{saveMsg}</span>}
                </div>
              )}

              <div style={{ padding: '16px', borderRadius: '12px', border: `1px solid ${C.redLight}`, backgroundColor: C.surface }}>
                <div style={{ fontSize: '14px', fontWeight: 700, color: C.red, marginBottom: '4px' }}>{t('Delete your account', 'Supprimer ton compte')}</div>
                <div style={{ fontSize: '13px', color: C.muted, lineHeight: 1.5 }}>
                  {t('Deleting an account from the site is not available yet. It permanently removes the account and all its data.', 'La suppression d’un compte depuis le site n’est pas encore disponible. Elle effacera définitivement le compte et toutes ses données.')}
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
      <Footer />
    </>
  )
}
