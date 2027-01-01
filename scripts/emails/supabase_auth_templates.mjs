// Génère les modèles des e-mails d'authentification envoyés par Supabase
// (Supabase > Authentication > Emails > Templates). Même gabarit que les e-mails
// de soumission. Supabase ne connaît pas la langue du visiteur : chaque e-mail
// contient le français puis l'anglais.
// Usage : node scripts/emails/supabase_auth_templates.mjs
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const out = path.join(root, 'supabase/email-templates')
const SITE = 'https://knowflags.com'
const INK = '#0E1726', MUTED = '#566173', LINE = '#E3E7ED', CANVAS = '#F6F7F9', BLUE = '#2448D8'
const FONT = "Inter,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"

const button = (label) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${BLUE}" style="border-radius:10px;background:${BLUE}">
        <a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:13px 22px;font-family:${FONT};font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:10px">${label}</a>
      </td></tr></table>`

const section = ({ title, body, cta, fallback, ignore, sign, first }) => `
    <tr><td style="padding:${first ? 32 : 8}px 32px 0;font-family:${FONT}">
      ${first ? '' : `<div style="border-top:1px solid ${LINE};margin:0 0 28px"></div>`}
      <h1 style="margin:0 0 12px;font-size:${first ? 24 : 20}px;line-height:1.25;font-weight:800;letter-spacing:-0.02em;color:${INK}">${title}</h1>
      <p style="margin:0 0 22px;font-size:15px;line-height:1.65;color:${INK}">${body}</p>
      ${button(cta)}
      <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:${MUTED}">${fallback}<br><a href="{{ .ConfirmationURL }}" style="color:${BLUE};word-break:break-all">{{ .ConfirmationURL }}</a></p>
      <p style="margin:14px 0 0;font-size:13px;line-height:1.6;color:${MUTED}">${ignore}</p>
      <p style="margin:22px 0 28px;font-size:15px;line-height:1.6;color:${INK}">${sign}</p>
    </td></tr>`

const page = (preheader, sections) => `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Knowflags</title></head>
<body style="margin:0;padding:0;background:${CANVAS}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${preheader}</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:${CANVAS}"><tr><td align="center" style="padding:32px 12px">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px;background:#FFFFFF;border:1px solid ${LINE};border-radius:16px;overflow:hidden">
    <tr><td bgcolor="${INK}" style="background:${INK};padding:20px 32px">
      <a href="${SITE}" style="text-decoration:none">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="vertical-align:middle"><img src="${SITE}/icons/icon-192.png" width="36" height="36" alt="" style="display:block;border-radius:9px"></td>
          <td style="vertical-align:middle;padding-left:12px;font-family:${FONT};font-size:22px;font-weight:800;letter-spacing:-0.02em;color:#FFFFFF">Knowflags</td>
        </tr></table>
      </a>
    </td></tr>${sections.map((s, i) => section({ ...s, first: i === 0 })).join('')}
  </table>
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:560px"><tr><td style="padding:20px 32px;font-family:${FONT};font-size:12px;line-height:1.6;color:${MUTED};text-align:center">
    Knowflags | <a href="${SITE}" style="color:${MUTED};text-decoration:underline">knowflags.com</a>
  </td></tr></table>
</td></tr></table>
</body></html>
`

const SIGN_FR = 'À bientôt,<br><strong>L’équipe Knowflags</strong>'
const SIGN_EN = 'See you soon,<br><strong>The Knowflags team</strong>'
const FALL_FR = 'Le bouton ne fonctionne pas ? Copiez ce lien dans votre navigateur :'
const FALL_EN = 'Button not working? Paste this link into your browser:'

const templates = {
  'confirm-signup': {
    subject: 'Confirmez votre compte Knowflags | Confirm your Knowflags account',
    preheader: 'Un clic pour activer votre compte | One click to activate your account',
    fr: { title: 'Bienvenue sur Knowflags', body: 'Merci de vous être inscrit. Confirmez votre adresse e-mail pour activer votre compte, garder vos scores et proposer des drapeaux.', cta: 'Confirmer mon adresse', ignore: 'Vous n’avez pas créé de compte ? Ignorez simplement cet e-mail.' },
    en: { title: 'Welcome to Knowflags', body: 'Thanks for signing up. Confirm your email address to activate your account, keep your scores and suggest flags.', cta: 'Confirm my email', ignore: 'Didn’t create an account? Just ignore this email.' },
  },
  'reset-password': {
    subject: 'Réinitialisez votre mot de passe | Reset your password',
    preheader: 'Choisissez un nouveau mot de passe | Choose a new password',
    fr: { title: 'Nouveau mot de passe', body: 'Vous avez demandé à réinitialiser le mot de passe de votre compte Knowflags. Ce lien n’est valable que pendant une durée limitée.', cta: 'Choisir un nouveau mot de passe', ignore: 'Vous n’avez rien demandé ? Ignorez cet e-mail : votre mot de passe reste inchangé.' },
    en: { title: 'New password', body: 'You asked to reset the password of your Knowflags account. This link is only valid for a limited time.', cta: 'Choose a new password', ignore: 'Didn’t ask for this? Ignore this email: your password stays the same.' },
  },
  'magic-link': {
    subject: 'Votre lien de connexion Knowflags | Your Knowflags sign-in link',
    preheader: 'Connectez-vous en un clic | Sign in with one click',
    fr: { title: 'Connexion à Knowflags', body: 'Cliquez sur le bouton pour vous connecter. Ce lien ne fonctionne qu’une fois.', cta: 'Me connecter', ignore: 'Vous n’avez rien demandé ? Ignorez cet e-mail.' },
    en: { title: 'Sign in to Knowflags', body: 'Click the button to sign in. This link works only once.', cta: 'Sign in', ignore: 'Didn’t ask for this? Ignore this email.' },
  },
  'change-email': {
    subject: 'Confirmez votre nouvelle adresse | Confirm your new email address',
    preheader: 'Confirmez le changement d’adresse | Confirm the address change',
    fr: { title: 'Nouvelle adresse e-mail', body: 'Confirmez que vous souhaitez utiliser {{ .NewEmail }} pour votre compte Knowflags.', cta: 'Confirmer la nouvelle adresse', ignore: 'Vous n’avez rien demandé ? Ignorez cet e-mail : votre adresse reste inchangée.' },
    en: { title: 'New email address', body: 'Confirm that you want to use {{ .NewEmail }} for your Knowflags account.', cta: 'Confirm the new address', ignore: 'Didn’t ask for this? Ignore this email: your address stays the same.' },
  },
}

fs.mkdirSync(out, { recursive: true })
const readme = ['# E-mails d’authentification Supabase', '', 'Générés par `node scripts/emails/supabase_auth_templates.mjs`. À coller dans Supabase > Authentication > Emails > Templates (onglet Source).', '']
for (const [name, t] of Object.entries(templates)) {
  const html = page(t.preheader, [{ ...t.fr, fallback: FALL_FR, sign: SIGN_FR }, { ...t.en, fallback: FALL_EN, sign: SIGN_EN }])
  fs.writeFileSync(path.join(out, `${name}.html`), html)
  readme.push(`- **${name}** | sujet : \`${t.subject}\``)
}
fs.writeFileSync(path.join(out, 'README.md'), readme.join('\n') + '\n')
console.log(Object.keys(templates))
