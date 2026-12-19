const stamps = { mahjong: 'swirl', skull: 'twist', custom: 'bear', brass: 'bonbon' };
const pieces = ['swirl', 'twist', 'bear', 'bonbon', 'ring', 'cane', 'bean', 'drop', 'heart', 'sandwich'];
const flavors = ['#fa6385', '#30b99d', '#9967dc', '#ef9c38', '#3fbcc5', '#ec658e', '#85bf49', '#5a98e7', '#f76773', '#a378d9'];

export function candyStamp(mode) {
  return `<svg class="candy-stamp" viewBox="0 0 80 80" aria-hidden="true" focusable="false"><use href="./art/draw-candy.svg#${stamps[mode]}"></use></svg>`;
}

export function candyPiece(index, className = 'candy-piece') {
  const i = index % pieces.length;
  return `<svg class="${className}" viewBox="0 0 80 80" aria-hidden="true" focusable="false"
    style="--sugar-color:${flavors[i]};--sugar-hue:${(344 + index * 137) % 360}"><use href="./art/draw-candy.svg#${pieces[i]}"></use></svg>`;
}

export function tableArt(name) {
  const box = name === 'machine' ? '0 0 200 160' : '0 0 64 64';
  return `<svg class="table-art" viewBox="${box}" aria-hidden="true" focusable="false"><use href="./art/table-kit.svg#${name}"></use></svg>`;
}

const catalogLayers = {
  cards: ['card-back', 'card-front'],
  wand: ['wand-stick', 'wand-mint', 'wand-berry'],
  gamepad: ['gamepad'],
  book: ['book-cover', 'book-pencil']
};

export function catalogArt(name) {
  const layers = catalogLayers[name].map(id =>
    `<use class="${id}" href="./art/table-kit.svg#${id}"></use>`
  ).join('');
  return `<svg class="table-art catalog-icon" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${layers}</svg>`;
}

const trails = {
  scores: ['die', 'M0 20Q18 -6 34 26Q47 4 60 26Q70 13 79 23'],
  tools: ['plane', 'M0 20C26 20 30 35 49 30C72 23 48 2 41 16C36 29 62 29 78 19'],
  games: ['star', 'M0 20Q15 2 30 20T60 20Q69 9 79 17']
};
export function catalogTrail(id) {
  const [piece, d] = trails[id];
  return `<svg class="catalog-trail" viewBox="0 0 124 40" aria-hidden="true" focusable="false">
    <path d="${d}" stroke="currentColor" stroke-linecap="round" stroke-width="2.6" stroke-dasharray="2 6" fill="none"/>
    <use href="./art/table-kit.svg#trail-${piece}"></use>
  </svg>`;
}

// The pieces move inside their illustration, away from labels and touch targets.
export function candyOrbit(left, right) {
  return `<span class="candy-orbit" aria-hidden="true">${candyPiece(left)}${candyPiece(right)}</span>`;
}
