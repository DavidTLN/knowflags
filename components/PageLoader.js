'use client'

/**
 * PageLoader — Knowflags loading screen ("Gust and jokes")
 *
 * The new logo (blue tile, white disc, coral flag): gusts of wind cross the
 * tile and the flag snaps, while a caption rotates every 2.5 s. The first
 * caption is the `label` prop when given, then a few light jokes.
 * Respects prefers-reduced-motion (logo still, first caption only).
 *
 * USAGE :
 *   if (loading) return <PageLoader />
 *   if (loading) return <PageLoader label={t('Loading...', 'Chargement...')} />
 *   <PageLoader inline />   // inside a block: small logo + caption, no wordmark
 */

import { useLocale } from 'next-intl'

const FLAG = 'M919.569641,333.453369 C914.397095,351.086304 903.070251,364.111542 890.803528,376.510895 C886.850769,380.506409 882.935120,384.538544 878.893921,388.664795 C898.182068,400.041077 955.255432,386.079742 977.880676,355.020935 C977.255737,362.478973 976.870850,369.966583 975.956055,377.388916 C974.028931,393.025787 970.063354,408.103394 962.537354,422.075745 C949.074951,447.069305 927.513733,460.212708 899.971985,464.022858 C871.318970,467.986725 843.741882,462.040894 816.208130,454.700958 C795.674255,449.227020 774.850098,444.685699 753.955505,440.803802 C746.314880,439.384247 737.921997,440.100098 730.181091,441.522400 C712.675598,444.738800 702.740906,456.783905 697.101746,472.877411 C691.195618,489.732849 689.756653,507.310852 689.015503,524.981873 C688.949463,526.555115 689.006714,528.133484 688.171448,529.905945 C685.607361,525.508118 683.029602,521.118103 680.481262,516.711182 C656.645325,475.489227 632.780762,434.283752 609.066406,392.991943 C607.661011,390.544891 606.821777,387.397125 606.826416,384.577271 C606.854980,367.201416 608.354126,349.961456 613.685486,333.300110 C622.400146,306.065674 640.833069,294.498657 669.264221,297.464508 C696.953064,300.352844 723.213806,309.011932 749.808350,316.404938 C773.695251,323.045288 797.512756,330.174500 822.346924,332.358246 C847.614136,334.580139 870.175354,329.241425 885.936768,307.214600 C894.084229,295.828522 898.985413,282.935577 902.827820,269.591461 C903.321838,267.875854 903.807068,266.157745 904.636536,263.247284 C918.311768,285.440002 926.349609,307.633118 919.569641,333.453369 z'
const POLE = 'M688.648621,579.399902 C650.716675,513.726624 613.002502,448.350220 575.154541,383.051331 C574.182678,381.374634 571.900391,379.913666 569.961609,379.433960 C560.907104,377.193695 555.725586,369.531677 557.767212,360.813171 C559.734009,352.414215 568.260559,347.296112 576.502075,349.567474 C585.007629,351.911621 589.805237,360.521729 586.877563,369.128326 C585.887024,372.040100 586.336426,373.969025 587.761108,376.435303 C658.027771,498.073822 728.190491,619.772400 798.571411,741.344666 C801.802185,746.925171 801.507812,752.334412 801.456299,758.668152 C795.079834,756.218079 789.455688,754.519165 785.648315,747.836060 C753.637085,691.647644 721.175171,635.715881 688.648621,579.399902 z'

const JOKES = [
  ['Counting the stars on Old Glory...', 'On compte les étoiles de la bannière étoilée...'],
  ['Ironing out the creases...', 'On défroisse les drapeaux...'],
  ['Asking Nepal why it is not a rectangle...', 'On demande au Népal pourquoi il n’est pas rectangulaire...'],
]

