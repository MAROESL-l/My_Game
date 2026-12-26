export const COLORS = ['红宝石','蓝宝石','祖母绿','紫水晶','钻石'];
export const KINDS = ['戒指','吊坠','耳环','王冠','胸针','手镯'];
export const GOLD = COLORS.length;
export const LIMIT = 10;
export const TARGET = 15;
export const MAX_ROUNDS = 30;
export const MAX_RESERVED = 3;
export const modes = ['人机对战','双人同屏','三人同屏','四人同屏'];

export function playerName(count, seat) {
  return count === 1 ? (seat ? '电脑' : '你') : '玩家 ' + (seat + 1);
}

const hues = COLORS.map((_, i) => i);
const sum = values => values.reduce((a, b) => a + b, 0);
const between = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const vector = (a, length, check) => Array.isArray(a) && a.length === length && Array.from(a).every(check);
const equal = (a, b) => vector(a, b.length, (n, i) => n === b[i]);
const initialBank = size => [...hues.map(() => size + 3), size + 2];

// 每个主题有六款首饰。图纸的编号、款式、折扣色和声望在调价时保持不变。
const themes = ['月芽','晨星','云霓','天琴','银河','星芒','流火','极光','星环','天穹'];
// 每行依次是声望、五种折扣色对应的图纸原价。每个价格按红、蓝、绿、紫、白排列。
// 同阶同声望使用基础版的价格档，颜色按工坊图纸分配，使五色总需求相差最多一颗。
const recipes = [
  [
    [0, [2,1,0,0,0], [0,3,0,0,0], [0,0,0,1,2], [0,0,0,0,3], [0,0,2,2,0]],
    [0, [1,0,1,1,1], [0,0,2,0,2], [1,1,1,1,0], [2,2,0,0,1], [0,0,1,3,1]],
    [0, [1,0,1,2,1], [0,1,3,0,1], [2,1,0,2,0], [2,1,1,0,1], [2,2,0,1,0]],
    [1, [0,0,0,4,0], [0,0,0,0,4], [4,0,0,0,0], [0,4,0,0,0], [0,0,4,0,0]],
    [1, [0,0,4,0,0], [0,0,0,4,0], [0,0,0,0,4], [4,0,0,0,0], [0,4,0,0,0]]
  ],
  [
    [1, [0,3,3,2,0], [3,0,2,0,2], [2,3,0,0,3], [0,3,2,2,0], [3,0,3,0,2]],
    [2, [0,5,0,0,0], [2,0,1,4,0], [0,0,0,5,0], [5,3,0,0,0], [0,0,5,0,0]],
    [2, [0,0,0,3,5], [3,0,0,0,5], [1,0,0,2,4], [2,4,0,0,1], [0,0,5,3,0]],
    [3, [6,0,0,0,0], [0,6,0,0,0], [0,0,6,0,0], [0,0,0,6,0], [0,0,0,0,6]]
  ],
  [
    [3, [0,3,5,3,3], [5,0,3,3,3], [3,5,0,3,3], [3,0,5,3,3], [3,0,3,5,3]],
    [4, [0,0,7,0,0], [3,3,0,6,0], [0,0,0,0,7], [6,3,0,0,3], [0,7,0,0,0]],
    [5, [0,7,0,3,0], [0,3,7,0,0], [3,0,0,7,0], [0,3,0,0,7], [7,0,3,0,0]]
  ]
];
const designs = [];
for (const [tier, rows] of recipes.entries()) {
  for (const [points, ...prices] of rows) {
    for (const [color,cost] of prices.entries()) {
      const n = designs.length;
      const kind = n % KINDS.length;
      const name = themes[Math.floor(n / KINDS.length)] + KINDS[kind];
      designs.push({id:n + 1, name, kind, color, tier, cost, points});
    }
  }
}

