'use client'

// components/thematic/ThematicDetailPage.js
//
// Detail page of a thematic flag, on the shared template: DetailHero, ChapterBar,
// full-width blocks. Blocks: about (description, colours), history, the story
// (fictional flags), classification, sources, more in the category.

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Footer from '@/components/Footer'
import ReportModal from '@/components/ReportModal'
import DetailHero from '@/components/detail/DetailHero'
import SubmittedBy from '@/components/detail/SubmittedBy'
import ChapterBar, { ChapterAnchor } from '@/components/detail/ChapterBar'
import GamesCTA from '@/components/detail/GamesCTA'
import FlagThumb, { FlagPlaceholder } from '@/components/thematic/FlagThumb'
import { CATEGORIES, MEDIA, ENTITIES, CANONICITY, STATUS, groupOfUmbrella, pick, subtypeLabel, flagHref } from '@/lib/thematicFlags'

const INK = '#0E1726', MUTED = '#566173', LINE = '#E3E7ED', SUNKEN = '#EEF1F5', BRAND = '#2448D8'

const COLOR_HEX = {
  red: '#D62828', blue: '#2448D8', green: '#12804A', yellow: '#F4C20D', white: '#FFFFFF', black: '#111111', orange: '#F28C28',
  purple: '#7C3AED', pink: '#F5A9B8', grey: '#9AA3AE', brown: '#8B5A2B',
}
const COLOR_NAME = {
  red: ['Red', 'Rouge'], blue: ['Blue', 'Bleu'], green: ['Green', 'Vert'], yellow: ['Yellow', 'Jaune'], white: ['White', 'Blanc'], black: ['Black', 'Noir'],
  orange: ['Orange', 'Orange'], purple: ['Purple', 'Violet'], pink: ['Pink', 'Rose'], grey: ['Grey', 'Gris'], brown: ['Brown', 'Brun'],
}

function Section({ title, subtitle, children }) {
  return (
    <section className="kf-block" style={{ backgroundColor: '#FFFFFF', border: `1px solid ${LINE}`, borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: INK }}>{title}</h2>
        {subtitle && <p style={{ margin: 0, fontSize: '14px', color: MUTED }}>{subtitle}</p>}
      </div>
      {children}
    </section>
  )
}

function Prose({ text }) {
  if (!text) return null
  return <p style={{ margin: 0, fontSize: '16px', lineHeight: 1.7, color: INK, maxWidth: '760px' }}>{text}</p>
}

