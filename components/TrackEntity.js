'use client'
// components/TrackEntity.js
//
// Rend rien. Declare l'entite de la page pour le page_view :
// <TrackEntity countryIso="ee" continent="europe" />

import { useEffect } from 'react'
import { setPageEntity } from '@/lib/pageEntity'

export default function TrackEntity({ countryIso = null, continent = null, contentId = null }) {
  useEffect(() => {
    setPageEntity({ countryIso, continent, contentId })
  }, [countryIso, continent, contentId])
  return null
}
