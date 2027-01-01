// Génère le HTML des modèles Resend des e-mails de soumission, à partir de
// lib/emails/submission.js (même gabarit que l'envoi de secours du site).
// Usage : node scripts/emails/resend_templates.mjs <dossier de sortie>
// Variables des modèles : FLAG_NAME, PAGE_URL, PROFILE_URL, IMAGE_HTML, NOTE_HTML.
import fs from 'fs'
import path from 'path'
import os from 'os'
import { fileURLToPath } from 'url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const tmp = path.join(os.tmpdir(), 'kf-submission-email.mjs')
fs.copyFileSync(path.join(root, 'lib/emails/submission.js'), tmp)
const { renderSubmissionEmail, submissionSubject, submissionTemplateAlias } = await import(tmp)

const out = process.argv[2] || 'resend-templates'
fs.mkdirSync(out, { recursive: true })
const index = []
for (const accepted of [true, false]) for (const fr of [true, false]) {
  const alias = submissionTemplateAlias({ fr, accepted })
  const html = renderSubmissionEmail({
    fr, accepted, name: '{{{FLAG_NAME}}}', pageUrl: '{{{PAGE_URL}}}', profileUrl: '{{{PROFILE_URL}}}', slots: true,
  })
  fs.writeFileSync(path.join(out, `${alias}.html`), html)
  index.push({ alias, subject: submissionSubject({ fr, accepted, name: '{{{FLAG_NAME}}}' }) })
}
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index, null, 2))
console.log(index)