// 每种款式恰好参与两场双件展、三场三件展。
const exhibitions = [
  ['月下誓约',0,1], ['双星相映',1,2], ['流光加冕',2,3],
  ['王庭之花',3,4], ['袖间星河',4,5], ['指尖微光',5,0],
  ['黎明序曲',0,1,3], ['春夜花园',1,2,4], ['星潮',2,3,5],
  ['白昼之梦',0,3,4], ['极夜舞会',1,4,5], ['环月',0,2,5]
].map(([name,...kinds], i) => ({id:101+i, name, kinds, points:kinds.length === 2 ? 2 : 4}));

function shuffle(cards, random) {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function createGame(count = 1, random = Math.random, first = 0) {
  if (!between(count, 1, 4)) count = 1;
  const size = Math.max(2, count);
  if (!between(first, 0, size - 1)) first = 0;
  const players = Array.from({length:size}, () => ({
    gems:Array(GOLD+1).fill(0), bonus:hues.map(() => 0), score:0, reserved:[], built:[], shows:[]
  }));
  const decks = recipes.map((_, tier) => shuffle(designs.filter(c => c.tier === tier)
    .map(c => ({...c, cost:[...c.cost]})), random));
  // 开局至少有一张最低价图纸。所有随机操作均在这里完成。
  const entry = decks[0];
  const cheapest = c => sum(c.cost) === 3;
  if (!entry.slice(-3).some(cheapest)) {
    const i = entry.findIndex(cheapest);
    [entry[i], entry[entry.length-1]] = [entry[entry.length-1], entry[i]];
  }
  const market = decks.flatMap(deck => [deck.pop(), deck.pop(), deck.pop()]);
  const showDeck = shuffle(exhibitions.map(s => ({...s, kinds:[...s.kinds]})), random);
  const shows = [showDeck.pop(), showDeck.pop(), showDeck.pop()];
  return {count, players, turn:first, first, round:1, bank:initialBank(size), market, decks,
    shows, showDeck, finished:false, phase:'action'};
}

export function payment(player, card) {
  return card.cost.map((n, i) => Math.max(0, n - player.bonus[i]));
}

export function defaultPay(player, card) {
  const due = payment(player, card);
  const pay = due.map((n, i) => Math.min(n, player.gems[i]));
  return [...pay, sum(due) - sum(pay)];
}

export function canCraft(player, card) {
  return !!card && defaultPay(player, card)[GOLD] <= player.gems[GOLD];
}

export function availableKinds(player) {
  const free = KINDS.map(() => 0);
  for (const card of player.built) free[card.kind]++;
  for (const show of player.shows) for (const kind of show.kinds) free[kind]--;
  return free;
}

export function canShow(player, show) {
  if (!show) return false;
  const free = availableKinds(player);
  return show.kinds.every(kind => free[kind] > 0);
}

export function standings(state) {
  const {players} = state;
  const compare = (a,b) => players[b].score - players[a].score ||
    players[b].shows.length - players[a].shows.length || players[a].built.length - players[b].built.length;
  let rank = 1;
  return players.map((_, i) => i).sort(compare).map((seat, i, seats) => {
    if (i && compare(seats[i-1], seat)) rank = i + 1;
    return {seat, rank};
  });
}

export function takeOptions(state) {
  if (state.finished || state.phase !== 'action') return [];
  const colors = hues.filter(i => state.bank[i] > 0);
  const options = colors.length > 0 && colors.length < 3 ? [colors] : [];
  for (const [i, a] of colors.entries()) {
    if (state.bank[a] >= 4) options.push([a,a]);
    for (let j = i+1; j < colors.length; j++) {
      for (let k = j+1; k < colors.length; k++) options.push([a, colors[j], colors[k]]);
    }
  }
  return options;
}

export function canTake(state, colors) {
  if (!Array.isArray(colors) || !between(colors.length, 1, 3)) return false;
  const sorted = [...colors].sort((a,b) => a-b);
  return takeOptions(state).some(option => equal(sorted, option));
}

export function canPass(state) {
  if (state.finished || state.phase !== 'action' || takeOptions(state).length) return false;
  const player = state.players[state.turn];
  if (player.reserved.length < MAX_RESERVED && (state.market.some(Boolean) || state.decks.some(d => d.length))) return false;
  return !state.market.concat(player.reserved).some(card => canCraft(player,card));
}

// 执行一步时只修改本次副本。牌和展览本身始终只读。
function mainAction(game, player, action) {
  const {bank, market, decks} = game;
  if (action.type === 'pass') return canPass(game);
  if (action.type === 'take') {
    if (!canTake(game, action.colors)) return false;
    for (const i of action.colors) { bank[i]--; player.gems[i]++; }
    return true;
  }
  const slot = market.findIndex(c => c && c.id === action.id);
  if (action.type === 'reserve') {
    if (player.reserved.length >= MAX_RESERVED) return false;
    if (action.tier !== undefined) {
      if (action.id !== undefined || !between(action.tier, 0, 2) || !decks[action.tier].length) return false;
      player.reserved.push(decks[action.tier].pop());
    } else {
      if (slot < 0) return false;
      player.reserved.push(market[slot]);
    }
    if (bank[GOLD]) { bank[GOLD]--; player.gems[GOLD]++; }
  } else if (action.type === 'craft') {
    const card = market[slot] || player.reserved.find(c => c.id === action.id);
    if (!card) return false;
    const due = payment(player,card);
    const pay = action.pay === undefined ? defaultPay(player,card) : action.pay;
    if (!vector(pay, GOLD+1, (n,i) => between(n, 0, player.gems[i])) ||
        due.some((n,i) => pay[i] > n) || sum(pay) !== sum(due)) return false;
    pay.forEach((n,i) => { bank[i] += n; player.gems[i] -= n; });
    if (slot < 0) player.reserved = player.reserved.filter(c => c.id !== card.id);
    player.built.push(card);
    player.bonus[card.color]++;
    player.score += card.points;
  } else return false;
  if (slot >= 0) market[slot] = decks[market[slot].tier].pop() || null;
  return true;
}

export function play(state, action) {
  if (state.finished || !action) return state;
  const {turn, phase} = state;
  const p = state.players[turn];
  const player = {...p, gems:[...p.gems], bonus:[...p.bonus], built:[...p.built],
    reserved:[...p.reserved], shows:[...p.shows]};
  const game = {...state, players:[...state.players], bank:[...state.bank], market:[...state.market],
    decks:state.decks.map(d => [...d]), shows:[...state.shows], showDeck:[...state.showDeck]};
  game.players[turn] = player;
  if (phase === 'action') {
    if (!mainAction(game,player,action)) return state;
    if (sum(player.gems) > LIMIT) return {...game, phase:'return'};
  } else if (phase === 'return') {
    const {amounts} = action;
    if (action.type !== 'return' || !vector(amounts, GOLD+1, (n,i) => between(n,0,player.gems[i]))
        || sum(amounts) !== sum(player.gems) - LIMIT) return state;
    amounts.forEach((n,i) => { player.gems[i] -= n; game.bank[i] += n; });
  } else if (phase === 'show') {
    if (action.type === 'show') {
      const slot = game.shows.findIndex(s => s.id === action.id);
      const show = game.shows[slot];
      if (!canShow(player,show)) return state;
      player.shows.push(show);
      player.score += show.points;
      if (game.showDeck.length) game.shows[slot] = game.showDeck.pop();
      else game.shows.splice(slot,1);
    } else if (action.type !== 'skip') return state;
  } else return state;

  if (phase !== 'show' && game.shows.some(s => canShow(player,s))) return {...game, phase:'show'};
  game.turn = (turn + 1) % game.players.length;
  if (game.turn === game.first) {
    if (game.round >= MAX_ROUNDS || game.players.some(p => p.score >= TARGET)) {
      return {...game, finished:true, phase:'finished'};
    }
    game.round++;
  }
  return {...game, phase:'action'};
}

// 旧局只更新图纸价格，保留牌序、已支付的宝石、已获折扣及当前回合。
export function readGame(raw, previousPrices = false) {
  if (!raw) return null;
  try {
    const state = JSON.parse(raw);
    if (previousPrices) {
      const zones = [state.market, ...state.decks, ...state.players.flatMap(p => [p.reserved, p.built])];
      for (const cards of zones) {
        for (const card of cards) {
          if (card) card.cost = [...designs[card.id-1].cost];
        }
      }
    }
    return validGame(state) ? state : null;
  } catch { return null; }
}

// 只接收与原始牌库相符的存档。所有牌、联展和宝石在各区域间守恒。
export function validGame(state) {
  if (!state || !between(state.count, 1, 4)) return false;
  const {players, turn, first, round, bank, market, decks, shows, showDeck, phase, finished} = state;
  const size = Math.max(state.count, 2);
  if (!between(turn, 0, size-1) || !between(first, 0, size-1) || !between(round, 1, MAX_ROUNDS)
      || !['action','return','show','finished'].includes(phase) || finished !== (phase === 'finished')
      || (finished && turn !== first)) return false;
  const supply = initialBank(size);
  if (!vector(bank, supply.length, (n,i) => between(n, 0, supply[i]))) return false;
  const totals = [...bank];
  const ids = new Set();
  function validCard(c) {
    if (!c || !between(c.id, 1, designs.length) || ids.has(c.id)) return false;
    ids.add(c.id);
    const original = designs[c.id-1];
    return c.name === original.name && c.color === original.color && c.kind === original.kind
      && c.tier === original.tier && c.points === original.points && equal(c.cost, original.cost);
  }
  function validShow(s) {
    if (!s || !Number.isInteger(s.id) || ids.has(s.id)) return false;
    const original = exhibitions.find(e => e.id === s.id);
    ids.add(s.id);
    return !!original && s.name === original.name && s.points === original.points && equal(s.kinds, original.kinds);
  }
  const list = (a, max, check) => Array.isArray(a) && a.length <= max && Array.from(a).every(check);
  if (!vector(decks, 3, (deck,tier) => list(deck, recipes[tier].length * GOLD - 3, c => validCard(c) && c.tier === tier))
      || !vector(market, 9, (c,i) => {
        const tier = Math.floor(i/3);
        return c === null ? decks[tier].length === 0 : validCard(c) && c.tier === tier;
      })
      || !list(showDeck, exhibitions.length-3, validShow) || !list(shows, 3, validShow)
      || (showDeck.length && shows.length < 3)) return false;

  // 非零先手也从第 1 轮开始。归还、参展时该玩家已经做过本轮主行动。
  const order = seat => (seat - first + size) % size;
  if (!vector(players, size, (p, seat) => {
    const acted = finished || order(seat) < order(turn) || (seat === turn && phase !== 'action');
    const moves = round - 1 + Number(acted);
    if (!p || !vector(p.gems, supply.length, (n,i) => between(n,0,supply[i]))
        || !list(p.reserved, MAX_RESERVED, validCard) || !list(p.built, moves - p.reserved.length, validCard)
        || !list(p.shows, moves, validShow)) return false;
    const gems = sum(p.gems);
    if (seat === turn && phase === 'return' ? !between(gems, LIMIT+1, LIMIT+3) : gems > LIMIT) return false;
    if (gems > 3 * (moves - p.built.length - p.reserved.length) + p.reserved.length) return false;
    p.gems.forEach((n,i) => { totals[i] += n; });
    const bonus = hues.map(() => 0);
    for (const c of p.built) bonus[c.color]++;
    return equal(p.bonus, bonus) && availableKinds(p).every(n => n >= 0)
      && p.score === sum([...p.built, ...p.shows].map(c => c.points))
      && p.score < TARGET + 9 && (p.score < TARGET || acted);
  })) return false;
  if (ids.size !== designs.length + exhibitions.length || !equal(totals, supply)) return false;
  if (phase === 'show' && !shows.some(s => canShow(players[turn], s))) return false;
  if (phase === 'return' && players[turn].score >= TARGET) return false;
  return !finished || round === MAX_ROUNDS || players.some(p => p.score >= TARGET);
}
