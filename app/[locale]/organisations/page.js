// app/[locale]/organisations/page.js
//
// The organisations list moved to the "Organisations & Institutions" family
// (public.thematic_flags). Permanent redirect so old links and search results
// keep working.

import { permanentRedirect } from 'next/navigation'

export default async function Page({ params }) {
  const { locale } = await params
  permanentRedirect(`/${locale}/flags/institutions?category=international`)
}
