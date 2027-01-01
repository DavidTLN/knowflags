// DESTINATION: app/api/review-submission/route.js
//
// Acceptation ou refus d'une soumission de drapeau par un admin.
// Toutes les ecritures passent par la session de l'admin : les politiques RLS
// "Admins can insert/update ..." (migration flag_submit_admin_write_policies) les autorisent.
// Les codes ISO sont toujours stockes en minuscules.

import { createAuthClient as createClient } from '@/lib/supabase-server-auth'
import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { SITE, renderSubmissionEmail, noteBlock, imageBlock, submissionSubject, submissionTemplateAlias } from '@/lib/emails/submission'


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

async function upsertTaxonomy(supabase, { sub, meta, type, entity, countryIso, regionSlug, imageUrl, isNew }) {
  let { data: country } = await supabase.from('flag_taxonomy')
    .select('id').eq('flag_type', 'country').eq('iso_code', countryIso).maybeSingle()
  if (!country) {
    // Pays ajouté par une soumission : on crée aussi sa ligne dans flag_taxonomy
    const { data: c } = await supabase.from('countries').select('name_en, name_fr').eq('iso_code', countryIso).maybeSingle()
    if (!c) throw new Error(`flag_taxonomy: no country row for "${countryIso}"`)
    const res = check(await supabase.from('flag_taxonomy').insert({
      slug: slugify(c.name_en) || countryIso, flag_type: 'country', iso_code: countryIso,
      name_en: c.name_en, name_fr: c.name_fr || c.name_en, metadata: { source: 'submission', submission_id: sub.id },
    }).select('id').single(), 'Taxonomy country insert')
    country = res.data
  }

  let parentId = country.id
  if (type === 'city' && !meta.no_region) {
    let region = null
    if (regionSlug) {
      ({ data: region } = await supabase.from('flag_taxonomy').select('id')
        .eq('flag_type', 'region').eq('slug', regionSlug).maybeSingle())
    }
    if (!region && meta.new_region_slug) {
      // Nouvelle région saisie avec la ville : créée sans image
      const res = check(await supabase.from('flag_taxonomy').insert({
        slug: meta.new_region_slug, flag_type: 'region',
        name_en: meta.new_region_name_en || meta.new_region_slug,
        name_fr: meta.new_region_name_fr || meta.new_region_name_en || meta.new_region_slug,
        parent_id: country.id, country_id: country.id, metadata: { source: 'submission', submission_id: sub.id },
      }).select('id').single(), 'Taxonomy region insert')
      region = res.data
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

  // Cities use plain slugs ("lausanne"), regions keep the prefixed code ("ch-vaud").
  // An update of an existing city keeps its slug (the form sends the flag_taxonomy slug).
  let slug = type === 'city' && isNew ? slugify(nameEn) || entity : entity
  const { data: same } = await supabase.from('flag_taxonomy').select('id, flag_type, country_id')
    .eq('slug', slug).maybeSingle()
  if (same && (same.flag_type !== type || same.country_id !== country.id)) slug = entity

  const facts = (sub.facts || []).map(f => (f || '').trim()).filter(Boolean)
  // Optional extras from the city / region form (metadata.city_info): year, designer,
  // notes about the place and extra source links, published under "Go further".
  const info = meta.city_info || {}
  const hostLabel = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return u } }
  const sources = [sub.source_url, ...(Array.isArray(info.extra_sources) ? info.extra_sources : [])]
    .map(u => (u || '').trim()).filter(u => /^https?:\/\//i.test(u))
    .filter((u, i, a) => a.indexOf(u) === i).slice(0, 3)
    .map(url => ({ label: hostLabel(url), url }))
  const townNotes = (info.town_notes || '').trim()
  const designer = (info.designer || '').trim()
  const metadata = {
    source: 'submission',
    submission_id: sub.id,
    ...(Number.isInteger(info.adopted_year) && info.adopted_year > 1000 && info.adopted_year <= new Date().getFullYear() ? { adopted_year: info.adopted_year } : {}),
    ...(designer ? { [looksFrench(designer) ? 'designer_fr' : 'designer_en']: designer } : {}),
    ...(townNotes ? { further: { town: [{ [looksFrench(townNotes) ? 'fr' : 'en']: townNotes, sources }] } } : {}),
    ...(sub.source_url ? { source_url: sub.source_url } : {}),
    ...(sub.description ? { [looksFrench(sub.description) ? 'description_fr' : 'description_en']: sub.description } : {}),
    ...(facts.length ? { [looksFrench(facts.join(' ')) ? 'facts_fr' : 'facts_en']: facts } : {}),
  }

  const { data: existing } = await supabase.from('flag_taxonomy').select('id, metadata')
    .eq('slug', slug).eq('flag_type', type).maybeSingle()
  if (existing) {
    check(await supabase.from('flag_taxonomy').update({
      image_path: imageUrl, updated_at: new Date().toISOString(),
      metadata: {
        ...(existing.metadata || {}), ...metadata,
        ...(metadata.further ? { further: { ...(existing.metadata?.further || {}), town: [...(existing.metadata?.further?.town || []), ...metadata.further.town] } } : {}),
      },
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
      if (sub.submission_subtype === 'info') {
        // Correction d'information (pas d'image) : l'admin applique lui-même la correction
        // avant d'accepter ; ici on ne touche à aucune donnée, on retrouve juste la page.
        if (sub.flag_type === 'country') pagePath = `/countries/${entity}`
        else if (sub.flag_type === 'region') pagePath = `/flags/regions/${entity}`
        else if (sub.flag_type === 'city') pagePath = `/flags/cities/${entity}`
        else if (sub.flag_type === 'thematic' || sub.flag_type === 'organisation') {
          const { data: row } = await supabase.from('thematic_flags').select('umbrella').eq('slug', entity).maybeSingle()
          const gk = { identity: 'beliefs', institutions: 'institutions', special: 'special', fictional: 'fictional' }[row?.umbrella]
          if (gk) pagePath = `/flags/${gk}/${entity}`
        }

      } else if (sub.flag_type === 'historic' && (meta.history_level === 'region' || meta.history_level === 'city')) {
        // Ancien drapeau d'une région ou d'une ville : metadata.flag_history de flag_taxonomy
        const { data: row } = await supabase.from('flag_taxonomy').select('id, metadata')
          .eq('slug', entity).eq('flag_type', meta.history_level).maybeSingle()
        if (!row) throw new Error(`No ${meta.history_level} "${entity}" on Knowflags`)
        const history = Array.isArray(row.metadata?.flag_history) ? row.metadata.flag_history : []
        history.push({
          id: `sub-${sub.id}`,
          image_url: publicFileUrl,
          date_start: sub.valid_from || null,
          date_end: sub.is_permanent ? null : (sub.valid_to || null),
          label_en: sub.label_en, label_fr: sub.label_fr || sub.label_en,
          notes_en: sub.description || null, notes_fr: sub.description || null,
          submission_id: sub.id,
        })
        check(await supabase.from('flag_taxonomy').update({
          metadata: { ...(row.metadata || {}), flag_history: history }, updated_at: new Date().toISOString(),
        }).eq('id', row.id), 'Taxonomy history update')
        const listing = meta.history_level === 'city' ? 'cities' : 'regions'
        pagePath = `/flags/${listing}/${entity}`
        try { for (const l of ['en', 'fr']) revalidatePath(`/${l}/flags/${listing}/${entity}`) } catch { /* not fatal */ }

      } else if (sub.flag_type === 'country') {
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
          sub, meta, type: sub.flag_type, entity, countryIso, regionSlug: regionSlugForTaxonomy, imageUrl: publicFileUrl, isNew,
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

    const vars = {
      fr, accepted, name, adminNote,
      pageUrl: pagePath ? `${SITE}/${locale}${pagePath}` : null,
      profileUrl: `${SITE}/${locale}/profile`,
      flagImage,
      correction: sub.submission_subtype === 'info',
    }
    const from = process.env.RESEND_FROM || 'Knowflags <notifications@knowflags.com>'
    const send = (payload) => fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json',
        'Idempotency-Key': `submission-review/${sub.id}/${action}/${payload.template ? 't' : 'h'}`,
      },
      body: JSON.stringify({ from, to: [author.email], subject: submissionSubject(vars), ...payload }),
    })

    // 1. Modèle publié dans Resend (modifiable depuis le tableau de bord Resend).
    //    Une correction acceptée a son propre texte : rendu directement ici.
    let res = accepted && vars.correction ? { ok: false, text: async () => 'correction' } : await send({
      template: {
        id: submissionTemplateAlias(vars),
        variables: {
          FLAG_NAME: name,
          PAGE_URL: vars.pageUrl || vars.profileUrl,
          PROFILE_URL: vars.profileUrl,
          IMAGE_HTML: accepted ? imageBlock(flagImage, name) : '',
          NOTE_HTML: noteBlock(adminNote, fr),
        },
      },
    })
    // 2. Sinon, le même gabarit rendu ici
    if (!res.ok) {
      if (!vars.correction || !accepted) console.warn('Resend template send failed, falling back to inline HTML:', res.status, await res.text())
      res = await send({ html: renderSubmissionEmail(vars) })
    }
    if (!res.ok) { console.error('Resend error:', res.status, await res.text()); return false }
    return true
  } catch (e) {
    console.error('notifyAuthor error:', e)
    return false
  }
}