const CSS = `
.kfl-wind{animation:kfl-gust 1.6s cubic-bezier(.4,0,.2,1) infinite;opacity:0}
.kfl-flag{transform-box:fill-box;transform-origin:0% 55%;animation:kfl-snap 1.6s ease-in-out infinite}
.kfl-tile{animation:kfl-in .45s cubic-bezier(.34,1.56,.64,1) both}
.kfl-roll{animation:kfl-roll 10s cubic-bezier(.7,0,.3,1) infinite}
@keyframes kfl-in{from{transform:scale(.7);opacity:0}to{transform:scale(1);opacity:1}}
@keyframes kfl-gust{0%{transform:translateX(-160px);opacity:0}20%{opacity:1}60%{transform:translateX(720px);opacity:0}100%{transform:translateX(720px);opacity:0}}
@keyframes kfl-snap{0%,100%{transform:skewY(-4deg) scaleX(.94)}25%{transform:skewY(8deg) scaleX(1.08)}35%{transform:skewY(-8deg) scaleX(1.06)}45%{transform:skewY(6deg) scaleX(1.05)}70%{transform:skewY(-3deg) scaleX(.96)}}
@keyframes kfl-roll{0%,20%{transform:translateY(0)}25%,45%{transform:translateY(-20px)}50%,70%{transform:translateY(-40px)}75%,95%{transform:translateY(-60px)}100%{transform:translateY(-80px)}}
@media (prefers-reduced-motion: reduce){.kfl-wind,.kfl-flag,.kfl-tile,.kfl-roll{animation:none}.kfl-wind{opacity:0}}
`

const WIND = [[300, 300, 220, 0], [330, 640, 180, 0.25], [280, 470, 140, 0.5]]

export function LogoGust({ size = 120 }) {
  return (
    <svg className="kfl-tile" width={size} height={size} viewBox="248 0 992 992" aria-hidden="true" style={{ display: 'block', overflow: 'visible', flexShrink: 0 }}>
      <defs><clipPath id="kfl-clip"><rect x="248" y="0" width="992" height="992" rx="200" /></clipPath></defs>
      <rect x="248" y="0" width="992" height="992" rx="200" fill="#3360B1" />
      <circle cx="757.5" cy="497" r="354" fill="#FFFFFF" />
      <path d={POLE} fill="#0E1726" />
      <path className="kfl-flag" d={FLAG} fill="#E67365" />
      <g clipPath="url(#kfl-clip)">
        {WIND.map(([x, y, l, d]) => (
          <path key={y} className="kfl-wind" style={{ animationDelay: `${d}s` }} d={`M${x} ${y} h${l}`} stroke="#A9C0EC" strokeOpacity=".9" strokeWidth="30" strokeLinecap="round" fill="none" />
        ))}
      </g>
    </svg>
  )
}

function useSafeLocale() {
  try { return useLocale() } catch { return 'en' }
}

export default function PageLoader({ label, inline = false }) {
  const locale = useSafeLocale()
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const first = label || t('Unfurling flags...', 'On déroule les drapeaux...')
  const captions = [first, ...JOKES.map(([en, fr]) => t(en, fr)), first]

  const wrapper = inline
    ? { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', padding: '48px 24px', minHeight: '200px' }
    : { position: 'fixed', inset: 0, backgroundColor: '#FFFFFF', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '18px', zIndex: 9999 }

  return (
    <div style={wrapper} role="status" aria-live="polite" aria-label={first}>
      <style>{CSS}</style>
      <LogoGust size={inline ? 44 : 120} />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
        {!inline && (
          <span style={{ fontFamily: 'var(--font-display), Inter, sans-serif', fontSize: '20px', fontWeight: 800, letterSpacing: '-0.02em', color: '#0E1726' }}>
            Knowflags
          </span>
        )}
        <span aria-hidden="true" style={{ height: '20px', overflow: 'hidden', display: 'block', fontSize: '13px', fontWeight: 500, lineHeight: '20px', color: '#566173', textAlign: 'center' }}>
          <span className="kfl-roll" style={{ display: 'block' }}>
            {captions.map((c, i) => <span key={i} style={{ display: 'block', height: '20px', whiteSpace: 'nowrap' }}>{c}</span>)}
          </span>
        </span>
      </div>
    </div>
  )
}
