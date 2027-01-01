// lib/thematicFlags.js
//
// Taxonomy of the "thematic" flags (table public.thematic_flags): four
// umbrellas (fiction has its own since Dec 2026), their categories, then subtypes. Shared by the header menu,
// the listing and detail pages, the Suggest a flag form and the admin approval.

export const GROUPS = [
  {
    key: 'beliefs', umbrella: 'identity',
    en: 'Identity, Beliefs & Movements', fr: 'Identités, croyances et mouvements',
    descEn: 'Flags representing who people are, what they believe in and what they stand for.',
    descFr: 'Les drapeaux de ce que les gens sont, de ce qu’ils croient et de ce qu’ils défendent.',
    categories: ['movements', 'identity', 'religious'],
  },
  {
    key: 'institutions', umbrella: 'institutions',
    en: 'Organisations & Institutions', fr: 'Organisations et institutions',
    descEn: 'Flags representing organised entities and activities.',
    descFr: 'Les drapeaux des entités et activités organisées.',
    categories: ['international', 'governmental', 'sports'],
  },
  {
    key: 'special', umbrella: 'special',
    en: 'Special Purpose Flags', fr: 'Drapeaux à usage particulier',
    descEn: 'Flags serving specific functions or symbolic purposes.',
    descFr: 'Les drapeaux qui remplissent une fonction précise ou un rôle symbolique.',
    categories: ['functional', 'ceremonial'],
  },
  {
    key: 'fictional', umbrella: 'fictional',
    en: 'Fictional Flags', fr: 'Drapeaux de fiction',
    descEn: 'Flags from films, series, video games and books, micronations and imagined designs.',
    descFr: 'Drapeaux de films, séries, jeux vidéo et livres, micronations et créations imaginaires.',
    categories: ['fictional'],
  },
]

export const CATEGORIES = {
  movements:     { en: 'Movements, Causes & Political', fr: 'Mouvements, causes et politique', descEn: 'Beliefs, political ambitions, activism and collective causes.', descFr: 'Convictions, ambitions politiques, militantisme et causes collectives.' },
  identity:      { en: 'Identity & Communities', fr: 'Identités et communautés', descEn: 'A shared identity, heritage or sense of belonging.', descFr: 'Une identité, un héritage ou un sentiment d’appartenance partagés.' },
  religious:     { en: 'Religious & Spiritual', fr: 'Religions et spiritualités', descEn: 'Faiths, religious traditions and spiritual beliefs.', descFr: 'Fois, traditions religieuses et croyances spirituelles.' },
  international: { en: 'International Organisations', fr: 'Organisations internationales', descEn: 'Unions, alliances and agencies that bring countries together.', descFr: 'Unions, alliances et agences qui réunissent des pays.' },
  governmental:  { en: 'Governmental & Military', fr: 'Gouvernement et armée', descEn: 'Ensigns, standards and flags of offices and armed forces.', descFr: 'Pavillons, étendards et drapeaux des fonctions officielles et des armées.' },
  sports:        { en: 'Sports & Commercial', fr: 'Sport et commerce', descEn: 'Sporting bodies, events, companies and brands.', descFr: 'Instances sportives, événements, entreprises et marques.' },
  functional:    { en: 'Functional & Signalling', fr: 'Signalisation et usages pratiques', descEn: 'Flags that pass on a message: signals, warnings, races, truce.', descFr: 'Les drapeaux qui transmettent un message : signaux, alertes, courses, trêve.' },
  ceremonial:    { en: 'Ceremonial & Heraldic', fr: 'Cérémonie et héraldique', descEn: 'Banners of arms, personal and ceremonial flags.', descFr: 'Bannières armoriées, drapeaux personnels et de cérémonie.' },
  fictional:     { en: 'Fictional & Conceptual', fr: 'Fiction et concepts', descEn: 'Flags from films, series, games and books, micronations and imagined designs.', descFr: 'Drapeaux de films, séries, jeux et livres, micronations et créations imaginaires.' },
}

