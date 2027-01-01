'use client'

// Profil public d'un membre (/members/[username]) : temps forts, drapeaux ajoutés,
// meilleurs scores, badges et forum. Données : fonction public_member_profile().

import Link from 'next/link'
import { useEffect, useState } from 'react'
import UserAvatar from '@/components/UserAvatar'
import GameIcon from '@/components/games/GameIcon'
import { BADGES } from '@/lib/badges'

const C = {
  ink: '#0E1726', muted: '#566173', light: '#8A94A6', line: '#E3E7ED', canvas: '#F6F7F9',
  sunken: '#EEF1F5', surface: '#FFFFFF', blue: '#2448D8', gold: '#F4B400', goldLight: '#FEF3C7', goldDark: '#7A4B00',
  green: '#12804A', red: '#D62828',
}

const GAMES = {
  'flag-reveal': ['Reveal the flag', 'Révèle le drapeau', 'grid'], 'flag-quiz': ['Flag Quiz', 'Quiz Drapeaux', 'list'],
  'capital-city': ['Capital City', 'Capitale', 'building'], 'flag-drawing': ['Flag Draw', 'Dessin de drapeaux', 'brush'],
  camembert: ['The Camembert Game', 'Le jeu du camembert', 'pie'], flagcross: ['Flag Cross', 'Flag Cross', 'grid'],
  'flag-ranker': ['Flag Rank', 'Flag Rank', 'list'], 'flag-clue': ['Flag Clue', 'Flag Clue', 'target'],
  'flag-locator': ['Flag Locator', 'Flag Locator', 'globe'], 'past-flag': ['Past Flag', 'Past Flag', 'history'],
}
const TYPE = {
  country: ['Country', 'Pays'], region: ['Region', 'Région'], city: ['City', 'Ville'], historic: ['Former flag', 'Ancien drapeau'],
  thematic: ['Themed flag', 'Drapeau thématique'], organisation: ['Organisation', 'Organisation'],
}

