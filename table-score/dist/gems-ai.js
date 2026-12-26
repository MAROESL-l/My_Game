import {
  GOLD, LIMIT, MAX_RESERVED, MAX_ROUNDS, TARGET, availableKinds, canCraft, canShow, payment, takeOptions
} from './gems-engine.js?v=1.22.0';

const sum = items => items.reduce((total, n) => total + n, 0);
const showGain = (shows, kinds, kind) => Math.max(0, ...shows
  .filter(show => show.kinds.every(i => i === kind || kinds[i]))
  .map(show => show.points));

// 只估计桌面与自己手中的图纸。提前推演 play 会泄露下一张牌或联展。
function plansFor(state, player) {
  const market = state.market.filter(Boolean);
  const cards = [...market, ...player.reserved];
  const kinds = availableKinds(player);
  const rivals = state.players.filter(p => p !== player);
  return cards.map(card => {
    const cost = payment(player, card);
    const gain = card.points + showGain(state.shows, kinds, card.kind);
    const progress = !kinds[card.kind] && state.shows.some(s => s.kinds.includes(card.kind));
    const discount = cards.filter(c => c !== card && c.cost[card.color] > player.bonus[card.color]).length;
    const value = gain + .8 + .12 * discount + (progress ? .45 : 0) - .14 * sum(cost);
    let block = 0;
    if (market.includes(card)) {
      for (const rival of rivals) {
        if (!canCraft(rival, card)) continue;
        const points = card.points + showGain(state.shows, availableKinds(rival), card.kind);
        block = Math.max(block, rival.score + points >= TARGET ? 6 : points * .18);
      }
    }
    return {card, cost, gain, value, block};
  });
}

function missing(cost, gems) {
  const shortage = cost.reduce((n, price, i) => n + Math.max(0, price - gems[i]), 0);
  return Math.max(0, shortage - gems[GOLD]);
}

// 保住最接近完成的高价值作品，同时给备用方案和通用黄金留一点权重。
function handValue(plans, gems) {
  const values = plans.map(({cost, value}) => {
    const gap = missing(cost, gems);
    return value / (2 + gap * .7) - gap * .1;
  }).sort((a,b) => b - a);
  return (values[0] || 0) + .22 * (values[1] || 0) + gems[GOLD] * .1;
}

function trim(plans, gems) {
  const kept = [...gems];
  while (sum(kept) > LIMIT) {
    let drop, best = -Infinity;
    for (let i = 0; i < kept.length; i++) {
      if (!kept[i]) continue;
      kept[i]--;
      const value = handValue(plans, kept);
      if (value > best) { best = value; drop = i; }
      kept[i]++;
    }
    kept[drop]--;
  }
  return kept;
}

export function chooseMove(state) {
  if (state.finished) return null;
  const player = state.players[state.turn];
  if (state.phase === 'show') {
    const show = state.shows.filter(s => canShow(player, s)).sort((a,b) => b.points - a.points)[0];
    return show ? {type:'show', id:show.id} : {type:'skip'};
  }
  const plans = plansFor(state, player);
  if (state.phase === 'return') {
    const kept = trim(plans, player.gems);
    return {type:'return', amounts:player.gems.map((n, i) => n - kept[i])};
  }

  let best, bestValue = -Infinity;
  function consider(action, value) {
    if (value > bestValue) { best = action; bestValue = value; }
  }
  const last = state.round >= MAX_ROUNDS || state.players.some(p => p.score >= TARGET);
  const future = plans.filter(p => missing(p.cost, player.gems));
  function collect(colors) {
    const gems = [...player.gems];
    for (const i of colors) gems[i]++;
    const kept = trim(plans, gems);
    return handValue(future, kept) + .08 * (sum(kept) - sum(player.gems));
  }
  for (const colors of takeOptions(state)) consider({type:'take', colors}, collect(colors));

  const room = player.reserved.length < MAX_RESERVED;
  const gold = room && state.bank[GOLD] ? collect([GOLD]) : 0;
  for (const {card, gain, value, block, cost} of plans) {
    if (canCraft(player, card)) {
      // 收官时以当轮能实际拿到的声望为先。
      const final = last || player.score + gain >= TARGET;
      consider({type:'craft', id:card.id}, final ? 100 + 10 * gain + block : value + block);
    } else if (room && state.market.includes(card)) {
      const bonus = value / (1 + missing(cost, player.gems)) * .18;
      consider({type:'reserve', id:card.id}, gold + bonus + block - .45);
    }
  }
  // 同级牌库有余牌时市场必有明牌，无需读取暗牌。
  return best || {type:'pass'};
}