export const SUBTYPES = {
  movements: {
    political_party: ['Political parties', 'Partis politiques'], ideology: ['Political ideologies', 'Idéologies politiques'],
    independence: ['Independence movements', 'Mouvements indépendantistes'], autonomist: ['Autonomist movements', 'Mouvements autonomistes'],
    revolutionary: ['Revolutionary movements', 'Mouvements révolutionnaires'], resistance: ['Resistance movements', 'Mouvements de résistance'],
    civil_rights: ['Civil rights', 'Droits civiques'], lgbtq: ['LGBTQ+ movements', 'Mouvements LGBTQ+'], feminist: ['Feminist movements', 'Mouvements féministes'],
    environmental: ['Environmental movements', 'Mouvements écologistes'], peace: ['Peace movements', 'Mouvements pacifistes'],
    labour: ['Labour & trade unions', 'Mouvement ouvrier et syndicats'], humanitarian: ['Humanitarian causes', 'Causes humanitaires'],
    pan_national: ['Pan-national movements', 'Mouvements pan-nationaux'], protest: ['Protest movements', 'Mouvements de contestation'],
  },
  identity: {
    ethnic: ['Ethnic groups', 'Groupes ethniques'], indigenous: ['Indigenous peoples', 'Peuples autochtones'], stateless_nation: ['Stateless nations', 'Nations sans État'],
    cultural: ['Cultural communities', 'Communautés culturelles'], linguistic: ['Linguistic communities', 'Communautés linguistiques'], diaspora: ['Diasporas', 'Diasporas'],
    sexual_orientation: ['Sexual orientations', 'Orientations sexuelles'], gender_identity: ['Gender identities', 'Identités de genre'],
    disability: ['Disability communities', 'Communautés handicapées'], neurodiversity: ['Neurodiversity', 'Neurodiversité'],
    subculture: ['Lifestyles & subcultures', 'Modes de vie et sous-cultures'], professional: ['Professional communities', 'Communautés professionnelles'],
  },
  religious: {
    religion: ['Religions', 'Religions'], denomination: ['Denominations', 'Confessions'], institution: ['Religious institutions', 'Institutions religieuses'],
    order: ['Religious orders', 'Ordres religieux'], spiritual: ['Spiritual movements', 'Mouvements spirituels'], community: ['Religious communities', 'Communautés religieuses'],
    ceremonial: ['Ceremonial flags', 'Drapeaux cérémoniels'], historical_banner: ['Historical banners', 'Bannières historiques'],
    secular: ['Secular & non-religious', 'Laïcité et non-croyance'], interfaith: ['Interfaith', 'Interreligieux'],
  },
  international: {
    peace_security: ['Peace & security', 'Paix et sécurité'], political_economic: ['Political & economic', 'Politique et économie'], defence: ['Defence alliances', 'Alliances militaires'],
    continental: ['Continental unions', 'Unions continentales'], regional: ['Regional unions', 'Unions régionales'], culture: ['Education & culture', 'Éducation et culture'],
    trade: ['Trade & economy', 'Commerce et économie'], science: ['Science & technology', 'Science et technologie'], transport: ['Transport', 'Transport'],
    justice: ['Justice & law', 'Justice et droit'], social: ['Social', 'Social'], health: ['Health', 'Santé'], other: ['Other', 'Autres'],
  },
  governmental: {
    civil_ensign: ['Civil ensigns', 'Pavillons civils'], state_ensign: ['State ensigns', 'Pavillons d’État'], naval_ensign: ['Naval ensigns', 'Pavillons de guerre'],
    naval_jack: ['Naval jacks', 'Pavillons de beaupré'], military_standard: ['Military standards', 'Étendards militaires'], rank: ['Rank & command flags', 'Marques de commandement'],
    royal_standard: ['Royal standards', 'Étendards royaux'], presidential_standard: ['Presidential standards', 'Étendards présidentiels'],
    diplomatic: ['Diplomatic flags', 'Drapeaux diplomatiques'], government_agency: ['Government agencies', 'Administrations'],
  },
  sports: {
    sports_club: ['Sports clubs', 'Clubs sportifs'], sports_federation: ['Sports federations', 'Fédérations sportives'], sporting_event: ['Sporting events', 'Événements sportifs'],
    sports_team: ['Sports teams', 'Équipes'], supporters: ['Supporter groups', 'Groupes de supporters'], company: ['Companies', 'Entreprises'], brand: ['Brands', 'Marques'],
    shipping: ['Shipping companies', 'Compagnies maritimes'], airline: ['Airlines', 'Compagnies aériennes'], education: ['Educational institutions', 'Établissements d’enseignement'],
    media: ['Entertainment & media', 'Divertissement et médias'], festival: ['Festivals & events', 'Festivals et événements'],
  },
  functional: {
    maritime_signal: ['Maritime signal flags', 'Pavillons de signalisation'], warning: ['Warning & safety', 'Alerte et sécurité'], racing: ['Racing flags', 'Drapeaux de course'],
    distress: ['Distress & emergency', 'Détresse et urgence'], symbolic: ['Symbolic flags', 'Drapeaux symboliques'],
  },
  ceremonial: {
    ceremonial: ['Ceremonial flags', 'Drapeaux de cérémonie'], heraldic: ['Heraldic banners', 'Bannières héraldiques'], personal: ['Personal & family flags', 'Drapeaux personnels et familiaux'],
    historical_banner: ['Historical banners', 'Bannières historiques'],
  },
  fictional: {
    film: ['Films', 'Films'], tv: ['TV series', 'Séries'], video_game: ['Video games', 'Jeux vidéo'], book: ['Books', 'Livres'], comic: ['Comics', 'Bandes dessinées'],
    anime: ['Anime & animation', 'Anime et animation'], internet: ['Internet fiction', 'Fiction en ligne'], advertising: ['Advertising', 'Publicité'],
    micronation: ['Micronations', 'Micronations'], conceptual: ['Concepts & proposals', 'Concepts et propositions'],
  },
}

