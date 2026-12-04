// Étapes « Comment jouer » de FlagCross (classique et du jour)
export function flagCrossSteps(locale, mode) {
  const t = (en, fr) => (locale === 'fr' ? fr : en)
  const common = [
    { title: t('A crossword made of flags', 'Des mots croisés de drapeaux'),
      text: t('Each box holds one flag. Each word (2 to 6 boxes, across or down) has a clue, such as "Africa" or "A star": every flag in the word must match it.',
        'Chaque case accueille un drapeau. Chaque mot (2 à 6 cases, horizontal ou vertical) a une définition, par exemple « Afrique » ou « Une étoile » : tous les drapeaux du mot doivent la respecter.') },
    { title: t('Crossings are worth more', 'Les cases croisées rapportent plus'),
      text: t('A box with a gold dot belongs to two words: its flag must match both clues.', 'Une case avec un point doré appartient à deux mots : son drapeau doit respecter les deux définitions.') },
    { title: t('Tap a box, then search a country', 'Touche une case, puis cherche un pays'),
      text: t('Type a few letters and pick the country. Each flag can be used only once in the grid.', 'Tape quelques lettres et choisis le pays. Chaque drapeau ne sert qu’une fois dans la grille.') },
  ]
  const classic = [
    { title: t('3 mistakes and it is over', '3 erreurs et c’est fini'),
      text: t('A flag that does not match costs a heart. Finish a grid to get a bonus and a new grid: the run goes on until you lose your 3 hearts.',
        'Un drapeau qui ne convient pas coûte un cœur. Termine une grille pour gagner un bonus et passer à la suivante : la partie continue jusqu’à la perte de tes 3 cœurs.') },
    { title: t('Points', 'Points'),
      text: t('50 points per box, 150 per crossing, half with a hint. Grid bonus: 300, plus 100 per heart left. 2 hints per grid.',
        '50 points par case, 150 par case croisée, la moitié avec un indice. Bonus de grille : 300, plus 100 par cœur restant. 2 indices par grille.') },
  ]
  const daily = [
    { title: t('Unlimited tries', 'Essais illimités'),
      text: t('The same grid for everyone, every day. Try as often as you need: green if found first time, orange on the 2nd try or with a hint, red beyond.',
        'La même grille pour tout le monde, chaque jour. Essaie autant de fois qu’il le faut : vert si trouvé du premier coup, orange au 2e essai ou avec un indice, rouge au-delà.') },
  ]
  return [...common, ...(mode === 'daily' ? daily : classic)]
}
