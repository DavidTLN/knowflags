// DESTINATION: app/api/review-submission/route.js
//
// Acceptation ou refus d'une soumission de drapeau par un admin.
// Toutes les ecritures passent par la session de l'admin : les politiques RLS
// "Admins can insert/update ..." (migration flag_submit_admin_write_policies) les autorisent.
// Les codes ISO sont toujours stockes en minuscules.

import { createAuthClient as createClient } from '@/lib/supabase-server-auth'
import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'

const SITE = 'https://knowflags.com'

const UMBRELLA_OF = {
  movements: 'identity', identity: 'identity', religious: 'identity',
  international: 'institutions', governmental: 'institutions', sports: 'institutions',
  functional: 'special', ceremonial: 'special', fictional: 'fictional',
}

// Leve une erreur lisible si une ecriture Supabase echoue (avant, les erreurs etaient ignorees).
function check(result, what) {
  if (result?.error) throw new Error(`${what}: ${result.error.message}`)
  return result
}

async function ensureCountry(supabase, iso, meta) {
  if (!iso) return
  const { data: existing } = await supabase.from('countries').select('iso_code').eq('iso_code', iso).maybeSingle()
  if (existing) return
  check(await supabase.from('countries').insert({
    iso_code: iso,
    name_en:  meta.name_en || iso.toUpperCase(),
    name_fr:  meta.name_fr || meta.name_en || iso.toUpperCase(),
    capital:  meta.capital || null,
    region:   meta.region  || null,
  }), 'Country insert')
}