export const MEDIA = {
  film: ['Film', 'Film'], tv: ['TV series', 'Série'], video_game: ['Video game', 'Jeu vidéo'], book: ['Book', 'Livre'], comic: ['Comic', 'Bande dessinée'],
  anime: ['Anime & animation', 'Anime et animation'], internet: ['Internet fiction', 'Fiction en ligne'], advertising: ['Advertising', 'Publicité'],
}

export const ENTITIES = {
  nation: ['Nations & territories', 'Nations et territoires'], empire: ['Empires & alliances', 'Empires et alliances'], faction: ['Factions & movements', 'Factions et mouvements'],
  military: ['Military forces', 'Forces armées'], house: ['Noble houses & clans', 'Maisons et clans'], organisation: ['Organisations', 'Organisations'],
  corporation: ['Corporations', 'Entreprises'], ship: ['Ships & pirate crews', 'Navires et équipages'], person: ['Personal flags', 'Drapeaux personnels'], place: ['Places', 'Lieux'],
}

export const CANONICITY = {
  canonical: ['Canonical', 'Canonique'], official_supplementary: ['Official supplementary material', 'Matériel officiel complémentaire'],
  reconstructed: ['Reconstructed', 'Reconstitué'], fan_made: ['Fan-made', 'Création de fans'],
}

export const STATUS = {
  temporal_status: { current: ['Current', 'Actuel'], historical: ['Historical', 'Historique'] },
  adoption_status: { adopted: ['Adopted', 'Adopté'], proposed: ['Proposed', 'Proposé'], rejected: ['Rejected', 'Rejeté'] },
  official_status: { official: ['Official', 'Officiel'], unofficial: ['Unofficial', 'Non officiel'], disputed: ['Disputed', 'Contesté'] },
  geo_scope: { local: ['Local', 'Local'], regional: ['Regional', 'Régional'], national: ['National', 'National'], international: ['International', 'International'], global: ['Global', 'Mondial'] },
  reality: { real: ['Real-world', 'Réel'], fictional: ['Fictional', 'Fictif'], conceptual: ['Conceptual', 'Conceptuel'] },
  usage: { civil: ['Civil', 'Civil'], military: ['Military', 'Militaire'], governmental: ['Governmental', 'Gouvernemental'], ceremonial: ['Ceremonial', 'Cérémoniel'], commercial: ['Commercial', 'Commercial'] },
}

export const groupByKey = (k) => GROUPS.find(g => g.key === k) || null
export const groupOfCategory = (cat) => GROUPS.find(g => g.categories.includes(cat)) || null
export const groupOfUmbrella = (u) => GROUPS.find(g => g.umbrella === u) || null
export const pick = (pair, locale) => (pair ? (locale === 'fr' ? pair[1] : pair[0]) : null)
export const subtypeLabel = (cat, sub, locale) => pick(SUBTYPES[cat]?.[sub], locale)
export const flagHref = (locale, row) => `/${locale}/flags/${groupOfUmbrella(row.umbrella)?.key || 'special'}/${row.slug}`

export const THEMATIC_SELECT =
  'id, slug, umbrella, category, subtype, name_en, name_fr, summary_en, summary_fr, image_url, adopted_year, colors, ' +
  'reality, fiction_media, fiction_universe, fiction_entity, first_appearance, temporal_status, official_status, sort_order, created_at'
