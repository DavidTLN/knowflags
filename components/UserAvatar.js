'use client'

/*
 * UserAvatar — a member's round avatar with their flag in the bottom-right corner.
 * The flag is profiles.country (ISO code or image path of any flag), chosen on the profile page.
 * No flag chosen: the Knowflags logo sits in the corner instead.
 * Used in the header, profile, leaderboard and forum, so a member looks the same everywhere.
 */

export const flagUrl = (code, w = 80) => `https://flagcdn.com/w${w}/${code}.png`

// profiles.country holds either an ISO code (country flag on flagcdn) or the image
// path/URL of any other Knowflags flag (region, city, thematic, historical).
const ISO = /^[a-z]{2}(-[a-z]{3})?$/i
export const flagSrc = (ref, w = 80) => !ref ? null : ISO.test(ref) ? flagUrl(ref.toLowerCase(), w) : ref

export default function UserAvatar({ src, name, country, size = 36, ring = false, badge = true, style }) {
  const initial = (name || '?').trim().charAt(0).toUpperCase() || '?'
  const b = Math.max(14, Math.round(size * 0.44))     // corner badge size
  return (
    <span style={{ position: 'relative', display: 'inline-block', width: size, height: size, flexShrink: 0, ...style }}>
      <span style={{
        width: size, height: size, borderRadius: '50%', overflow: 'hidden',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        backgroundColor: '#A9B4C6',
        border: ring ? '2px solid rgba(158,183,229,0.4)' : 'none', boxSizing: 'border-box',
      }}>
        {src
          ? <img src={src} alt="" loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <span style={{ fontSize: Math.round(size * 0.4), fontWeight: 800, color: '#0E1726', lineHeight: 1 }}>{initial}</span>}
      </span>
      {badge && (
        <span aria-hidden="true" style={{
          position: 'absolute', right: -Math.round(b * 0.18), bottom: -Math.round(b * 0.12),
          width: b, height: b, borderRadius: '50%', overflow: 'hidden',
          backgroundColor: '#FFFFFF', border: '2px solid #FFFFFF', boxSizing: 'content-box',
          boxShadow: '0 1px 3px rgba(14,23,38,0.25)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {country
            ? <img src={flagSrc(country, b > 24 ? 80 : 40)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : <img src="/logo-square.svg" alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
        </span>
      )}
    </span>
  )
}
