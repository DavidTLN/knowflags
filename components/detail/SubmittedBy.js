'use client'

// « Proposé par » sur la page d'un drapeau ajouté par un membre (submission acceptée).
// Les drapeaux ajoutés directement dans la base (sans soumission) n'affichent rien,
// ni ceux proposés par un compte admin (filtré par la fonction flag_submission_credit).

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase-client'

const MUTED = "#566173", BLUE = '#2448D8', LINE = '#E3E7ED'

export default function SubmittedBy({ submissionId, locale, compact = false }) {
  const [credit, setCredit] = useState(null)
  const id = Number(submissionId)

  useEffect(() => {
    if (!id) return
    let live = true
    createClient().rpc('flag_submission_credit', { p_submission_id: id })
      .then(({ data }) => { if (live) setCredit((Array.isArray(data) ? data[0] : data) || null) })
    return () => { live = false }
  }, [id])

  if (!id || !credit?.username) return null
  const fr = locale === 'fr'
  const date = (d) => d ? new Date(d).toLocaleDateString(fr ? 'fr-CH' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null
  const submitted = date(credit.submitted_at), accepted = date(credit.accepted_at)

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap',
      padding: compact ? 0 : '10px 12px', border: compact ? 'none' : `1px solid ${LINE}`, borderRadius: '12px',
      fontSize: '13px', color: MUTED, lineHeight: 1.5,
    }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={MUTED} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 22V4M4 4h13l-2 4 2 4H4" />
      </svg>
      <span>
        {fr ? 'Proposé par ' : 'Suggested by '}
        <Link prefetch={false} href={`/${locale}/forum/u/${encodeURIComponent(credit.username)}`}
          style={{ color: BLUE, fontWeight: 700, textDecoration: 'none' }}>
          {credit.username}
        </Link>
        {submitted && <span style={{ color: MUTED }}>{` | ${fr ? 'proposé le' : 'sent on'} ${submitted}`}</span>}
        {accepted && <span style={{ color: MUTED }}>{` | ${fr ? 'accepté le' : 'accepted on'} ${accepted}`}</span>}
      </span>
    </div>
  )
}
