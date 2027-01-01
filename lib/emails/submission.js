// E-mails envoyés aux membres qui proposent un drapeau (acceptation ou refus).
// Mise en page en tableaux et styles en ligne : c'est ce que Gmail, Outlook et
// Apple Mail affichent de façon fiable. Pas de SVG (Gmail ne les affiche pas).
// Les mêmes gabarits sont publiés comme modèles dans Resend (scripts/emails/resend_templates.mjs).

export const SITE = 'https://knowflags.com'
const INK = '#0E1726', MUTED = '#566173', LINE = '#E3E7ED', CANVAS = '#F6F7F9', BLUE = '#2448D8', GOLD = '#F4B400'
const FONT = "Inter,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
export const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

export function imageBlock(flagImage, name) {
  if (!flagImage || /\.svg(\?|$)/i.test(flagImage)) return ''
  return `<tr><td style="padding:0 32px 8px"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:${CANVAS};border:1px solid ${LINE};border-radius:12px"><tr><td align="center" style="padding:24px">
        <img src="${esc(flagImage)}" alt="${esc(name)}" width="240" style="display:block;width:240px;max-width:100%;height:auto;border:1px solid ${LINE}">
      </td></tr></table></td></tr>`
}

export function noteBlock(adminNote, fr) {
  if (!adminNote) return ''
  const T = (en, frText) => (fr ? frText : en)
  return `<tr><td style="padding:8px 32px 0"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:${CANVAS};border-left:3px solid ${GOLD};border-radius:6px"><tr><td style="padding:14px 16px;font-family:${FONT};font-size:14px;line-height:1.6;color:${INK}">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${MUTED};margin-bottom:4px">${T('Message from the team', 'Message de l’équipe')}</div>
        ${esc(adminNote).replace(/\n/g, '<br>')}
      </td></tr></table></td></tr>`
}

export function submissionSubject({ fr, accepted, name, correction = false }) {
  if (accepted && correction) return fr ? `Votre correction pour « ${name} » est en ligne` : `Your correction for "${name}" is live`
  return accepted
    ? (fr ? `Votre drapeau « ${name} » est en ligne` : `Your flag "${name}" is live`)
    : (fr ? `Votre proposition « ${name} » n’a pas été retenue` : `Your suggestion "${name}" was not accepted`)
}

// Alias des modèles publiés dans Resend (un par statut et par langue)
export const submissionTemplateAlias = ({ fr, accepted }) => `kf-submission-${accepted ? 'accepted' : 'rejected'}-${fr ? 'fr' : 'en'}`

export function renderSubmissionEmail({ fr, accepted, name, adminNote, pageUrl, profileUrl, flagImage, slots = false, correction = false }) {
  const T = (en, frText) => (fr ? frText : en)

  const badge = accepted
    ? `<span style="display:inline-block;background:#E7F6EC;color:#157A3B;font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;padding:4px 10px;border-radius:999px">${T('Accepted', 'Accepté')}</span>`
    : `<span style="display:inline-block;background:#EEF1F5;color:${MUTED};font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;padding:4px 10px;border-radius:999px">${T('Not accepted', 'Non retenu')}</span>`

  const title = accepted && correction
    ? T('Your correction is on Knowflags', 'Votre correction est sur Knowflags')
    : accepted
    ? T('Your flag is live on Knowflags', 'Votre drapeau est en ligne sur Knowflags')
    : T('About your flag suggestion', 'À propos de votre proposition de drapeau')

  const body = accepted && correction
    ? T('Thank you for pointing this out. We checked your correction and updated the page.',
        'Merci de nous l’avoir signalé. Nous avons vérifié votre correction et mis la page à jour.')
    : accepted
    ? T('Thank you for your contribution. We reviewed your suggestion and published it: anyone can now find it on Knowflags.',
        'Merci pour votre contribution. Nous avons examiné votre proposition et l’avons publiée : tout le monde peut maintenant la retrouver sur Knowflags.')
    : T('Thank you for your contribution. After review, we cannot publish it for now. You can send a new version at any time.',
        'Merci pour votre contribution. Après examen, nous ne pouvons pas la publier pour le moment. Vous pouvez envoyer une nouvelle version quand vous le souhaitez.')

  // slots: true laisse les emplacements {{{IMAGE_HTML}}} et {{{NOTE_HTML}}} pour les modèles Resend
  const image = slots ? '{{{IMAGE_HTML}}}' : (accepted ? imageBlock(flagImage, name) : '')
  const note = slots ? '{{{NOTE_HTML}}}' : noteBlock(adminNote, fr)

  const button = (href, label, dark) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${dark ? BLUE : '#FFFFFF'}" style="border-radius:10px;background:${dark ? BLUE : '#FFFFFF'};${dark ? '' : `border:1px solid ${LINE};`}">
      <a href="${href}" style="display:inline-block;padding:13px 22px;font-family:${FONT};font-size:15px;font-weight:700;color:${dark ? '#FFFFFF' : INK};text-decoration:none;border-radius:10px">${label}</a>
    </td></tr></table>`

  const mainCta = accepted && pageUrl
    ? button(pageUrl, correction ? T('See the page', 'Voir la page') : T('See my flag', 'Voir mon drapeau'), true)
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
    <tr><td bgcolor="${INK}" style="background:${INK};padding:20px 32px">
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