// ── flag_taxonomy (the table the region and city pages read) ─────────────────
// subnational_flags is kept for the submit form and SubFlag Quiz, but the public
// pages (/flags/cities, /flags/regions, detail pages, country page) read
// flag_taxonomy: country rows (flag_type 'country'), regions under a country,
// cities under a region. Without this, an approved city never showed up.
const slugify = (v) => (v || '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

const looksFrench = (txt) => /\b(le|la|les|des|du|est|une|dans|sur|avec|depuis)\b/i.test(txt || '')

async function upsertTaxonomy(supabase, { sub, meta, type, entity, countryIso, regionSlug, imageUrl }) {
  const { data: country } = await supabase.from('flag_taxonomy')
    .select('id').eq('flag_type', 'country').eq('iso_code', countryIso).maybeSingle()
  if (!country) throw new Error(`flag_taxonomy: no country row for "${countryIso}"`)

  let parentId = country.id
  if (type === 'city') {
    let region = null
    if (regionSlug) {
      ({ data: region } = await supabase.from('flag_taxonomy').select('id')
        .eq('flag_type', 'region').eq('slug', regionSlug).maybeSingle())
    }
    if (!region) {
      // entity codes look like "ch-vaud-lucens": use the longest region slug it starts with
      const { data: regions } = await supabase.from('flag_taxonomy').select('id, slug')
        .eq('flag_type', 'region').eq('country_id', country.id)
      region = (regions || []).filter(r => entity.startsWith(`${r.slug}-`)).sort((a, b) => b.slug.length - a.slug.length)[0] || null
    }
    if (region) parentId = region.id
  }

  const nameEn = (meta.new_name_en || sub.label_en || sub.name || entity).trim()
  const nameFr = (meta.new_name_fr || sub.label_fr || nameEn).trim()

  // Cities use plain slugs ("lausanne"), regions keep the prefixed code ("ch-vaud")
  let slug = type === 'city' ? slugify(nameEn) || entity : entity
  const { data: same } = await supabase.from('flag_taxonomy').select('id, flag_type, country_id')
    .eq('slug', slug).maybeSingle()
  if (same && (same.flag_type !== type || same.country_id !== country.id)) slug = entity

  const facts = (sub.facts || []).map(f => (f || '').trim()).filter(Boolean)
  const metadata = {
    source: 'submission',
    submission_id: sub.id,
    ...(sub.source_url ? { source_url: sub.source_url } : {}),
    ...(sub.description ? { [looksFrench(sub.description) ? 'description_fr' : 'description_en']: sub.description } : {}),
    ...(facts.length ? { [looksFrench(facts.join(' ')) ? 'facts_fr' : 'facts_en']: facts } : {}),
  }

  const { data: existing } = await supabase.from('flag_taxonomy').select('id, metadata')
    .eq('slug', slug).eq('flag_type', type).maybeSingle()
  if (existing) {
    check(await supabase.from('flag_taxonomy').update({
      image_path: imageUrl, updated_at: new Date().toISOString(),
      metadata: { ...(existing.metadata || {}), ...metadata },
    }).eq('id', existing.id), 'Taxonomy update')
  } else {
    check(await supabase.from('flag_taxonomy').insert({
      slug, flag_type: type, name_en: nameEn, name_fr: nameFr,
      image_path: imageUrl, parent_id: parentId, country_id: country.id, metadata,
    }), 'Taxonomy insert')
  }
  return slug
}

async function findSubnational(supabase, slug, type) {
  const { data } = await supabase.from('subnational_flags').select('id').eq('slug', slug).eq('type', type).maybeSingle()
  return data
}

export async function POST(request) {
  try {
    const { id, action, adminNote } = await request.json()

    if (!id || !action) return NextResponse.json({ error: 'Missing id or action' }, { status: 400 })
    if (action === 'reject' && !adminNote?.trim()) return NextResponse.json({ error: 'Rejection reason is required' }, { status: 400 })

    const supabase = await createClient()

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: profile } = await supabase
      .from('profiles').select('is_admin').eq('user_id', user.id).single()
    if (!profile?.is_admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const { data: sub, error: fetchError } = await supabase
      .from('submissions').select('*').eq('id', id).single()
    if (fetchError || !sub) return NextResponse.json({ error: 'Submission not found' }, { status: 404 })

    const meta      = sub.metadata || {}
    const isNew     = sub.submission_subtype === 'new_entity'
    const entity    = (sub.entity_code || '').toLowerCase()
    const countryIso = (sub.country_code || '').toLowerCase()

    let pagePath = null      // page publique du drapeau, sans la langue
    let flagImage = null
    if (action === 'accept') {

      // 1. Copie du fichier vers le bucket public flags
      let publicFileUrl = null
      if (sub.file_path) {
        const { data: fileData, error: dlErr } = await supabase.storage
          .from('flag-submissions').download(sub.file_path)
        if (dlErr) throw new Error(`File download: ${dlErr.message}`)

        const finalPath = `${sub.flag_type}/${entity}.${sub.file_type}`

        // Correction : on archive l'ancienne image avant de l'ecraser
        if (sub.submission_subtype === 'correction') {
          const { data: oldFile } = await supabase.storage.from('flags').download(finalPath)
          if (oldFile) {
            await supabase.storage.from('flags')
              .upload(`archive/${entity}_${Date.now()}.${sub.file_type}`, oldFile, { upsert: false })
          }
        }

        const { error: upErr } = await supabase.storage.from('flags')
          .upload(finalPath, fileData, { upsert: true, contentType: fileData.type || undefined })
        if (upErr) throw new Error(`File upload: ${upErr.message}`)
        publicFileUrl = supabase.storage.from('flags').getPublicUrl(finalPath).data?.publicUrl || null
      }

      // 2. Routage par type
      if (sub.flag_type === 'country') {
        const iso = isNew ? (meta.new_iso || entity).toLowerCase() : entity
        pagePath = `/countries/${iso}`

        if (isNew) {
          await ensureCountry(supabase, iso, {
            name_en: meta.new_name_en || sub.label_en, name_fr: meta.new_name_fr,
            capital: meta.new_capital, region: meta.new_region,
          })
        }

        if (isNew || sub.submission_subtype === 'new_flag') {
          const changeDate = meta.change_date || sub.valid_from || new Date().toISOString().split('T')[0]

          if (!isNew) {
            // Ferme l'entree d'historique courante
            const { data: current } = await supabase.from('country_flag_history')
              .select('id').eq('iso_code', iso).is('date_end', null)
              .order('date_start', { ascending: false }).limit(1).maybeSingle()
            if (current) {
              check(await supabase.from('country_flag_history')
                .update({ date_end: changeDate }).eq('id', current.id), 'History close')
            }
          }

          check(await supabase.from('country_flag_history').insert({
            iso_code:      iso,
            image_url:     publicFileUrl,
            date_start:    changeDate,
            date_end:      null,
            label_en:      sub.label_en,
            label_fr:      sub.label_fr || sub.label_en,
            notes_en:      sub.description,
            notes_fr:      sub.description,
            submitted_by:  sub.user_id,
            submission_id: sub.id,
          }), 'History insert')

          const flagUpdates = {}
          if (meta.adopted_year)     flagUpdates.adopted_year = meta.adopted_year
          if (meta.ratio)            flagUpdates.ratio        = meta.ratio
          if (meta.shape)            flagUpdates.shape        = meta.shape
          if (meta.colors?.length)   flagUpdates.colors       = meta.colors
          if (meta.symbols?.length)  flagUpdates.symbols      = meta.symbols
          if (Object.keys(flagUpdates).length > 0) {
            check(await supabase.from('countries').update(flagUpdates).eq('iso_code', iso), 'Country update')
          }
        }
        // correction : l'image est remplacee dans le bucket (etape 1), rien d'autre a faire

        const cfacts = (meta.country_facts || []).filter(f => f.fact_en?.trim())
        if (cfacts.length > 0) {
          check(await supabase.from('country_facts').insert(cfacts.map(f => ({
            country_code: iso,
            fact_en:      f.fact_en,
            fact_fr:      f.fact_fr || f.fact_en,
            category:     f.category || 'history',
          }))), 'Facts insert')
        }

      } else if (sub.flag_type === 'historic') {
        pagePath = `/countries/${countryIso || entity}`
        check(await supabase.from('country_flag_history').insert({
          iso_code:      countryIso || entity,
          image_url:     publicFileUrl,
          date_start:    sub.valid_from || null,
          date_end:      sub.is_permanent ? null : sub.valid_to,
          label_en:      sub.label_en,
          label_fr:      sub.label_fr || sub.label_en,
          notes_en:      sub.description,
          notes_fr:      sub.description,
          submitted_by:  sub.user_id,
          submission_id: sub.id,
        }), 'History insert')

      } else if (sub.flag_type === 'region' || sub.flag_type === 'city') {
        // Pays absent de la liste, saisi dans le formulaire
        if (meta.new_country_iso) {
          await ensureCountry(supabase, meta.new_country_iso.toLowerCase(), {
            name_en: meta.new_country_name_en, name_fr: meta.new_country_name_fr,
          })
        }

        // Ville dans une region qui n'existe pas encore : on cree la region d'abord (sans image)
        let parentId = null
        if (sub.flag_type === 'city') {
          const regionSlug = (meta.new_region_slug || meta.region_slug || '').toLowerCase()
          if (regionSlug) {
            let region = await findSubnational(supabase, regionSlug, 'region')
            if (!region && meta.new_region_slug) {
              const { data, error } = await supabase.from('subnational_flags').insert({
                iso_code: countryIso, slug: regionSlug, type: 'region',
                name_en: meta.new_region_name_en || regionSlug,
                name_fr: meta.new_region_name_fr || meta.new_region_name_en || regionSlug,
                submitted_by: sub.user_id, submission_id: sub.id,
              }).select('id').single()
              if (error) throw new Error(`Region insert: ${error.message}`)
              region = data
            }
            parentId = region?.id || null
          }
        }

        const existing = isNew ? null : await findSubnational(supabase, entity, sub.flag_type)
        if (existing) {
          // Nouveau drapeau ou correction d'une entite existante : on remplace l'image
          check(await supabase.from('subnational_flags')
            .update({ image_path: publicFileUrl }).eq('id', existing.id), 'Subnational update')
        } else {
          check(await supabase.from('subnational_flags').insert({
            iso_code:      countryIso,
            slug:          entity,
            name_en:       meta.new_name_en || sub.label_en,
            name_fr:       meta.new_name_fr || sub.label_fr || sub.label_en,
            type:          sub.flag_type,
            image_path:    publicFileUrl,
            parent_id:     parentId,
            metadata:      { description: sub.description, source: sub.source_url, facts: sub.facts },
            submitted_by:  sub.user_id,
            submission_id: sub.id,
          }), 'Subnational insert')
        }

        // Public pages read flag_taxonomy: write there too, then refresh the cached pages
        const regionSlugForTaxonomy = (meta.new_region_slug || meta.region_slug || '').toLowerCase()
        const pageSlug = await upsertTaxonomy(supabase, {
          sub, meta, type: sub.flag_type, entity, countryIso, regionSlug: regionSlugForTaxonomy, imageUrl: publicFileUrl,
        })
        const listing = sub.flag_type === 'city' ? 'cities' : 'regions'
        if (pageSlug) pagePath = `/flags/${listing}/${pageSlug}`
        try {
          for (const l of ['en', 'fr']) {
            revalidatePath(`/${l}/flags/${listing}`)
            revalidatePath(`/${l}/flags/${listing}/${pageSlug}`)
            if (countryIso) revalidatePath(`/${l}/countries/${countryIso}`)
          }
        } catch { /* not fatal */ }

      } else if (sub.flag_type === 'thematic' || sub.flag_type === 'organisation') {
        // Mouvements, communautes, religions, organisations, pavillons, fiction...
        // Une soumission "organisation" (ancien formulaire) est rangee en organisation internationale.
        const th = meta.thematic || {}
        const category = th.category || (sub.flag_type === 'organisation' ? 'international' : null)
        const umbrella = UMBRELLA_OF[category]
        if (!category || !umbrella) throw new Error('Missing thematic category')
        const slug = (entity || '').replace(/[^a-z0-9-]/g, '-')
        if (!slug) throw new Error('Missing slug')
        const media = Array.isArray(th.fiction_media) ? th.fiction_media : []
        const subtype = th.subtype === 'fiction' ? (media[0] || 'film') : (th.subtype || (sub.flag_type === 'organisation' ? 'other' : null))
        const sources = sub.source_url ? [{ label: sub.source_url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0], url: sub.source_url }] : []

        const { data: existing } = await supabase.from('thematic_flags').select('id').eq('slug', slug).maybeSingle()
        if (existing && !isNew) {
          // Nouveau drapeau ou correction : on remplace l'image (et l'annee si fournie)
          const upd = {}
          if (publicFileUrl) upd.image_url = publicFileUrl
          if (th.adopted_year) upd.adopted_year = th.adopted_year
          if (Object.keys(upd).length) check(await supabase.from('thematic_flags').update(upd).eq('id', existing.id), 'Thematic update')
        } else if (existing && isNew) {
          throw new Error(`A thematic flag with the slug "${slug}" already exists: change the entity code`)
        } else {
          check(await supabase.from('thematic_flags').insert({
            slug, umbrella, category, subtype,
            name_en:          meta.new_name_en || sub.label_en,
            name_fr:          meta.new_name_fr || sub.label_fr || sub.label_en,
            description_en:   sub.description || null,
            description_fr:   sub.description || null,
            history_en:       th.history || null,
            history_fr:       th.history || null,
            image_url:        publicFileUrl,
            image_credit:     publicFileUrl ? 'Submitted by a Knowflags member' : null,
            adopted_year:     th.adopted_year || null,
            designer:         th.designer || null,
            country_code:     countryIso || null,
            website_url:      th.website_url || meta.new_website || null,
            founded_year:     th.founded_year || (meta.new_founded ? parseInt(meta.new_founded, 10) : null),
            headquarters_en:  th.headquarters || null,
            headquarters_fr:  th.headquarters || null,
            temporal_status:  th.temporal_status || (sub.is_permanent === false ? 'historical' : 'current'),
            official_status:  th.official_status || 'official',
            geo_scope:        th.geo_scope || null,
            reality:          th.reality || (category === 'fictional' ? 'fictional' : 'real'),
            fiction_media:    media,
            fiction_universe: th.fiction_universe || null,
            fiction_entity:   th.fiction_entity || null,
            canonicity:       th.canonicity || null,
            first_appearance: th.first_appearance || null,
            facts:            (sub.facts || []).filter(Boolean).map(f => ({ en: f, fr: f })),
            sources,
            submitted_by:     sub.user_id,
            submission_id:    sub.id,
          }), 'Thematic insert')
        }
        // Make the new flag visible right away in its listing (pages are cached for an hour)
        const groupKey = { identity: 'beliefs', institutions: 'institutions', special: 'special', fictional: 'fictional' }[umbrella]
        if (groupKey) pagePath = `/flags/${groupKey}/${slug}`
        try { for (const l of ['en', 'fr']) { revalidatePath(`/${l}/flags/${groupKey}`); revalidatePath(`/${l}/flags/${groupKey}/${slug}`) } } catch { /* not fatal */ }
      }

      flagImage = publicFileUrl
      check(await supabase.from('submissions').update({
        status:      'accepted',
        admin_notes: adminNote || null,
        reviewed_at: new Date().toISOString(),
        reviewed_by: user.id,
      }).eq('id', id), 'Submission update')

    } else {
      check(await supabase.from('submissions').update({
        status:      'rejected',
        admin_notes: adminNote,
        reviewed_at: new Date().toISOString(),
        reviewed_by: user.id,
      }).eq('id', id), 'Submission update')
    }

    // 3. E-mail a l'auteur. Un echec d'envoi ne bloque pas la moderation.
    const emailSent = await notifyAuthor(supabase, sub, action, adminNote, { pagePath, flagImage })

    return NextResponse.json({ success: true, emailSent })
  } catch (e) {
    console.error('review-submission error:', e)
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}

// ── Notification Resend ───────────────────────────────────────────────────────
// Variables Vercel : RESEND_API_KEY (obligatoire pour envoyer),
// RESEND_FROM (facultatif, adresse d'un domaine verifie dans Resend).
// Mise en page en tableaux et styles en ligne : c'est ce que Gmail, Outlook et
// Apple Mail affichent de facon fiable. Pas de SVG (Gmail ne les affiche pas).
const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

function renderSubmissionEmail({ fr, accepted, name, adminNote, pageUrl, profileUrl, flagImage }) {
  const INK = '#0E1726', MUTED = '#566173', LINE = '#E3E7ED', CANVAS = '#F6F7F9', BLUE = '#2448D8', GOLD = '#F4B400'
  const FONT = "Inter,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
  const T = (en, frText) => (fr ? frText : en)

  const badge = accepted
    ? `<span style="display:inline-block;background:#E7F6EC;color:#157A3B;font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;padding:4px 10px;border-radius:999px">${T('Accepted', 'Accepté')}</span>`
    : `<span style="display:inline-block;background:#EEF1F5;color:${MUTED};font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;padding:4px 10px;border-radius:999px">${T('Not accepted', 'Non retenu')}</span>`

  const title = accepted
    ? T('Your flag is live on Knowflags', 'Votre drapeau est en ligne sur Knowflags')
    : T('About your flag suggestion', 'À propos de votre proposition de drapeau')

  const body = accepted
    ? T('Thank you for your contribution. We reviewed your suggestion and published it: anyone can now find it on Knowflags.',
        'Merci pour votre contribution. Nous avons examiné votre proposition et l’avons publiée : tout le monde peut maintenant la retrouver sur Knowflags.')
    : T('Thank you for your contribution. After review, we cannot publish it for now. You can send a new version at any time.',
        'Merci pour votre contribution. Après examen, nous ne pouvons pas la publier pour le moment. Vous pouvez envoyer une nouvelle version quand vous le souhaitez.')

  const image = accepted && flagImage && !/\.svg(\?|$)/i.test(flagImage)
    ? `<tr><td style="padding:0 32px 8px"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:${CANVAS};border:1px solid ${LINE};border-radius:12px"><tr><td align="center" style="padding:24px">
        <img src="${esc(flagImage)}" alt="${esc(name)}" width="240" style="display:block;width:240px;max-width:100%;height:auto;border:1px solid ${LINE}">
      </td></tr></table></td></tr>`
    : ''

  const note = adminNote
    ? `<tr><td style="padding:8px 32px 0"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:${CANVAS};border-left:3px solid ${GOLD};border-radius:6px"><tr><td style="padding:14px 16px;font-family:${FONT};font-size:14px;line-height:1.6;color:${INK}">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${MUTED};margin-bottom:4px">${T('Message from the team', 'Message de l’équipe')}</div>
        ${esc(adminNote).replace(/\n/g, '<br>')}
      </td></tr></table></td></tr>`
    : ''

  const button = (href, label, dark) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:10px;background:${dark ? BLUE : '#FFFFFF'};${dark ? '' : `border:1px solid ${LINE};`}">
      <a href="${href}" style="display:inline-block;padding:13px 22px;font-family:${FONT};font-size:15px;font-weight:700;color:${dark ? '#FFFFFF' : INK};text-decoration:none;border-radius:10px">${label}</a>
    </td></tr></table>`

  const mainCta = accepted && pageUrl
    ? button(pageUrl, T('See my flag', 'Voir mon drapeau'), true)
    : button(profileUrl, T('See my submissions', 'Voir mes soumissions'), !accepted || !pageUrl)
  const secondary = accepted && pageUrl
    ? `<p style="margin:16px 0 0;font-family:${FONT};font-size:13px;color:${MUTED}">${T('All your suggestions are in', 'Toutes vos propositions sont dans')} <a href="${profileUrl}" style="color:${BLUE};text-decoration:underline">${T('your profile', 'votre profil')}</a>.</p>`
    : ''

  return `<!DOCTYPE html>
<html lang="${fr ? 'fr' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:${CANVAS}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(name)} | ${esc(title)}</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:${CANVAS}"><tr><td align="center" style="padding:32px 12px">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;background:#FFFFFF;border:1px solid ${LINE};border-radius:16px;overflow:hidden">
    <tr><td style="background:${INK};padding:20px 32px">
      <a href="${SITE}/${fr ? 'fr' : 'en'}" style="text-decoration:none">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="vertical-align:middle"><img src="${SITE}/icons/icon-192.png" width="36" height="36" alt="" style="display:block;border-radius:9px"></td>
          <td style="vertical-align:middle;padding-left:12px;font-family:${FONT};font-size:22px;font-weight:800;letter-spacing:-0.02em;color:#FFFFFF">Knowflags</td>
        </tr></table>
      </a>
    </td></tr>
    <tr><td style="padding:32px 32px 8px;font-family:${FONT}">
      ${badge}
      <h1 style="margin:16px 0 6px;font-size:24px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:${INK}">${title}</h1>
      <p style="margin:0 0 20px;font-size:17px;font-weight:700;color:${BLUE}">${esc(name)}</p>
    </td></tr>
    ${image}
    <tr><td style="padding:16px 32px 0;font-family:${FONT};font-size:15px;line-height:1.65;color:${INK}">${body}</td></tr>
    ${note}
    <tr><td style="padding:28px 32px 8px">${mainCta}${secondary}</td></tr>
    <tr><td style="padding:28px 32px 32px;font-family:${FONT};font-size:15px;line-height:1.6;color:${INK}">
      <div style="border-top:1px solid ${LINE};padding-top:20px">
        ${T('Thanks again for helping us map the world’s flags,', 'Merci encore de nous aider à recenser les drapeaux du monde,')}<br>
        <strong>${T('The Knowflags team', 'L’équipe Knowflags')}</strong>
      </div>
    </td></tr>
  </table>
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px"><tr><td style="padding:20px 32px;font-family:${FONT};font-size:12px;line-height:1.6;color:${MUTED};text-align:center">
    ${T('You receive this email because you suggested a flag on Knowflags.', 'Vous recevez cet e-mail car vous avez proposé un drapeau sur Knowflags.')}<br>
    <a href="${SITE}/${fr ? 'fr' : 'en'}" style="color:${MUTED};text-decoration:underline">knowflags.com</a>
  </td></tr></table>
</td></tr></table>
</body></html>`
}

async function notifyAuthor(supabase, sub, action, adminNote, { pagePath, flagImage } = {}) {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) { console.warn('RESEND_API_KEY missing: no email sent'); return false }

  try {
    const { data } = await supabase.rpc('submission_author_email', { p_submission_id: sub.id })
    const author = Array.isArray(data) ? data[0] : data
    if (!author?.email) return false

    const fr = author.locale === 'fr'
    const locale = fr ? 'fr' : 'en'
    const accepted = action === 'accept'
    const name = (fr ? sub.label_fr : sub.label_en) || sub.label_en || sub.name || ''

    const subject = accepted
      ? (fr ? `Votre drapeau « ${name} » est en ligne` : `Your flag "${name}" is live`)
      : (fr ? `Votre proposition « ${name} » n’a pas été retenue` : `Your suggestion "${name}" was not accepted`)

    const html = renderSubmissionEmail({
      fr, accepted, name, adminNote,
      pageUrl: pagePath ? `${SITE}/${locale}${pagePath}` : null,
      profileUrl: `${SITE}/${locale}/profile`,
      flagImage,
    })

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.RESEND_FROM || 'Knowflags <notifications@knowflags.com>',
        to: [author.email],
        subject,
        html,
      }),
    })
    if (!res.ok) { console.error('Resend error:', res.status, await res.text()); return false }
    return true
  } catch (e) {
    console.error('notifyAuthor error:', e)
    return false
  }
}
