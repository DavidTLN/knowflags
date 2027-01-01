// Badges des joueurs, calculés à partir de leurs statistiques (page Profil et profil public).
// agg = { total_games, best_streak, mastered, used_both_locales, best_drawing, games_per_type, submitted, accepted }

export const BADGES = [
  { id: 'first_game',    icon: 'flag',     en: 'First Game',         fr: 'Première partie',      en_d: 'Played your first game',         fr_d: 'Première partie jouée',          condition: s => s.total_games >= 1 },
  { id: 'streak_5',      icon: 'flame',    en: 'On Fire',            fr: 'En feu',               en_d: '5-game win streak',              fr_d: 'Série de 5 victoires',           condition: s => s.best_streak >= 5 },
  { id: 'streak_10',     icon: 'bolt',     en: 'Unstoppable',        fr: 'Inarrêtable',          en_d: '10-game win streak',             fr_d: 'Série de 10 victoires',          condition: s => s.best_streak >= 10 },
  { id: 'flags_10',      icon: 'flag',     en: 'Flag Collector',     fr: 'Collectionneur',       en_d: '10 flags found',                 fr_d: '10 drapeaux trouvés',            condition: s => s.mastered >= 10 },
  { id: 'flags_50',      icon: 'globe',    en: 'World Explorer',     fr: 'Explorateur',          en_d: '50 flags found',                 fr_d: '50 drapeaux trouvés',            condition: s => s.mastered >= 50 },
  { id: 'flags_100',     icon: 'medal',    en: 'Vexillologist',      fr: 'Vexillologue',         en_d: '100 flags found',                fr_d: '100 drapeaux trouvés',           condition: s => s.mastered >= 100 },
  { id: 'games_50',      icon: 'target',   en: 'Dedicated',          fr: 'Assidu',               en_d: '50 games played',                fr_d: '50 parties jouées',              condition: s => s.total_games >= 50 },
  { id: 'games_100',     icon: 'trophy',   en: 'Champion',           fr: 'Champion',             en_d: '100 games played',               fr_d: '100 parties jouées',             condition: s => s.total_games >= 100 },
  { id: 'artist',        icon: 'brush',    en: 'Artist',             fr: 'Artiste',              en_d: 'Drew a flag with 90%+ accuracy', fr_d: 'Dessiné un drapeau à 90 %+',     condition: s => s.best_drawing >= 90 },
  { id: 'perfectionist', icon: 'sparkle',  en: 'Perfectionist',      fr: 'Perfectionniste',      en_d: 'Drew a flag with 100% accuracy', fr_d: 'Dessiné un drapeau à 100 %',     condition: s => s.best_drawing >= 100 },
  { id: 'scholar',       icon: 'layers',   en: 'Scholar',            fr: 'Érudit',               en_d: 'Played 3 different games',       fr_d: 'Joué à 3 jeux différents',       condition: s => s.games_per_type >= 3 },
  { id: 'polyglot',      icon: 'message',  en: 'Polyglot',           fr: 'Polyglotte',           en_d: 'Used the site in both languages', fr_d: 'Utilisé le site dans les deux langues', condition: s => s.used_both_locales },
  { id: 'submitted_1',   icon: 'upload',   en: 'First Submission',   fr: 'Première soumission',  en_d: 'Submitted your first flag',      fr_d: 'Premier drapeau soumis',         condition: s => s.submitted >= 1 },
  { id: 'submitted_5',   icon: 'upload',   en: 'Contributor',        fr: 'Contributeur',         en_d: '5 flags submitted',              fr_d: '5 drapeaux soumis',              condition: s => s.submitted >= 5 },
  { id: 'submitted_10',  icon: 'layers',   en: 'Active Contributor', fr: 'Contributeur actif',   en_d: '10 flags submitted',             fr_d: '10 drapeaux soumis',             condition: s => s.submitted >= 10 },
  { id: 'submitted_25',  icon: 'history',  en: 'Archivist',          fr: 'Archiviste',           en_d: '25 flags submitted',             fr_d: '25 drapeaux soumis',             condition: s => s.submitted >= 25 },
  { id: 'submitted_50',  icon: 'building', en: 'Vexillographer',     fr: 'Vexillographe',        en_d: '50 flags submitted',             fr_d: '50 drapeaux soumis',             condition: s => s.submitted >= 50 },
  { id: 'accepted_1',    icon: 'check',    en: 'Verified',           fr: 'Vérifié',              en_d: 'First flag accepted',            fr_d: 'Premier drapeau accepté',        condition: s => s.accepted >= 1 },
  { id: 'accepted_5',    icon: 'star',     en: 'Trusted Source',     fr: 'Source fiable',        en_d: '5 flags accepted',               fr_d: '5 drapeaux acceptés',            condition: s => s.accepted >= 5 },
  { id: 'accepted_10',   icon: 'shield',   en: 'Expert',             fr: 'Expert',               en_d: '10 flags accepted',              fr_d: '10 drapeaux acceptés',           condition: s => s.accepted >= 10 },
  { id: 'accepted_25',   icon: 'medal',    en: 'Master Contributor', fr: 'Maître contributeur',  en_d: '25 flags accepted',              fr_d: '25 drapeaux acceptés',           condition: s => s.accepted >= 25 },
  { id: 'accepted_50',   icon: 'crown',    en: 'Flag Legend',        fr: 'Légende des drapeaux', en_d: '50 flags accepted',              fr_d: '50 drapeaux acceptés',           condition: s => s.accepted >= 50 },
]

export const unlockedBadges = (agg) => BADGES.filter(b => b.condition(agg))
