'use client'

import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useLocale } from 'next-intl'
import { createClient } from '@/lib/supabase-client'
import FlagSubmitModal from '@/components/FlagSubmitModal'
import GlobalSearch from '@/components/GlobalSearch'
import { switchLocale } from '@/lib/locale'
import { track } from '@/lib/track'
import GameIcon from '@/components/games/GameIcon'
import UserAvatar from '@/components/UserAvatar'
import { GameArtMini } from '@/components/games/GameArt'
import FlagPhotoIdentify from '@/components/photo/FlagPhotoIdentify'

const GAMES = [
  { key: 'flag-reveal',  en: 'Reveal the flag',  fr: 'Révèle le drapeau',  descEn: 'Uncover the flag tile by tile',           descFr: 'Révèle le drapeau tuile par tuile' },
  { key: 'flag-quiz',    en: 'Flag Quiz',    fr: 'Quiz Drapeau',    descEn: 'Multiple choice flag challenge',          descFr: 'Quel est ce drapeau ?' },
  { key: 'capital-city', en: 'Capital2Flag', fr: 'Capital2Flag', descEn: 'Match the capital to its country',        descFr: 'Trouve la capitale du pays' },
  { key: 'flag-drawing', en: 'Draw the flag',    fr: 'Dessine le drapeau',    descEn: 'Can you draw it from memory?',            descFr: 'Sauras-tu le dessiner de mémoire ?' },
  { key: 'camembert', en: 'The Camembert Game', fr: 'Le jeu du camembert', descEn: 'Guess the flag from its colour chart', descFr: 'Devine le drapeau d’après ses couleurs' },
  { key: 'flagcross',    en: 'Flag Cross',    fr: 'Flag Cross',    descEn: 'A crossword made of flags', descFr: 'Des mots croisés de drapeaux' },
  { key: 'flag-ranker',  en: 'Flag Rank',    fr: 'Flag Rank',    descEn: 'Rank countries by area, GDP and more',    descFr: 'Classe les pays par superficie, PIB...' },
  { key: 'flag-clue',    en: 'Clue2flag',    fr: 'Clue2flag',    descEn: 'Guess the country from fun facts',        descFr: 'Devine le pays grâce à des anecdotes' },
  { key: 'flag-locator', en: 'Flag on Map', fr: 'Drapeaux sur carte', descEn: 'Find the country on the map',             descFr: 'Trouve le pays sur la carte' },
  { key: 'past-flag',    en: 'PastFlag',    fr: 'PastFlag',    descEn: 'Guess the country from a historical flag', descFr: 'Trouve le pays via un drapeau historique' },
  { key: 'subflag-quiz', en: 'SubFlagQuiz', fr: 'SubFlagQuiz', descEn: 'Regional flag, find the country',         descFr: 'Drapeau régional, trouve le pays' },
  { key: 'gartic-phone', en: 'FlagPhone',   fr: 'FlagPhone',   descEn: 'Describe, draw and guess flags',          descFr: 'Décris, dessine et devine les drapeaux', ready: false },
  { key: 'qui-est-ce',   en: 'Guess Who',   fr: 'Qui est-ce ?', descEn: 'Yes/no questions to find the country',   descFr: 'Questions oui/non pour trouver le pays', ready: false },
  { key: 'imposteur',    en: 'Impostor',    fr: 'Imposteur',   descEn: "Find the flag that doesn't belong",       descFr: "Trouve l'imposteur parmi les drapeaux", ready: false },
]

// Jeux masques temporairement du menu. Retirer une cle de cette liste suffit a
// le remettre en avant : rien n'est supprime, les routes restent accessibles.
const HIDDEN_GAMES = ['subflag-quiz', 'capital-city', 'flag-clue']

const VISIBLE_GAMES = GAMES.filter(g => g.ready !== false && !HIDDEN_GAMES.includes(g.key))

const FLAGS_MENU = [
  { href: 'countries',                 en: 'Country Flags',         fr: 'Drapeaux des Pays',      descEn: 'All countries of the world',        descFr: 'Tous les drapeaux du monde' },
  { href: 'countries?type=territories', en: 'Nations & Territories', fr: 'Nations et territoires', descEn: 'Constituent countries, territories, autonomous regions', descFr: 'Nations constitutives, territoires, régions autonomes' },
  { href: 'flags/regions', en: 'Regions & States', fr: 'Régions & États',     descEn: 'Provinces, cantons, Bundesländer…', descFr: 'Provinces, cantons, Bundesländer…' },
  { href: 'flags/cities',  en: 'City Flags',       fr: 'Drapeaux des Villes', descEn: 'Major cities around the world',     descFr: 'Grandes villes du monde entier' },
]

// Familles thematiques (table thematic_flags), voir lib/thematicFlags.js.
// Same shape as FLAGS_MENU (title + description). The three identity entries
// open the shared /flags/beliefs page with its category filter set; the other
// pages keep their category filters on the page, not in the menu.
const THEMES_MENU = [
  { href: 'flags/beliefs?category=movements', en: 'Political Flags',  fr: 'Drapeaux politiques',     descEn: 'Parties, causes and independence movements',    descFr: 'Partis, causes et mouvements indépendantistes' },
  { href: 'flags/beliefs?category=identity',  en: 'Community Flags',  fr: 'Drapeaux communautaires',  descEn: 'Peoples, identities and communities',            descFr: 'Peuples, identités et communautés' },
  { href: 'flags/beliefs?category=religious', en: 'Religious Flags',  fr: 'Drapeaux religieux',       descEn: 'Faiths and spiritual movements',                 descFr: 'Religions et mouvements spirituels' },
  { href: 'flags/institutions', en: 'Organisations & Institutions', fr: 'Organisations et institutions', descEn: 'International bodies, armed forces, sport and brands', descFr: 'Organisations internationales, armées, sport et marques' },
  { href: 'flags/special',      en: 'Special Purpose Flags',        fr: 'Drapeaux à usage particulier',  descEn: 'Signals, warnings and ceremonial banners',            descFr: 'Signaux, alertes et bannières de cérémonie' },
  { href: 'flags/fictional',    en: 'Fictional Flags',              fr: 'Drapeaux de fiction',           descEn: 'Films, series, games, books and micronations',        descFr: 'Films, séries, jeux, livres et micronations' },
]

