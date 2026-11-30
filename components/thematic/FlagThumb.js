// components/thematic/FlagThumb.js
//
// Flag image in a sunken 3:2 well, or a neutral placeholder when the flag has
// no image yet (fictional designs belong to their creators and are only shown
// once a free or licensed image is added).

const SUNKEN = '#EEF1F5'

export function FlagPlaceholder({ size = 44, label }) {
  return (
    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', color: '#8A94A6' }}>
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 21V4" /><path d="M5 4h11l-2 4 2 4H5" />
      </svg>
      {label && <span style={{ fontSize: '12px', fontWeight: 600 }}>{label}</span>}
    </span>
  )
}

export default function FlagThumb({ src, alt, ratio = '3 / 2', pad = '12%' }) {
  return (
    <span style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', aspectRatio: ratio, backgroundColor: SUNKEN }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" decoding="async"
          style={{ position: 'absolute', inset: pad, width: `calc(100% - 2 * ${pad})`, height: `calc(100% - 2 * ${pad})`, objectFit: 'contain', filter: 'drop-shadow(0 2px 6px rgba(14,23,38,0.18))' }} />
      ) : <FlagPlaceholder />}
    </span>
  )
}
