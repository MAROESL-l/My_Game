const digits = '一二三四五六七八九';
const winds = ['东风', '南风', '西风', '北风', '红中', '发财', '白板'];
const suits = { m: '万', p: '筒', s: '条' };
const ink = { b: '#17518c', g: '#087355', r: '#c43145' };
const face = '<rect x=".75" y="1" width="30.5" height="45" rx="4.5" fill="#78d9b3" stroke="#418e78" stroke-width="1.4"/>' +
  '<rect x=".75" y=".75" width="30.5" height="40.5" rx="4.5" fill="#fffcef" stroke="#86af99" stroke-width="1.4"/>' +
  '<path d="M4 6q0-2.5 2.5-2.5H26" fill="none" stroke="white" stroke-width="2" stroke-linecap="round"/>';

const grid = (xs, ys) => ys.flatMap(y => xs.map(x => [x, y]));
const sixSticks = grid([8, 16, 24], [12, 30]);
const dots = {
  2: [[16, 12], [16, 30]],
  3: [[8, 10], [16, 21], [24, 32]],
  4: grid([9.5, 22.5], [12, 30]),
  5: [[9, 10], [23, 10], [16, 21], [9, 32], [23, 32]],
  6: grid([10, 22], [9, 21, 33]),
  7: [[8, 8], [16, 12], [24, 16], ...grid([10, 22], [24, 34])],
  8: grid([10, 22], [7.5, 16.5, 25.5, 34.5]),
  9: grid([7.5, 16, 24.5], [10, 21, 32])
};
const sticks = {
  ...dots,
  3: [[16, 12], [9, 30], [23, 30]],
  6: sixSticks,
  7: [[16, 10], ...grid([8, 16, 24], [21, 32])],
  8: grid([6.5, 13, 19, 25.5], [13, 29])
};
const colors = {
  p: ['', '', 'gb', 'gbr', 'bggb', 'bgrgb', 'ggrrrr', 'gggbbbb', 'bbbbbbbb', 'bbbrrrggg'],
  s: ['', '', 'gg', 'bgg', 'gbbg', 'ggrgg', 'gbggbg', 'rgbggbg', 'gggggggg', 'grggrggrg']
};

function circles(n) {
  if (n === 1) return '<g transform="translate(16 21)"><circle r="11.1" fill="none" stroke="#087355" stroke-width="2.5"/>' +
    Array.from({length: 8}, (_, i) => `<ellipse cy="-7.4" rx="1.6" ry="2.7" fill="#17518c" transform="rotate(${i * 45})"/>`).join('') +
    '<circle r="3.8" fill="#c43145"/><circle r="1" fill="white"/></g>';
  const radius = [0, 0, 6.5, 5.1, 5, 4.6, 4.8, 3.7, 3.8, 3.6][n];
  return dots[n].map(([x, y], i) =>
    `<g transform="translate(${x} ${y}) scale(${radius})" fill="${ink[colors.p[n][i]]}">` +
    '<circle r="1"/><circle r=".53" fill="none" stroke="#fffcef" stroke-width=".27"/></g>'
  ).join('');
}

function bamboo(n) {
  if (n === 1) return '<path d="M19 9l10 3-9 2" fill="#c43145"/><path d="M16 8l-5-4 1 6M18 8l2-5 1 6" fill="#17518c"/>' +
    '<path d="M4 37Q7 22 13 17C7 7 20 3 22 12Q18 14 20 16C32 25 18 31 13 28L9 37Z" fill="#087355"/>' +
    '<path d="M17 18Q4 20 6 30Q16 27 17 18Z" fill="#17518c" stroke="#fffcef" stroke-width="1.2"/>' +
    '<circle cx="17.5" cy="11.5" r="1.7" fill="white"/><path d="M19 30v4h5" fill="none" stroke="#c43145" stroke-width="2"/>';
  const height = n === 8 ? 12 : n >= 7 ? 9 : n === 5 ? 10 : 14;
  return sticks[n].map(([x, y], i) => {
    const angle = n === 8 ? (i % 2 === 0 ? 23 : -23) * (i < 4 ? 1 : -1) : 0;
    return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(1 ${height / 12})" fill="${ink[colors.s[n][i]]}">` +
      '<rect x="-2" y="-6" width="4" height="12" rx="1.3"/><rect x="-2.8" y="-1" width="5.6" height="2" rx=".7"/>' +
      '<path d="M-.6-4v2m0 4v2" stroke="#fffcef" stroke-width=".8"/></g>';
  }).join('');
}

function glyph(text, y, size, color) {
  return `<text x="16" y="${y}" font-size="${size}" fill="${color}" text-anchor="middle" font-weight="800">${text}</text>`;
}

function mark(suit, n) {
  if (suit === 'm') return glyph(digits[n - 1], 17.5, 18, '#263a50') + glyph('万', 36, 18, ink.r);
  if (suit === 'p') return circles(n);
  if (suit === 's') return bamboo(n);
  if (n === 7) return '<rect x="6.5" y="7.5" width="19" height="27" rx="1.5" stroke="#17518c" stroke-width="3" fill="none"/>';
  return glyph('东南西北中發'[n - 1], 30, 25, n === 5 ? ink.r : n === 6 ? ink.g : '#263a50');
}

// Examples use compact suit notation, e.g. ['123m', '456s', '777p', '111z', '55z'].
let handId = 0;
export function tileHand(groups) {
  const prefix = 'mj-hand-' + ++handId + '-';
  const definitions = new Map();
  const tiles = [];
  const labels = [];
  let x = 0;
  for (const group of groups) {
    if (!/^(?:[1-9]+[mps]|[1-7]+z)$/.test(group)) continue;
    const suit = group.at(-1);
    const names = [];
    if (x) x += 4;
    for (const digit of group.slice(0, -1)) {
      const n = Number(digit);
      const id = prefix + suit + digit;
      if (!definitions.has(id)) definitions.set(id, `<g id="${id}">${face}${mark(suit, n)}</g>`);
      tiles.push(`<use href="#${id}" x="${x}"/>`);
      names.push(suit === 'z' ? winds[n - 1] : digits[n - 1] + suits[suit]);
      x += 34;
    }
    labels.push(names.join(' '));
  }
  if (!tiles.length) return '';
  return `<svg xmlns="http://www.w3.org/2000/svg" class="mj-hand" viewBox="0 0 ${x - 2} 47" role="img" aria-label="示例牌，${labels.join('，')}">` +
    `<defs>${[...definitions.values()].join('')}</defs>${tiles.join('')}</svg>`;
}