function useIsMobile() {
  const [m, setM] = useState(false)
  useEffect(() => {
    const f = () => setM(window.innerWidth < 768)
    f(); window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  return m
}

const Section = ({ title, children, right }) => (
  <section style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px' }}>
      <h2 style={{ margin: 0, fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: '22px', fontWeight: 700, letterSpacing: '-0.015em', color: C.ink }}>{title}</h2>
      {right}
    </div>
    {children}
  </section>
)

const Empty = ({ text }) => (
  <div style={{ backgroundColor: C.surface, border: `1px solid ${C.line}`, borderRadius: '12px', padding: '28px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', color: C.muted, fontSize: '14px', textAlign: 'center' }}>
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={C.light} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 22V4M4 4h13l-2 4 2 4H4" /></svg>
    {text}
  </div>
)

export default function MemberProfile({ member, locale }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const isMobile = useIsMobile()
  const n = member.counts || {}
  const date = (d, opts = { day: 'numeric', month: 'long', year: 'numeric' }) => d ? new Date(d).toLocaleDateString(locale === 'fr' ? 'fr-CH' : 'en-GB', opts) : ''
  const role = member.is_admin || member.forum_role === 'admin' ? t('Admin', 'Admin') : member.forum_role === 'moderator' ? t('Moderator', 'Modérateur') : t('Member', 'Membre')

  const agg = {
    total_games: n.games_played || 0, best_streak: n.best_streak || 0, mastered: n.flags_found || 0, used_both_locales: false,
    best_drawing: n.best_drawing || 0, games_per_type: n.games_types || 0, submitted: n.submitted || 0, accepted: n.accepted || 0,
  }
  const badges = BADGES.filter(b => b.condition(agg))

  const highlights = [
    ['check', n.accepted || 0, t('flags accepted', 'drapeaux acceptés')],
    ['upload', n.submitted || 0, t('flags suggested', 'drapeaux proposés')],
    ['shield', n.reports || 0, t('issues reported', 'problèmes signalés')],
    ['message', (n.topics || 0) + (n.replies || 0), t('forum posts', 'messages sur le forum')],
    ['target', n.games_played || 0, t('games played', 'parties jouées')],
    ['flame', n.best_streak || 0, t('best streak', 'meilleure série')],
  ]

  const card = { backgroundColor: C.surface, border: `1px solid ${C.line}`, borderRadius: '12px' }

  return (
    <div style={{ backgroundColor: C.canvas, minHeight: '100vh', fontFamily: 'var(--font-body), Inter, sans-serif' }}>
      <style>{`
        .kfm-hl{grid-template-columns:repeat(3,minmax(0,1fr))}
        .kfm-flags{grid-template-columns:repeat(4,minmax(0,1fr))}
        .kfm-two{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:24px}
        @media (max-width:767px){
          .kfm-hl{grid-template-columns:repeat(2,minmax(0,1fr))}
          .kfm-flags{grid-template-columns:repeat(2,minmax(0,1fr))}
          .kfm-two{grid-template-columns:minmax(0,1fr);gap:28px}
        }
      `}</style>
      {/* Bandeau */}
      <div style={{ backgroundColor: C.ink, color: '#FFFFFF' }}>
        <div style={{ maxWidth: '1040px', margin: '0 auto', padding: isMobile ? '24px 16px 28px' : '36px 24px 40px' }}>
          <nav style={{ display: 'flex', gap: '8px', fontSize: '13px', color: 'rgba(255,255,255,0.55)', marginBottom: '18px' }}>
            <Link prefetch={false} href={`/${locale}/leaderboard`} style={{ color: 'rgba(255,255,255,0.55)', textDecoration: 'none' }}>{t('Community', 'Communauté')}</Link>
            <span aria-hidden="true">/</span><span style={{ color: '#C9D1DE' }}>{member.username}</span>
          </nav>
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}>
            <UserAvatar src={member.avatar_url} name={member.username} country={member.country} size={isMobile ? 64 : 80} />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <h1 style={{ margin: 0, fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: isMobile ? '28px' : '36px', fontWeight: 800, letterSpacing: '-0.025em', color: '#FFFFFF' }}>{member.username}</h1>
                <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', backgroundColor: 'rgba(255,255,255,0.14)', color: '#FFFFFF', padding: '4px 10px', borderRadius: '9999px' }}>{role}</span>
              </div>
              <p style={{ margin: '6px 0 0', fontSize: '14px', color: 'rgba(255,255,255,0.65)' }}>
                {t('Member since', 'Membre depuis')} {date(member.joined_at, { month: 'long', year: 'numeric' })}
                {badges.length > 0 && ` | ${badges.length} ${t(badges.length > 1 ? 'badges' : 'badge', badges.length > 1 ? 'badges' : 'badge')}`}
              </p>
              {member.bio && <p style={{ margin: '10px 0 0', fontSize: '15px', lineHeight: 1.6, color: 'rgba(255,255,255,0.85)', maxWidth: '620px' }}>{member.bio}</p>}
            </div>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: '1040px', margin: '0 auto', padding: isMobile ? '18px 16px 56px' : '28px 24px 72px', display: 'flex', flexDirection: 'column', gap: isMobile ? '28px' : '36px' }}>
        {/* Temps forts */}
        <div className="kfm-hl" style={{ display: 'grid', gap: '10px' }}>
          {highlights.map(([icon, value, label]) => (
            <div key={label} style={{ ...card, padding: isMobile ? '12px' : '16px', display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
              <span style={{ width: 40, height: 40, borderRadius: 11, backgroundColor: C.sunken, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <GameIcon name={icon} size={20} color={C.ink} />
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontFamily: 'var(--font-mono), ui-monospace, monospace', fontSize: isMobile ? '20px' : '24px', fontWeight: 700, color: C.ink, lineHeight: 1.1 }}>{Number(value).toLocaleString(locale === 'fr' ? 'fr-CH' : 'en-GB')}</div>
                <div style={{ fontSize: '12px', color: C.muted, marginTop: '2px' }}>{label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Drapeaux ajoutés */}
        <Section title={t('Flags added to Knowflags', 'Drapeaux ajoutés à Knowflags')}>
          {(member.flags || []).length === 0
            ? <Empty text={t('No flag accepted yet.', 'Pas encore de drapeau accepté.')} />
            : (
              <div className="kfm-flags" style={{ display: 'grid', gap: '10px' }}>
                {member.flags.map(f => {
                  const name = t(f.label_en, f.label_fr)
                  const inner = (
                    <>
                      <div style={{ aspectRatio: '3 / 2', backgroundColor: C.sunken, borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                        {f.image
                          ? <img src={f.image} alt="" loading="lazy" style={{ maxWidth: '88%', maxHeight: '82%', objectFit: 'contain', boxShadow: '0 0 0 1px rgba(14,23,38,0.1)' }} />
                          : <GameIcon name="flag" size={28} color={C.light} />}
                      </div>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: C.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</div>
                      <div style={{ fontSize: '12px', color: C.muted }}>{t(...(TYPE[f.flag_type] || ['Flag', 'Drapeau']))}{f.accepted_at ? ` | ${date(f.accepted_at, { month: 'short', year: 'numeric' })}` : ''}</div>
                    </>
                  )
                  const style = { ...card, padding: '10px', display: 'flex', flexDirection: 'column', gap: '6px', textDecoration: 'none', minWidth: 0 }
                  return f.path
                    ? <Link prefetch={false} key={f.id} href={`/${locale}${f.path}`} style={style}>{inner}</Link>
                    : <div key={f.id} style={style}>{inner}</div>
                })}
              </div>
            )}
        </Section>

        <div className="kfm-two" style={{ display: 'grid', alignItems: 'start' }}>
          {/* Meilleurs scores */}
          <Section title={t('Best scores', 'Meilleurs scores')}>
            {(member.scores || []).length === 0
              ? <Empty text={t('No game played yet.', 'Pas encore de partie jouée.')} />
              : (
                <div style={{ ...card, overflow: 'hidden' }}>
                  {member.scores.map((s, i) => {
                    const g = GAMES[s.game] || [s.game, s.game, 'target']
                    return (
                      <div key={s.game} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px', borderTop: i ? `1px solid ${C.line}` : 'none' }}>
                        <GameIcon name={g[2]} size={18} color={C.muted} />
                        <span style={{ flex: 1, minWidth: 0, fontSize: '14px', fontWeight: 600, color: C.ink }}>{t(g[0], g[1])}</span>
                        <span style={{ fontSize: '12px', color: C.muted }}>{s.played} {t(s.played > 1 ? 'games' : 'game', s.played > 1 ? 'parties' : 'partie')}</span>
                        <span style={{ fontFamily: 'var(--font-mono), ui-monospace, monospace', fontSize: '15px', fontWeight: 700, color: C.ink, minWidth: '64px', textAlign: 'right' }}>{Number(s.best).toLocaleString(locale === 'fr' ? 'fr-CH' : 'en-GB')}</span>
                      </div>
                    )
                  })}
                </div>
              )}
          </Section>

          {/* Badges */}
          <Section title={t('Badges', 'Badges')}>
            {badges.length === 0 && (member.forum_badges || []).length === 0
              ? <Empty text={t('No badge yet.', 'Pas encore de badge.')} />
              : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {badges.map(b => (
                    <div key={b.id} style={{ ...card, padding: '10px 12px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: C.goldLight, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <GameIcon name={b.icon} size={18} color={C.goldDark} />
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '14px', fontWeight: 700, color: C.ink }}>{t(b.en, b.fr)}</div>
                        <div style={{ fontSize: '12px', color: C.muted }}>{t(b.en_d, b.fr_d)}</div>
                      </div>
                    </div>
                  ))}
                  {(member.forum_badges || []).length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: badges.length ? '4px' : 0 }}>
                      {member.forum_badges.map(b => (
                        <span key={b.slug} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', ...card, borderRadius: '9999px', padding: '7px 14px', fontSize: '13px', fontWeight: 700, color: C.ink }}>
                          <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: b.color || C.blue }} />
                          {t(b.name_en, b.name_fr)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
          </Section>
        </div>

        {/* Forum */}
        <Section title={t('On the forum', 'Sur le forum')}
          right={<span style={{ fontSize: '13px', color: C.muted }}>{n.topics || 0} {t('topics', 'sujets')} | {n.replies || 0} {t('replies', 'réponses')}</span>}>
          {(member.topics || []).length === 0
            ? <Empty text={t('No topic started yet.', 'Aucun sujet créé pour le moment.')} />
            : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {member.topics.map(tp => (
                  <Link prefetch={false} key={tp.id} href={`/${locale}/forum/${tp.cat_slug}/${tp.slug}`} style={{ ...card, padding: '12px 14px', textDecoration: 'none', display: 'block' }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: C.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tp.title}</div>
                    <div style={{ fontSize: '12px', color: C.muted, marginTop: '2px' }}>
                      {tp.cat_slug ? `${t(tp.cat_en, tp.cat_fr)} | ` : ''}{date(tp.created_at)} | {tp.reply_count || 0} {t('replies', 'réponses')}
                    </div>
                  </Link>
                ))}
              </div>
            )}
        </Section>
      </div>
    </div>
  )
}