const GAMES_SPLIT = Math.ceil(VISIBLE_GAMES.length / 2)
const GAMES_COL1 = VISIBLE_GAMES.slice(0, GAMES_SPLIT)
const GAMES_COL2 = VISIBLE_GAMES.slice(GAMES_SPLIT)

/* ── Line icons ──────────────────────────────────────────────────────────── */
const ICON_PROPS = {
  width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none',
  stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round',
}

function IconFlags(props) {
  return (
    <svg {...ICON_PROPS} {...props}>
      <path d="M5 21V4" />
      <path d="M5 4.5c2.5-1.6 5-1.6 7.5 0s5 1.6 7.5 0v9c-2.5 1.6-5 1.6-7.5 0s-5-1.6-7.5 0" />
    </svg>
  )
}

function IconGames(props) {
  return (
    <svg {...ICON_PROPS} {...props}>
      <path d="M7 8h10a4 4 0 0 1 4 4v3a3 3 0 0 1-5.4 1.8L14 14h-4l-1.6 2.8A3 3 0 0 1 3 15v-3a4 4 0 0 1 4-4Z" />
      <path d="M7.5 11v3M6 12.5h3" />
      <circle cx="16" cy="11.5" r="0.6" fill="currentColor" stroke="none" />
      <circle cx="17.8" cy="13.4" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  )
}

function IconBlog(props) {
  return (
    <svg {...ICON_PROPS} {...props}>
      <path d="M5 4h10l4 4v12H5z" />
      <path d="M15 4v4h4" />
      <path d="M8.5 12.5h7M8.5 16h5" />
    </svg>
  )
}

function IconForum(props) {
  return (
    <svg {...ICON_PROPS} {...props}>
      <path d="M4 5h11a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />
    </svg>
  )
}

function IconGlobe(props) {
  return (
    <svg {...ICON_PROPS} {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17" />
      <path d="M12 3.5c2.4 2.3 3.6 5.3 3.6 8.5S14.4 18.2 12 20.5c-2.4-2.3-3.6-5.3-3.6-8.5S9.6 5.8 12 3.5Z" />
    </svg>
  )
}

function Chevron({ open }) {
  return (
    <svg width="11" height="11" viewBox="0 0 11 11" fill="currentColor"
      style={{ transform: open ? 'rotate(180deg)' : 'rotate(0)', transition: 'transform 0.2s', color: '#A9B4C6', flexShrink: 0 }}>
      <path d="M5.5 7.5L1 2.5h9l-4.5 5z"/>
    </svg>
  )
}

const DropdownPanel = ({ children, width = 280, align = 'center' }) => (
  <div style={{
    position: 'absolute', top: 'calc(100% + 14px)', left: align === 'left' ? '-24px' : '50%', transform: align === 'left' ? 'none' : 'translateX(-50%)',
    width: `${width}px`, backgroundColor: '#FFFFFF', borderRadius: '14px',
    boxShadow: '0 16px 48px rgba(0,0,0,0.18)', overflow: 'hidden', zIndex: 200,
  }}>
    <div style={{
      position: 'absolute', top: '-6px', left: align === 'left' ? '54px' : '50%', transform: 'translateX(-50%) rotate(45deg)',
      width: '12px', height: '12px', backgroundColor: '#FFFFFF',
      boxShadow: '-2px -2px 4px rgba(0,0,0,0.06)', zIndex: -1,
    }} />
    {children}
  </div>
)

const GameItem = ({ game, onClick, locale, first }) => (
  <div onClick={onClick}
    style={{
      display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px',
      borderRadius: '10px', cursor: game.soon ? 'default' : 'pointer',
      transition: 'background 0.12s',
      borderTop: first ? 'none' : '1px solid #F1F3F6',
    }}
    onMouseEnter={e => { if (!game.soon) e.currentTarget.style.backgroundColor = '#EEF1F5' }}
    onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent' }}>
    <GameArtMini game={game.key} width={58} height={40} locale={locale} />
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <span style={{ fontSize: '13px', fontWeight: '700', color: game.soon ? '#566173' : '#0E1726' }}>{locale === 'fr' ? game.fr : game.en}</span>
        {game.soon && <span style={{ fontSize: '10px', fontWeight: '700', color: '#7A4B00', backgroundColor: '#fef3c7', padding: '1px 6px', borderRadius: '99px' }}>{locale === 'fr' ? 'Bientôt' : 'Soon'}</span>}
      </div>
      <p style={{ margin: 0, fontSize: '11px', color: '#566173', marginTop: '1px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{locale === 'fr' ? game.descFr : game.descEn}</p>
    </div>
  </div>
)

// Entrée mise en avant « Défis du jour » en tête du menu Jeux (bureau et mobile)
function DailyChallengesEntry({ locale, onClick, mobile = false }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  return (
    <Link href={`/${locale}/games/today`} onClick={onClick}
      style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: mobile ? '0 0 14px' : '8px 8px 0', padding: mobile ? '12px' : '12px 14px', minHeight: '60px', borderRadius: '12px', backgroundColor: '#0E1726', color: '#FFFFFF', textDecoration: 'none', boxShadow: 'inset 0 0 0 1.5px #F4B400' }}>
      <span aria-hidden="true" style={{ width: '40px', height: '40px', borderRadius: '10px', backgroundColor: '#F4B400', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <GameIcon name="calendar" size={22} color="#0E1726" />
      </span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '1px' }}>
        <span style={{ fontSize: mobile ? '16px' : '14px', fontWeight: 800 }}>{t('Daily challenges', 'Défis du jour')}</span>
        <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.7)' }}>{t('Flag crossword, flag and camembert of the day', 'Drapeaux croisés, drapeau et camembert du jour')}</span>
      </span>
      <span style={{ fontSize: '11px', fontWeight: 800, color: '#0E1726', backgroundColor: '#F4B400', padding: '3px 8px', borderRadius: '9999px', textTransform: 'uppercase', flexShrink: 0 }}>{t('Every day', 'Chaque jour')}</span>
    </Link>
  )
}

