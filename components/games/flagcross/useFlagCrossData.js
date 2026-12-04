'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-client'

// Pays avec les données utilisées par les définitions, triés par code ISO
// (ordre stable : la grille du jour est la même pour tout le monde).
export default function useFlagCrossData() {
  const [countries, setCountries] = useState(null)
  const [user, setUser] = useState(null)
  useEffect(() => {
    const sb = createClient()
    sb.from('countries').select('iso_code, name_en, name_fr, region, colors, symbols, adopted_year')
      .then(({ data }) => setCountries((data || []).filter(c => c.iso_code && c.region).sort((a, b) => a.iso_code.localeCompare(b.iso_code))))
    sb.auth.getUser().then(({ data }) => setUser(data?.user || null))
  }, [])
  return { countries, user }
}