export default function ThematicDetailPage({ row, related = [], locale }) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const [isMobile, setIsMobile] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  useEffect(() => {
    const on = () => setIsMobile(window.innerWidth < 768)
    on(); window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])

  const g = groupOfUmbrella(row.umbrella)
  const cat = CATEGORIES[row.category]
  const name = t(row.name_en, row.name_fr)
  const isFiction = row.reality === 'fictional'
  const L = (en, fr) => t(row[en], row[fr]) || row[en] || null
  const description = L('description_en', 'description_fr')
  const history = L('history_en', 'history_fr')
  const summary = L('summary_en', 'summary_fr')
  const variants = L('variants_en', 'variants_fr')
  const variantImages = Array.isArray(row.variant_images) ? row.variant_images.filter(v => v && v.src) : []
  const media = (row.fiction_media || []).map(m => pick(MEDIA[m], locale)).filter(Boolean)
  const sources = Array.isArray(row.sources) ? row.sources.filter(s => s && s.url) : []

  const facts = [
    row.adopted_year && { label: t('Adopted', 'Adoption'), value: <span style={{ fontFamily: 'var(--font-mono), ui-monospace, monospace' }}>{row.adopted_year}</span> },
    row.designer && { label: t('Designed by', 'Conçu par'), value: row.designer },
    row.founded_year && { label: t('Founded', 'Fondation'), value: <span style={{ fontFamily: 'var(--font-mono), ui-monospace, monospace' }}>{row.founded_year}</span> },
    row.member_count && { label: t('Members', 'Membres'), value: row.member_count },
    (row.headquarters_en || row.headquarters_fr) && { label: t('Headquarters', 'Siège'), value: L('headquarters_en', 'headquarters_fr') },
    isFiction && row.fiction_universe && { label: t('Universe', 'Univers'), value: (
      <Link prefetch={false} href={`/${locale}/flags/${g?.key}?category=fictional&franchise=${encodeURIComponent(row.fiction_universe)}`} style={{ color: BRAND, textDecoration: 'none' }}>{row.fiction_universe}</Link>
    ) },
    isFiction && media.length > 0 && { label: t('Source', 'Source'), value: media.join(' | ') },
    isFiction && row.first_appearance && { label: t('First appearance', 'Première apparition'), value: row.first_appearance },
    !isFiction && row.official_status && { label: t('Status', 'Statut'), value: pick(STATUS.official_status[row.official_status], locale) },
    !isFiction && row.geo_scope && { label: t('Scope', 'Portée'), value: pick(STATUS.geo_scope[row.geo_scope], locale) },
  ].filter(Boolean).slice(0, 6)

  const classification = [
    [t('Category', 'Catégorie'), t(cat?.en, cat?.fr)],
    [t('Type', 'Type'), subtypeLabel(row.category, row.subtype, locale)],
    [t('Period', 'Période'), pick(STATUS.temporal_status[row.temporal_status], locale)],
    [t('Adoption', 'Adoption'), pick(STATUS.adoption_status[row.adoption_status], locale)],
    [t('Status', 'Statut'), pick(STATUS.official_status[row.official_status], locale)],
    [t('Use', 'Usage'), (row.usage || []).map(u => pick(STATUS.usage[u], locale)).filter(Boolean).join(', ')],
    [t('Scope', 'Portée'), pick(STATUS.geo_scope[row.geo_scope], locale)],
    [t('Reality', 'Nature'), pick(STATUS.reality[row.reality], locale)],
    isFiction && [t('Represents', 'Représente'), pick(ENTITIES[row.fiction_entity], locale)],
    isFiction && [t('Canon', 'Canonicité'), pick(CANONICITY[row.canonicity], locale)],
  ].filter(x => x && x[1])

  const chapters = [
    { key: 'about', label: t('About', 'Présentation') },
    history && { key: 'history', label: isFiction ? t('Origin', 'Origine') : t('History', 'Histoire') },
    (variants || variantImages.length > 0) && { key: 'variants', label: t('Variants', 'Variantes') },
    { key: 'classification', label: t('Classification', 'Classification') },
    sources.length > 0 && { key: 'sources', label: t('Sources', 'Sources') },
    related.length > 0 && { key: 'more', label: t('More', 'Plus') },
  ].filter(Boolean)

  const flag = (
    <div style={{ position: 'relative', aspectRatio: '3 / 2', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {row.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={row.image_url} alt={t(`Flag: ${name}`, `Drapeau : ${name}`)}
          style={{ width: '82%', height: '82%', objectFit: 'contain', filter: 'drop-shadow(0 6px 18px rgba(14,23,38,0.18))' }} />
      ) : (
        <FlagPlaceholder size={64} label={isFiction ? t('Image not available yet', 'Image pas encore disponible') : t('Image coming soon', 'Image à venir')} />
      )}
      {/* Credit only where the licence requires it (CC BY, CC BY-SA, GPL…): public domain and CC0 images need none */}
      {row.image_url && row.image_credit && row.image_source_url && !/public domain|domaine public|\bcc0\b/i.test(row.image_credit) && (
        <a href={row.image_source_url} target="_blank" rel="noopener noreferrer"
          style={{ position: 'absolute', right: '10px', bottom: '8px', maxWidth: 'calc(100% - 20px)', padding: '3px 8px', borderRadius: '9999px', backgroundColor: 'rgba(255,255,255,0.85)', color: MUTED, fontSize: '11px', textDecoration: 'none', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {t('Image', 'Image')}: {row.image_credit}
        </a>
      )}
    </div>
  )

  return (
    <>
      <div style={{ backgroundColor: '#F6F7F9', minHeight: '100vh', fontFamily: 'var(--font-body, system-ui)' }}>
        <DetailHero
          isMobile={isMobile}
          breadcrumb={[
            { label: t('Flags', 'Drapeaux'), href: `/${locale}/countries` },
            { label: t(g?.en, g?.fr), href: `/${locale}/flags/${g?.key}` },
            { label: t(cat?.en, cat?.fr), href: `/${locale}/flags/${g?.key}?category=${row.category}` },
          ]}
          meta={isFiction ? [t('Fiction', 'Fiction'), media[0]] : [subtypeLabel(row.category, row.subtype, locale), pick(STATUS.official_status[row.official_status], locale)]}
          name={name}
          lead={summary}
          flag={flag}
          facts={facts}
          onReport={() => setReportOpen(true)}
          reportLabel={t('Report an issue', 'Signaler un problème')}
          credit={row.submission_id ? <SubmittedBy submissionId={row.submission_id} locale={locale} /> : null}
        />
        <ChapterBar chapters={chapters} title={name} flagSrc={row.image_url || null} page={`thematic_${row.category}`} />

        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: isMobile ? '16px 16px 40px' : '28px 24px 56px', display: 'flex', flexDirection: 'column', gap: isMobile ? '14px' : '20px' }}>
          <ChapterAnchor id="about">
            <Section title={isFiction ? t('In the story', 'Dans l’histoire') : t('About this flag', 'À propos de ce drapeau')}>
              <Prose text={description || summary} />
              {(row.colors || []).length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: MUTED }}>{t('Colours', 'Couleurs')}</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {row.colors.map(c => {
                      const d = (row.color_meanings || {})[c] || {}
                      const rgb = Array.isArray(d.rgb) ? d.rgb.join(', ') : null
                      return (
                        <span key={c} style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', minHeight: '44px', padding: '6px 14px 6px 8px', borderRadius: '12px', backgroundColor: SUNKEN, color: INK }}>
                          <span style={{ width: '28px', height: '28px', flexShrink: 0, borderRadius: '8px', backgroundColor: d.hex || COLOR_HEX[c] || '#CCCCCC', boxShadow: 'inset 0 0 0 1px rgba(14,23,38,0.15)' }} />
                          <span style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            <span style={{ fontSize: '13px', fontWeight: 600 }}>{pick(COLOR_NAME[c], locale) || c}</span>
                            {d.hex && (
                              <span style={{ fontSize: '11px', color: MUTED, fontVariantNumeric: 'tabular-nums' }}>
                                {[d.hex, rgb && `RGB ${rgb}`, d.pantone && `Pantone ${d.pantone}`].filter(Boolean).join(' | ')}
                              </span>
                            )}
                          </span>
                        </span>
                      )
                    })}
                  </div>
                  {Object.values(row.color_meanings || {}).some(d => d && d.pantone_approx) && (
                    <span style={{ fontSize: '12px', color: MUTED }}>
                      {t('Colours measured on the image. Pantone values are the nearest match, not an official specification.', 'Couleurs mesurées sur l’image. Les références Pantone sont la teinte la plus proche, pas une spécification officielle.')}
                    </span>
                  )}
                </div>
              )}
              {row.website_url && (
                <a href={row.website_url} target="_blank" rel="noopener noreferrer" style={{ color: BRAND, fontWeight: 600, fontSize: '14px', textDecoration: 'none' }}>{t('Official website', 'Site officiel')} ↗</a>
              )}
              {isFiction && (
                <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, color: MUTED }}>
                  {t('Fictional flags and emblems belong to their creators. Knowflags describes them for reference and only shows an image when a freely licensed version exists, usually a reconstruction shared on Wikimedia Commons.',
                     'Les drapeaux et emblèmes de fiction appartiennent à leurs créateurs. Knowflags les décrit à titre de référence et n’affiche une image que si une version sous licence libre existe, en général une reconstitution partagée sur Wikimedia Commons.')}
                </p>
              )}
            </Section>
          </ChapterAnchor>

          {history && (
            <ChapterAnchor id="history">
              <Section title={isFiction ? t('Origin', 'Origine') : (row.category === 'movements' || row.category === 'identity') ? t('History of the movement', 'Histoire du mouvement') : t('History', 'Histoire')}>
                <Prose text={history} />
              </Section>
            </ChapterAnchor>
          )}

          {(variants || variantImages.length > 0) && (
            <ChapterAnchor id="variants">
              <Section title={t('Variants', 'Variantes')} subtitle={t('Versions you may see elsewhere, and why they differ.', 'Les versions que l’on peut croiser ailleurs, et pourquoi elles diffèrent.')}>
                {variantImages.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(auto-fill, minmax(220px, 260px))', gap: isMobile ? '10px' : '14px' }}>
                    {variantImages.map(v => (
                      <figure key={v.src} style={{ margin: 0, border: `1px solid ${LINE}`, borderRadius: '12px', overflow: 'hidden', backgroundColor: '#FFFFFF' }}>
                        <FlagThumb src={v.src} alt={t(v.label_en, v.label_fr) || name} pad="10%" />
                        <figcaption style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <span style={{ fontFamily: 'var(--font-mono), ui-monospace, monospace', fontSize: '14px', fontWeight: 700, color: INK }}>{t(v.label_en, v.label_fr)}</span>
                          {(v.note_en || v.note_fr) && <span style={{ fontSize: '12px', lineHeight: 1.45, color: MUTED }}>{t(v.note_en, v.note_fr)}</span>}
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                )}
                <Prose text={variants} />
              </Section>
            </ChapterAnchor>
          )}

          <ChapterAnchor id="classification">
            <Section title={t('Classification', 'Classification')} subtitle={t('How this flag is filed on Knowflags.', 'Comment ce drapeau est classé sur Knowflags.')}>
              <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: `repeat(${isMobile ? 2 : 4}, minmax(0, 1fr))`, gap: '1px', backgroundColor: LINE, border: `1px solid ${LINE}`, borderRadius: '12px', overflow: 'hidden' }}>
                {classification.map(([k, v]) => (
                  <div key={k} style={{ backgroundColor: '#FFFFFF', padding: '12px 14px', minWidth: 0 }}>
                    <dt style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: MUTED }}>{k}</dt>
                    <dd style={{ margin: '2px 0 0', fontSize: '14px', fontWeight: 700, color: INK }}>{v}</dd>
                  </div>
                ))}
                {Array.from({ length: (isMobile ? 2 : 4) - (classification.length % (isMobile ? 2 : 4) || (isMobile ? 2 : 4)) }, (_, i) => <div key={'p' + i} style={{ backgroundColor: '#FFFFFF' }} />)}
              </dl>
            </Section>
          </ChapterAnchor>

          {sources.length > 0 && (
            <ChapterAnchor id="sources">
              <Section title={t('Sources', 'Sources')}>
                <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {sources.map(s => (
                    <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" style={{ color: BRAND, fontWeight: 600, fontSize: '14px', textDecoration: 'none' }}>{s.label || s.url} ↗</a></li>
                  ))}
                </ul>
              </Section>
            </ChapterAnchor>
          )}

          <GamesCTA locale={locale} isMobile={isMobile} />

          {related.length > 0 && (
            <ChapterAnchor id="more">
              <Section title={t(`More: ${cat?.en}`, `Autres drapeaux : ${cat?.fr}`)}>
                <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(auto-fill, minmax(170px, 1fr))', gap: isMobile ? '10px' : '12px' }}>
                  {related.map(r => (
                    <Link prefetch={false} key={r.slug} href={flagHref(locale, r)} className="kf-rel-card"
                      style={{ textDecoration: 'none', display: 'flex', flexDirection: 'column', backgroundColor: '#FFFFFF', borderRadius: '12px', overflow: 'hidden', border: `1px solid ${LINE}`, color: INK }}>
                      <FlagThumb src={r.image_url} alt={t(r.name_en, r.name_fr)} />
                      <span style={{ padding: '8px 10px', fontSize: '13px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t(r.name_en, r.name_fr)}</span>
                    </Link>
                  ))}
                </div>
              </Section>
            </ChapterAnchor>
          )}
        </div>
      </div>
      <style>{`.kf-block{padding:24px}@media (max-width:767px){.kf-block{padding:18px}}.kf-rel-card{transition:transform .15s ease,box-shadow .15s ease}.kf-rel-card:hover{transform:translateY(-3px);box-shadow:0 8px 20px rgba(14,23,38,0.10)}`}</style>
      <Footer />
      {reportOpen && <ReportModal countryCode={row.slug} countryName={name} pageType="thematic" onClose={() => setReportOpen(false)} />}
    </>
  )
}