function FlagFR() { return (<svg width="18" height="12" viewBox="0 0 3 2" style={{ borderRadius: '2px', flexShrink: 0 }}><rect width="1" height="2" fill="#002395"/><rect x="1" width="1" height="2" fill="#fff"/><rect x="2" width="1" height="2" fill="#ED2939"/></svg>) }
function FlagGB() { return (<svg width="18" height="12" viewBox="0 0 60 40" style={{ borderRadius: '2px', flexShrink: 0 }}><rect width="60" height="40" fill="#012169"/><line x1="0" y1="0" x2="60" y2="40" stroke="#fff" strokeWidth="8"/><line x1="60" y1="0" x2="0" y2="40" stroke="#fff" strokeWidth="8"/><line x1="0" y1="0" x2="60" y2="40" stroke="#C8102E" strokeWidth="4"/><line x1="60" y1="0" x2="0" y2="40" stroke="#C8102E" strokeWidth="4"/><rect x="0" y="15" width="60" height="10" fill="#fff"/><rect x="25" y="0" width="10" height="40" fill="#fff"/><rect x="0" y="17" width="60" height="6" fill="#C8102E"/><rect x="27" y="0" width="6" height="40" fill="#C8102E"/></svg>) }

// Desktop language selector — click opens a dropdown; outside click closes
function LangToggle({ locale, pathname, router }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    function onDoc(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])
  const LANGS = [{ code: 'fr', label: 'Français', short: 'FR' }, { code: 'en', label: 'English', short: 'EN' }]
  const current = locale === 'fr' ? LANGS[0] : LANGS[1]
  function choose(code) { setOpen(false); switchLocale({ pathname, router, from: locale, to: code, surface: 'header' }) }
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button onClick={() => setOpen(o => !o)} aria-haspopup="listbox" aria-expanded={open}
        style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 10px', borderRadius: '8px', cursor: 'pointer', background: open ? 'rgba(255,255,255,0.20)' : 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.22)', transition: 'background 0.15s' }}
        onMouseEnter={e => { if (!open) e.currentTarget.style.background = 'rgba(255,255,255,0.20)' }}
        onMouseLeave={e => { if (!open) e.currentTarget.style.background = 'rgba(255,255,255,0.10)' }}>
        {locale === 'fr' ? <FlagFR /> : <FlagGB />}
        <span style={{ fontSize: '12px', fontWeight: '700', color: '#FFFFFF', letterSpacing: '0.4px' }}>{current.short}</span>
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', opacity: 0.85 }}><path d="M6 9l6 6 6-6"/></svg>
      </button>
      {open && (
        <div role="listbox" style={{ position: 'absolute', top: 'calc(100% + 8px)', right: 0, backgroundColor: '#FFFFFF', borderRadius: '10px', boxShadow: '0 12px 36px rgba(0,0,0,0.18)', overflow: 'hidden', width: '168px', zIndex: 200, border: '1px solid #E3E7ED' }}>
          {LANGS.map(l => {
            const isCur = l.code === locale
            return (
              <button key={l.code} role="option" aria-selected={isCur} onClick={() => choose(l.code)}
                style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', padding: '10px 12px', background: isCur ? '#F6F7F9' : 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left' }}
                onMouseEnter={e => { if (!isCur) e.currentTarget.style.background = '#F6F6F4' }}
                onMouseLeave={e => { if (!isCur) e.currentTarget.style.background = 'transparent' }}>
                {l.code === 'fr' ? <FlagFR /> : <FlagGB />}
                <span style={{ fontSize: '13px', fontWeight: isCur ? '700' : '600', color: '#0E1726' }}>{l.label}</span>
                {isCur && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#12804A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: 'auto' }}><path d="M20 6L9 17l-5-5"/></svg>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

// Mobile language buttons — always visible in the drawer
function LangButtonsMobile({ locale, pathname, router, closeDrawer }) {
  return (
    <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
      {[{ code: 'fr', label: 'FR' }, { code: 'en', label: 'EN' }].map(({ code, label }) => {
        const active = locale === code
        return (
          <button key={code} onClick={() => { switchLocale({ pathname, router, from: locale, to: code, surface: 'mobile_drawer' }); closeDrawer() }}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 14px', borderRadius: '10px', cursor: 'pointer', flex: 1, justifyContent: 'center', background: active ? '#A9B4C6' : '#FFFFFF', border: active ? '1px solid #A9B4C6' : '1px solid #E3E7ED', transition: 'background 0.15s' }}>
            {code === 'fr' ? <FlagFR /> : <FlagGB />}
            <span style={{ fontSize: '12px', fontWeight: '700', color: active ? '#0E1726' : '#5A5446', letterSpacing: '0.4px' }}>{label}</span>
          </button>
        )
      })}
    </div>
  )
}

export default function Header() {
  const locale   = useLocale()
  const pathname = usePathname()
  const router   = useRouter()

  const [menuOpen,   setMenuOpen]   = useState(false)
  const [drawerIn,   setDrawerIn]   = useState(false)
  const [gamesOpen,  setGamesOpen]  = useState(false)
  const [flagsOpen,  setFlagsOpen]  = useState(false)
  const [user,       setUser]       = useState(null)
  const [avatarOpen, setAvatarOpen] = useState(false)
  const [myFlag,     setMyFlag]     = useState(null)   // profiles.country: flag in the avatar corner
  const [myAvatar,   setMyAvatar]   = useState(null)   // profiles.avatar_url (uploaded on the profile page)
  const [submitOpen, setSubmitOpen] = useState(false)
  const [flagsPanel, setFlagsPanel] = useState(false)
  const [gamesPanel, setGamesPanel] = useState(false)
  const [scrolled,   setScrolled]   = useState(false)

  const gamesRef  = useRef(null)
  const flagsRef  = useRef(null)
  const avatarRef = useRef(null)

  useEffect(() => {
    function onScroll() { setScrolled(window.scrollY > 8) }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(({ data: { session } }) => setUser(session?.user ?? null))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null))
    return () => subscription.unsubscribe()
  }, [])

  // Avatar flag: read from the profile, refreshed when the profile page saves a new one.
  useEffect(() => {
    if (!user) return   // signed out: the avatar is not rendered, stale values are harmless
    let alive = true
    createClient().from('profiles').select('country, avatar_url').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => { if (alive) { setMyFlag(data?.country ?? null); setMyAvatar(data?.avatar_url ?? null) } })
    const onFlag = (e) => setMyFlag(e.detail ?? null)
    window.addEventListener('kf:avatar-flag', onFlag)
    return () => { alive = false; window.removeEventListener('kf:avatar-flag', onFlag) }
  }, [user])

  useEffect(() => {
    function handleClick(e) {
      if (gamesRef.current  && !gamesRef.current.contains(e.target))  setGamesOpen(false)
      if (flagsRef.current  && !flagsRef.current.contains(e.target))  setFlagsOpen(false)
      if (avatarRef.current && !avatarRef.current.contains(e.target)) setAvatarOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [menuOpen])

  useEffect(() => {
    if (menuOpen) {
      const id = requestAnimationFrame(() => setDrawerIn(true))
      return () => cancelAnimationFrame(id)
    }
    setDrawerIn(false)
  }, [menuOpen])

  const t = (en, fr) => locale === 'fr' ? fr : en

  function closeDrawer() {
    setDrawerIn(false)
    setTimeout(() => { setMenuOpen(false); setFlagsPanel(false); setGamesPanel(false) }, 280)
  }

  function openSubmit() {
    closeDrawer()
    // Bouton toujours visible, mais la soumission exige un compte :
    // connecté -> ouvre l'interface de proposition ; invité -> page de connexion.
    if (!user) {
      const next = encodeURIComponent(`${pathname}?submit=1`)
      router.push(`/${locale}/auth/login?next=${next}`)
      return
    }
    setTimeout(() => setSubmitOpen(true), menuOpen ? 300 : 0)
  }

  const isActive = (href) => pathname === href || pathname.startsWith(href + '/')

  const navLinkStyle = (active) => ({
    fontSize: '14px', fontWeight: active ? '700' : '500',
    color: active ? '#FFFFFF' : 'rgba(255,255,255,0.7)',
    textDecoration: 'none', whiteSpace: 'nowrap',
    transition: 'color 0.15s',
    padding: '4px 0',
    borderBottom: active ? '2px solid #F4B400' : '2px solid transparent',
  })

  const dropdownBtnStyle = (active) => ({
    background: 'none', border: 'none', cursor: 'pointer',
    display: 'flex', alignItems: 'center', gap: '5px',
    fontSize: '14px', fontWeight: active ? '700' : '500',
    color: active ? '#FFFFFF' : 'rgba(255,255,255,0.7)',
    padding: '4px 0',
    borderBottom: active ? '2px solid #F4B400' : '2px solid transparent',
    transition: 'color 0.15s',
  })

  return (
    <>
      <header style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1000, backgroundColor: '#0E1726', borderBottom: '1px solid rgba(255,255,255,0.08)', boxShadow: scrolled ? '0 4px 16px rgba(14,23,38,0.16)' : '0 1px 3px rgba(14,23,38,0.06)', transition: 'box-shadow 0.2s ease' }}>
        <div style={{ position: 'relative', padding: '0 20px', height: '60px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', minWidth: 0 }}>

          {/* ── Logo ── */}
          <Link href={`/${locale}`} style={{ textDecoration: 'none', flexShrink: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <img src='/logo-square.svg' alt='Knowflags' className="logo-img" style={{ height: '32px', width: '32px', display: 'block', borderRadius: '8px' }} />
            <span style={{ fontSize: '28px', fontWeight: '900', color: '#FFFFFF', letterSpacing: '-0.5px', lineHeight: 1 }} className="logo-wordmark">Knowflags</span>
          </Link>

          {/* ── Séparateur logo / nav (desktop) ── */}
          <div className="desktop-right" style={{ width: '1px', height: '26px', background: 'rgba(255,255,255,0.16)', flexShrink: 0, marginLeft: '18px' }} />

          {/* ── Desktop nav ── */}
          <nav style={{ display: 'flex', alignItems: 'center', gap: '28px', marginLeft: '18px', marginRight: 'auto' }} className="desktop-nav">

            {/* Flags dropdown */}
            <div ref={flagsRef} style={{ position: 'relative' }}>
              <button onClick={() => { setFlagsOpen(o => !o); setGamesOpen(false) }} style={dropdownBtnStyle(isActive(`/${locale}/countries`))}>
                {t('Flags', 'Drapeaux')}<Chevron open={flagsOpen} />
              </button>
              {flagsOpen && (
                <DropdownPanel width={640} align="left">
                  <div style={{ padding: '8px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0' }}>
                    <div style={{ borderRight: '1px solid #F1F3F6', paddingRight: '4px' }}>
                      <p style={{ margin: '8px 12px 4px', fontSize: '11px', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#566173' }}>{t('Places', 'Lieux')}</p>
                      {FLAGS_MENU.map((item, idx) => (
                        <div key={item.href}
                          onClick={() => { track('nav_click', { surface: 'mega_flags', link_id: String(item.href).replace(/[^a-z0-9]+/gi, '_').toLowerCase() }); router.push(`/${locale}/${item.href}`); setFlagsOpen(false) }}
                          style={{ padding: '11px 12px', borderRadius: '10px', cursor: 'pointer', transition: 'background 0.12s', borderTop: idx === 0 ? 'none' : '1px solid #F1F3F6' }}
                          onMouseEnter={e => e.currentTarget.style.backgroundColor = '#EEF1F5'}
                          onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                          <div style={{ fontSize: '13px', fontWeight: '700', color: '#0E1726' }}>{t(item.en, item.fr)}</div>
                          <p style={{ margin: 0, fontSize: '11px', color: '#566173', marginTop: '1px' }}>{t(item.descEn, item.descFr)}</p>
                        </div>
                      ))}
                    </div>
                    <div style={{ paddingLeft: '4px' }}>
                      <p style={{ margin: '8px 12px 4px', fontSize: '11px', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#566173' }}>{t('Themes', 'Thèmes')}</p>
                      {THEMES_MENU.map((item, idx) => (
                        <div key={item.href}
                          onClick={() => { track('nav_click', { surface: 'mega_flags', link_id: String(item.href).replace(/[^a-z0-9]+/gi, '_').toLowerCase() }); router.push(`/${locale}/${item.href}`); setFlagsOpen(false) }}
                          style={{ padding: '11px 12px', borderRadius: '10px', cursor: 'pointer', transition: 'background 0.12s', borderTop: idx === 0 ? 'none' : '1px solid #F1F3F6' }}
                          onMouseEnter={e => e.currentTarget.style.backgroundColor = '#EEF1F5'}
                          onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                          <div style={{ fontSize: '13px', fontWeight: '700', color: '#0E1726' }}>{t(item.en, item.fr)}</div>
                          <p style={{ margin: 0, fontSize: '11px', color: '#566173', marginTop: '1px' }}>{t(item.descEn, item.descFr)}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </DropdownPanel>
              )}
            </div>

            {/* Games dropdown */}
            <div ref={gamesRef} style={{ position: 'relative' }}>
              <button onClick={() => { setGamesOpen(o => !o); setFlagsOpen(false) }} style={dropdownBtnStyle(isActive(`/${locale}/games`))}>
                {t('Games', 'Jeux')}<Chevron open={gamesOpen} />
              </button>
              {gamesOpen && (
                <DropdownPanel width={600}>
                  <DailyChallengesEntry locale={locale} onClick={() => { track('nav_click', { surface: 'mega_games', link_id: 'games_today' }); setGamesOpen(false) }} />
                  <div style={{ padding: '8px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0' }}>
                    <div style={{ borderRight: '1px solid #f0f0f0' }}>
                      {GAMES_COL1.map((game, idx) => (
                        <GameItem key={game.key} game={game} locale={locale} first={idx === 0} onClick={() => { if (!game.soon) { track('nav_click', { surface: 'mega_games', link_id: 'games_' + String(game.key).replace(/-/g, '_') }); router.push(`/${locale}/games/${game.key}`); setGamesOpen(false) } }} />
                      ))}
                    </div>
                    <div>
                      {GAMES_COL2.map((game, idx) => (
                        <GameItem key={game.key} game={game} locale={locale} first={idx === 0} onClick={() => { if (!game.soon) { track('nav_click', { surface: 'mega_games', link_id: 'games_' + String(game.key).replace(/-/g, '_') }); router.push(`/${locale}/games/${game.key}`); setGamesOpen(false) } }} />
                      ))}
                    </div>
                  </div>
                  <div style={{ borderTop: '1px solid #E3E7ED', backgroundColor: '#FAFBFC', padding: '10px 12px 10px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                    <Link href={`/${locale}/games`} onClick={() => setGamesOpen(false)} style={{ fontSize: '13px', color: '#0E1726', textDecoration: 'none', fontWeight: '700' }}>
                      {t('View all games →', 'Voir tous les jeux →')}
                    </Link>
                    <Link href={`/${locale}/leaderboard`} onClick={() => setGamesOpen(false)}
                      style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 14px 8px 10px', borderRadius: '10px', backgroundColor: '#FEF3C7', border: '1px solid rgba(146,64,14,0.15)', textDecoration: 'none', transition: 'background-color 0.12s ease' }}
                      onMouseEnter={e => e.currentTarget.style.backgroundColor = '#FDE68A'}
                      onMouseLeave={e => e.currentTarget.style.backgroundColor = '#FEF3C7'}>
                      <span style={{ width: '30px', height: '30px', borderRadius: '8px', backgroundColor: '#F4B400', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <GameIcon name="trophy" size={17} color="#0E1726" />
                      </span>
                      <span style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '13px', fontWeight: 800, color: '#0E1726' }}>{t('Leaderboard', 'Classement')}</span>
                        <span style={{ fontSize: '11px', color: '#7A4B00' }}>{t('Scores from every game', 'Scores de tous les jeux')}</span>
                      </span>
                    </Link>
                  </div>
                </DropdownPanel>
              )}
            </div>

            <Link href={`/${locale}/blog`} style={navLinkStyle(isActive(`/${locale}/blog`))}>{t('Blog', 'Blog')}</Link>
            <Link href={`/${locale}/true-size`} style={navLinkStyle(isActive(`/${locale}/true-size`))}>{t('Map', 'Carte')}</Link>
            <Link href={`/${locale}/forum`} style={navLinkStyle(isActive(`/${locale}/forum`))}>{t('Forum', 'Forum')}</Link>
          </nav>

          {/* ── Right side ── */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>

            {/* Global search (desktop input / mobile icon+overlay) */}
            <GlobalSearch />

            {/* Submit button */}
            <button
              onClick={openSubmit}
              style={{ fontSize: '13px', fontWeight: '700', color: '#3A2A05', background: '#F4B400', border: 'none', borderRadius: '10px', padding: '7px 14px', cursor: 'pointer', whiteSpace: 'nowrap', transition: 'background 0.15s' }}
              className="submit-btn desktop-right"
              onMouseEnter={e => e.currentTarget.style.background = '#E0A400'}
              onMouseLeave={e => e.currentTarget.style.background = '#F4B400'}>
              {t('Suggest flag', 'Proposer drapeau')}
            </button>

            {/* Séparateur avant la zone compte (desktop) */}
            <div className="desktop-right" style={{ width: '1px', height: '26px', background: 'rgba(255,255,255,0.16)', flexShrink: 0 }} />

            {/* Auth / avatar */}
            <div className="desktop-right" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {user ? (
                <div ref={avatarRef} style={{ position: 'relative' }}>
                  <button onClick={() => setAvatarOpen(o => !o)} aria-label={t('Account menu', 'Menu du compte')}
                    style={{ padding: 0, background: 'none', border: 'none', cursor: 'pointer', display: 'flex' }}>
                    <UserAvatar src={myAvatar || user.user_metadata?.avatar_url} name={user.email} country={myFlag} size={36} ring />
                  </button>
                  {avatarOpen && (
                    <div style={{ position: 'absolute', top: 'calc(100% + 10px)', right: 0, backgroundColor: '#FFFFFF', borderRadius: '12px', boxShadow: '0 12px 36px rgba(0,0,0,0.16)', overflow: 'hidden', width: '180px', zIndex: 200 }}>
                      <Link href={`/${locale}/profile`} onClick={() => setAvatarOpen(false)}
                        style={{ display: 'block', padding: '12px 16px', fontSize: '13px', fontWeight: '600', color: '#0E1726', textDecoration: 'none', borderBottom: '1px solid #f0f0f0' }}
                        onMouseEnter={e => e.currentTarget.style.backgroundColor = '#f8f8f8'}
                        onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                        {t('My Profile', 'Mon profil')}
                      </Link>
                      {user.user_metadata?.is_admin && (
                        <Link href={`/${locale}/admin/submissions`} onClick={() => setAvatarOpen(false)}
                          style={{ display: 'block', padding: '12px 16px', fontSize: '13px', fontWeight: '600', color: '#0E1726', textDecoration: 'none', borderBottom: '1px solid #f0f0f0' }}
                          onMouseEnter={e => e.currentTarget.style.backgroundColor = '#f8f8f8'}
                          onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                          Admin
                        </Link>
                      )}
                      <button onClick={async () => { const s = createClient(); await s.auth.signOut(); setAvatarOpen(false); setUser(null) }}
                        style={{ display: 'block', width: '100%', textAlign: 'left', padding: '12px 16px', fontSize: '13px', fontWeight: '600', color: '#D62828', background: 'none', border: 'none', cursor: 'pointer' }}
                        onMouseEnter={e => e.currentTarget.style.backgroundColor = '#fef2f2'}
                        onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                        {t('Sign out', 'Se déconnecter')}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  
                  <Link href={`/${locale}/auth/login`}
                    style={{ fontSize: '14px', fontWeight: '600', color: '#FFFFFF', backgroundColor: '#0E1726', padding: '7px 16px', borderRadius: '8px', textDecoration: 'none' }}>
                    {t('Sign in', 'Connexion')}
                  </Link>
                </div>
              )}
            </div>

            {/* Burger */}
            <button onClick={() => menuOpen ? closeDrawer() : setMenuOpen(true)}
              style={{ display: 'none', background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: '#FFFFFF' }}
              className="burger-btn" aria-label="Menu">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                {menuOpen
                  ? <><line x1="5" y1="5" x2="19" y2="19"/><line x1="19" y1="5" x2="5" y2="19"/></>
                  : <><line x1="3" y1="7" x2="21" y2="7"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="17" x2="21" y2="17"/></>
                }
              </svg>
            </button>
          </div>
        </div>


        <style>{`
          header { overflow: visible; }
          @media (max-width: 768px) {
            .desktop-nav    { display: none !important; }
            .desktop-right  { display: none !important; }
            .burger-btn     { display: flex !important; }
            .logo-wordmark  { font-size: 30px !important; }
            .logo-img       { height: 34px !important; width: 34px !important; }
          }
        `}</style>
      </header>

        {/* ── Mobile drawer ── */}
        {menuOpen && (
          <>
            <div onClick={closeDrawer}
              style={{ position: 'fixed', inset: 0, top: '60px', backgroundColor: 'rgba(7,16,33,0.55)', backdropFilter: 'blur(3px)', WebkitBackdropFilter: 'blur(3px)', zIndex: 3000, opacity: drawerIn ? 1 : 0, transition: 'opacity 0.24s ease' }} />
            <div style={{ position: 'fixed', top: '60px', right: 0, bottom: 0, width: '86vw', maxWidth: '352px', backgroundColor: '#FFFFFF', zIndex: 3001, overflow: 'hidden', boxShadow: '-12px 0 40px rgba(0,0,0,0.3)', transform: drawerIn ? 'translateX(0)' : 'translateX(105%)', transition: 'transform 0.28s cubic-bezier(0.32, 0.72, 0, 1)' }}>

              {/* 3-panel horizontal track */}
              <div style={{ display: 'flex', width: '300%', height: '100%', transform: flagsPanel ? 'translateX(-33.3333%)' : gamesPanel ? 'translateX(-66.6666%)' : 'translateX(0)', transition: 'transform 0.3s cubic-bezier(0.32, 0.72, 0, 1)' }}>

                {/* ── Panel principal ── */}
                <div style={{ width: '33.3333%', height: '100%', overflowY: 'auto', flexShrink: 0, display: 'flex', flexDirection: 'column' }}>
                  <div style={{ padding: '14px 18px 24px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <div>
                      <button onClick={() => setFlagsPanel(true)}
                        style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '17px 2px', background: 'none', border: 'none', borderBottom: '1px solid #E3E7ED', cursor: 'pointer' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                          <span style={{ color: '#5B7BB5', display: 'flex' }}><IconFlags width={22} height={22} /></span>
                          <span style={{ fontSize: '16.5px', fontWeight: '600', color: '#0E1726', letterSpacing: '-0.1px' }}>{t('Flags', 'Drapeaux')}</span>
                        </span>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8A94A6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
                      </button>

                      <button onClick={() => setGamesPanel(true)}
                        style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '17px 2px', background: 'none', border: 'none', borderBottom: '1px solid #E3E7ED', cursor: 'pointer' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                          <span style={{ color: '#5B7BB5', display: 'flex' }}><IconGames width={22} height={22} /></span>
                          <span style={{ fontSize: '16.5px', fontWeight: '600', color: '#0E1726', letterSpacing: '-0.1px' }}>{t('Games', 'Jeux')}</span>
                        </span>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8A94A6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
                      </button>

                      <Link href={`/${locale}/blog`} onClick={closeDrawer}
                        style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '17px 2px', fontSize: '16.5px', color: '#0E1726', textDecoration: 'none', fontWeight: '600', borderBottom: '1px solid #E3E7ED', letterSpacing: '-0.1px' }}>
                        <span style={{ color: '#5B7BB5', display: 'flex' }}><IconBlog width={22} height={22} /></span>
                        {t('Blog', 'Blog')}
                      </Link>

                      <Link href={`/${locale}/true-size`} onClick={closeDrawer}
                        style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '17px 2px', fontSize: '16.5px', color: '#0E1726', textDecoration: 'none', fontWeight: '600', borderBottom: '1px solid #E3E7ED', letterSpacing: '-0.1px' }}>
                        <span style={{ color: '#5B7BB5', display: 'flex' }}><IconGlobe width={22} height={22} /></span>
                        {t('True Size Map', 'Carte Taille Réelle')}
                      </Link>

                      <Link href={`/${locale}/forum`} onClick={closeDrawer}
                        style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '17px 2px', fontSize: '16.5px', color: '#0E1726', textDecoration: 'none', fontWeight: '600', borderBottom: '1px solid #E3E7ED', letterSpacing: '-0.1px' }}>
                        <span style={{ color: '#5B7BB5', display: 'flex' }}><IconForum width={22} height={22} /></span>
                        {t('Forum', 'Forum')}
                      </Link>

                      <button onClick={openSubmit}
                        style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '14px', padding: '17px 2px', fontSize: '16.5px', color: '#0E1726', background: 'none', border: 'none', borderBottom: '1px solid #E3E7ED', fontWeight: '600', letterSpacing: '-0.1px', cursor: 'pointer', textAlign: 'left' }}>
                        <span style={{ color: '#5B7BB5', display: 'flex', fontSize: '22px', lineHeight: 1, width: '22px', justifyContent: 'center' }}>+</span>
                        {t('Suggest flag', 'Proposer drapeau')}
                      </button>
                    </div>

                    {/* Account card */}
                    <div style={{ marginTop: 'auto', paddingTop: '20px' }}>
                      <LangButtonsMobile locale={locale} pathname={pathname} router={router} closeDrawer={closeDrawer} />
                      {user ? (
                        <div style={{ border: '1.5px solid #E3E7ED', borderRadius: '14px', padding: '14px 16px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                            <UserAvatar src={myAvatar || user.user_metadata?.avatar_url} name={user.email} country={myFlag} size={38} />
                            <div style={{ minWidth: 0 }}>
                              <p style={{ margin: 0, fontSize: '13px', fontWeight: '700', color: '#0E1726', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {user.user_metadata?.username || user.email?.split('@')[0] || 'Player'}
                              </p>
                              <p style={{ margin: 0, fontSize: '11px', color: '#566173', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.email}</p>
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            <Link href={`/${locale}/profile`} onClick={closeDrawer}
                              style={{ flex: 1, padding: '9px', textAlign: 'center', borderRadius: '9px', border: '1.5px solid #E3E7ED', fontSize: '13px', fontWeight: '700', color: '#0E1726', textDecoration: 'none', backgroundColor: '#FFFFFF' }}>
                              {t('Profile', 'Profil')}
                            </Link>
                            <button onClick={async () => { const s = createClient(); await s.auth.signOut(); setUser(null); closeDrawer() }}
                              style={{ flex: 1, padding: '9px', borderRadius: '9px', border: '1.5px solid #E3E7ED', fontSize: '13px', fontWeight: '700', color: '#566173', backgroundColor: '#FFFFFF', cursor: 'pointer' }}>
                              {t('Sign out', 'Déconnexion')}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <Link href={`/${locale}/auth/login`} onClick={closeDrawer}
                            style={{ flex: 2, padding: '9px', textAlign: 'center', borderRadius: '10px', fontSize: '14px', fontWeight: '700', color: '#0E1726', backgroundColor: '#A9B4C6', textDecoration: 'none' }}>
                            {t('Sign in', 'Connexion')}
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* ── Sous-panneau Flags ── */}
                <div style={{ width: '33.3333%', height: '100%', overflowY: 'auto', flexShrink: 0 }}>
                  <div style={{ padding: '14px 18px 36px' }}>
                    <button onClick={() => setFlagsPanel(false)}
                      style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 2px 16px', background: 'none', border: 'none', cursor: 'pointer', width: '100%' }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5B7BB5" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
                      <span style={{ fontSize: '13px', fontWeight: '700', color: '#5B7BB5', textTransform: 'uppercase', letterSpacing: '0.6px' }}>{t('Flags', 'Drapeaux')}</span>
                    </button>
                    <div style={{ borderTop: '1px solid #E3E7ED' }}>
                      {FLAGS_MENU.map(item => (
                        <Link key={item.href} href={`/${locale}/${item.href}`} onClick={closeDrawer}
                          style={{ display: 'block', padding: '15px 2px', fontSize: '16px', fontWeight: '500', color: '#0E1726', textDecoration: 'none', borderBottom: '1px solid #E3E7ED' }}>
                          {t(item.en, item.fr)}
                        </Link>
                      ))}
                    </div>
                    <p style={{ margin: '22px 2px 6px', fontSize: '12px', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#566173' }}>{t('Themes', 'Thèmes')}</p>
                    <div style={{ borderTop: '1px solid #E3E7ED' }}>
                      {THEMES_MENU.map(item => (
                        <Link key={item.href} href={`/${locale}/${item.href}`} onClick={closeDrawer}
                          style={{ display: 'block', padding: '15px 2px', fontSize: '16px', fontWeight: '500', color: '#0E1726', textDecoration: 'none', borderBottom: '1px solid #E3E7ED' }}>
                          {t(item.en, item.fr)}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>

                {/* ── Sous-panneau Games ── */}
                <div style={{ width: '33.3333%', height: '100%', overflowY: 'auto', flexShrink: 0 }}>
                  <div style={{ padding: '14px 18px 36px' }}>
                    <button onClick={() => setGamesPanel(false)}
                      style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 2px 16px', background: 'none', border: 'none', cursor: 'pointer', width: '100%' }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5B7BB5" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
                      <span style={{ fontSize: '13px', fontWeight: '700', color: '#5B7BB5', textTransform: 'uppercase', letterSpacing: '0.6px' }}>{t('Games', 'Jeux')}</span>
                    </button>
                    <DailyChallengesEntry locale={locale} mobile onClick={() => { track('nav_click', { surface: 'mobile_drawer', link_id: 'games_today' }); closeDrawer() }} />
                    <div style={{ borderTop: '1px solid #E3E7ED' }}>
                      {VISIBLE_GAMES.map(game => (
                        <span key={game.key}
                          onClick={() => { if (!game.soon) { track('nav_click', { surface: 'mobile_drawer', link_id: 'games_' + String(game.key).replace(/-/g, '_') }); router.push(`/${locale}/games/${game.key}`); closeDrawer() } }}
                          style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 2px', minHeight: '56px', fontSize: '16px', fontWeight: '500', borderBottom: '1px solid #E3E7ED', cursor: game.soon ? 'default' : 'pointer', color: game.soon ? '#8A94A6' : '#0E1726' }}>
                          <GameArtMini game={game.key} width={52} height={36} locale={locale} />
                          {t(game.en, game.fr)}
                          {game.soon && <span style={{ fontSize: '10px', color: '#7A4B00', backgroundColor: '#fef3c7', padding: '1px 6px', borderRadius: '99px', fontWeight: '700' }}>{t('Soon', 'Bientôt')}</span>}
                        </span>
                      ))}
                    </div>
                    <Link href={`/${locale}/games`} onClick={closeDrawer}
                      style={{ display: 'inline-block', marginTop: '14px', fontSize: '13px', color: '#0E1726', textDecoration: 'none', fontWeight: '700' }}>
                      {t('View all games →', 'Voir tous les jeux →')}
                    </Link>
                    <Link href={`/${locale}/leaderboard`} onClick={closeDrawer}
                      style={{ marginTop: '18px', display: 'flex', alignItems: 'center', gap: '12px', minHeight: '60px', padding: '10px 14px 10px 10px', borderRadius: '12px', backgroundColor: '#FEF3C7', border: '1px solid rgba(146,64,14,0.15)', textDecoration: 'none' }}>
                      <span style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: '#F4B400', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <GameIcon name="trophy" size={20} color="#0E1726" />
                      </span>
                      <span style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '16px', fontWeight: 800, color: '#0E1726' }}>{t('Leaderboard', 'Classement')}</span>
                        <span style={{ fontSize: '12px', color: '#7A4B00' }}>{t('Scores from every game', 'Scores de tous les jeux')}</span>
                      </span>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#7A4B00" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6" /></svg>
                    </Link>
                  </div>
                </div>

              </div>
            </div>
          </>
        )}

      {/* Identifier un drapeau par photo (ouvert par l'événement kf:photo-id) */}
      <FlagPhotoIdentify />

      {/* Flag Submit Modal */}
      {submitOpen && (
        <FlagSubmitModal onClose={() => setSubmitOpen(false)} />
      )}
    </>
  )
}