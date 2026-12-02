import CityDetailPage from '@/components/cities/CityDetailPage'
import { createClient } from '@/lib/supabase-server'

const BASE_URL = 'https://knowflags.com'

// Rendu statique à la première visite (ISR), puis mis en cache une heure.
// Liste vide : aucune ville pré-calculée à la compilation, chacune l'est à la demande.
export const revalidate = 3600
export function generateStaticParams() {
  return []
}

export async function generateMetadata({ params }) {
  const { slug, locale } = await params
  const isFr = locale === 'fr'

  try {
    const supabase = await createClient()
    const { data: city } = await supabase
      .from('flag_taxonomy')
      .select('name_en, name_fr, country:country_id(name_en, name_fr)')
      .eq('slug', slug).eq('flag_type', 'city').single()

    if (!city) throw new Error('not found')

    const name = isFr ? (city.name_fr || city.name_en) : city.name_en
    const country = city.country ? (isFr ? (city.country.name_fr || city.country.name_en) : city.country.name_en) : ''
    const where = country ? `, ${country}` : ''

    const title = isFr
      ? `Drapeau de ${name}${where} - couleurs et signification`
      : `${name} Flag${where} - Colors & Meaning`
    const description = isFr
      ? `Découvrez le drapeau de ${name}${where} : couleurs, symboles et signification.`
      : `Explore the flag of ${name}${where}: colors, symbols and meaning.`
    const pageUrl = `${BASE_URL}/${locale}/flags/cities/${slug}`

    return {
      title,
      description,
      alternates: {
        canonical: pageUrl,
        languages: {
          en: `${BASE_URL}/en/flags/cities/${slug}`,
          fr: `${BASE_URL}/fr/flags/cities/${slug}`,
          'x-default': `${BASE_URL}/en/flags/cities/${slug}`,
        },
      },
      openGraph: {
        title, description, url: pageUrl, siteName: 'Knowflags',
        locale: isFr ? 'fr_FR' : 'en_US', type: 'article',
      },
      twitter: { card: 'summary_large_image', title, description },
    }
  } catch {
    return {
      title: isFr ? 'Drapeau de ville' : 'City Flag',
      description: isFr
        ? 'Découvrez les drapeaux des villes du monde sur Knowflags.'
        : 'Discover city flags from around the world on Knowflags.',
    }
  }
}

export default async function Page({ params }) {
  const { slug, locale } = await params
  const isFr = locale === 'fr'

  let jsonLd = null
  try {
    const supabase = await createClient()
    const { data: city } = await supabase
      .from('flag_taxonomy')
      .select('name_en, name_fr, image_path, country:country_id(name_en, name_fr)')
      .eq('slug', slug).eq('flag_type', 'city').single()

    if (city) {
      const name = isFr ? (city.name_fr || city.name_en) : city.name_en
      jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: isFr ? `Drapeau de ${name}` : `Flag of ${name}`,
        image: city.image_path ? (/^https?:\/\//.test(city.image_path) ? city.image_path : `${BASE_URL}${city.image_path}`) : undefined,
        url: `${BASE_URL}/${locale}/flags/cities/${slug}`,
        publisher: {
          '@type': 'Organization', name: 'Knowflags', url: BASE_URL,
          logo: { '@type': 'ImageObject', url: `${BASE_URL}/logo.svg` },
        },
        about: { '@type': 'City', name },
      }
    }
  } catch { /* noop */ }

  return (
    <>
      {jsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      )}
      <CityDetailPage slug={slug} />
    </>
  )
}