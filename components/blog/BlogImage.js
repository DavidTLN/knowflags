'use client'

/*
 * BlogImage — displays a Contentful blog image.
 *
 * Blog illustrations are drawn on a transparent background (packshot style).
 * The background is painted here, by the site, with the CSS variable
 * --blog-figure-bg (app/globals.css). Change that variable and every blog
 * image (covers, cards, in-article figures) follows, with no image to redo.
 *
 * Transparent formats (SVG, PNG, GIF, WebP) → framed: background + padding, contain.
 * Photos (JPEG) → unchanged: full bleed, cover.
 */

const TRANSPARENT_TYPES = ['image/svg+xml', 'image/png', 'image/gif', 'image/webp']

export function isFramed(type, src = '') {
  if (type) return TRANSPARENT_TYPES.includes(type)
  return /\.(svg|png|gif|webp)(\?|$)/i.test(src)
}

/**
 * @param {string}  src
 * @param {string}  alt
 * @param {string}  [type]  Contentful file.contentType
 * @param {boolean} [fill]  fill a parent that already sets the size (cards); otherwise natural height
 * @param {boolean} [zoom]  hover zoom state for cards
 * @param {string}  [maxHeight]  photos only (article cover)
 */
export default function BlogImage({ src, alt = '', type, fill = false, zoom = false, maxHeight }) {
  const framed = isFramed(type, src)
  const zoomStyle = { transition: 'transform 0.4s ease', transform: zoom ? 'scale(1.04)' : 'scale(1)' }

  if (!framed) {
    return (
      <img src={src} alt={alt} loading="lazy" decoding="async"
        style={{
          width: '100%', display: 'block', objectFit: 'cover',
          ...(fill ? { height: '100%' } : maxHeight ? { maxHeight } : {}),
          ...zoomStyle,
        }} />
    )
  }

  return (
    <div style={{
      width: '100%',
      ...(fill ? { height: '100%' } : {}),
      backgroundColor: 'var(--blog-figure-bg)',
      padding: fill ? 'var(--blog-figure-pad-card)' : 'var(--blog-figure-pad)',
      boxSizing: 'border-box',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <img src={src} alt={alt} loading="lazy" decoding="async"
        style={{
          width: '100%', height: fill ? '100%' : 'auto', display: 'block',
          objectFit: 'contain',
          ...zoomStyle,
        }} />
    </div>
  )
}
