'use client'

// Synchronise les défis du jour d'un membre (voir lib/dailySync.js) au chargement
// et juste après la connexion. Ne rend rien. Monté une fois dans le layout.

import { useEffect } from 'react'
import { createClient } from '@/lib/supabase-client'
import { syncDaily } from '@/lib/dailySync'

export default function DailySyncProvider() {
  useEffect(() => {
    const id = setTimeout(() => { syncDaily() }, 1500)
    const { data } = createClient().auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') syncDaily({ force: true })
    })
    return () => { clearTimeout(id); data?.subscription?.unsubscribe() }
  }, [])
  return null
}
