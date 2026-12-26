import {
  SPECIES, GOLD, TARGET, MAX_ROUNDS, MAX_RESERVED, LIMIT, payment, defaultPay,
  canCatch, canEvolve, takeOptions
} from './spirits-engine.js?v=1.23.0';

const sum = a => a.reduce((n,v) => n+v,0);
const missing = (cost,gems) => Math.max(0,cost.reduce((n,v,i) => n+Math.max(0,v-gems[i]),0)-gems[GOLD]);

// 只根据明牌、对方已公开的队伍和自己的预留做选择。不能预演补牌。
function plansFor(g,p) {
  const options = [];
  g.market.forEach((id,slot) => {
    if (id !== null) options.push({id,slot});
  });
  p.reserved.forEach((id,hand) => options.push({id,hand}));
  return options.map(source => {
    const s = SPECIES[source.id];
    const cost = payment(p,s.id);
    const useful = options.filter(o => SPECIES[o.id].cost[s.color] > p.bonus[s.color]).length;
    const value = s.points + (0.3 + useful*.12)*s.bonus - .11*sum(cost);
    const threat = source.slot !== undefined && g.players.some(other =>
      other !== p && other.score + s.points >= TARGET && canCatch(other,s.id));
    return {...source,cost,value,threat};
  });
}

// 兼顾最有希望的两次捕捉，避免只为一张高价牌囤积灵珠。
function prospects(plans,gems) {
  let first = 0, second = 0;
  for (const plan of plans) {
    const value = plan.value / (1 + missing(plan.cost,gems));
    if (value > first) { second = first; first = value; }
    else if (value > second) second = value;
  }
  return first + second*.25 + sum(gems)*.12 + gems[GOLD]*.18;
}

function growth(p,gems) {
  let gain = 0, index;
  p.team.forEach((id,i) => {
    if (!canEvolve({...p,gems},i)) return;
    const points = SPECIES[id+10].points - SPECIES[id].points;
    if (points > gain) { gain = points; index = i; }
  });
  return {gain,index};
}

function keep(p,plans,gems) {
  const kept = [...gems];
  while (sum(kept) > LIMIT) {
    let drop, best = -Infinity;
    kept.forEach((n,i) => {
      if (!n) return;
      kept[i]--;
      const value = prospects(plans,kept) + growth(p,kept).gain;
      if (value > best) { best = value; drop = i; }
      kept[i]++;
    });
    kept[drop]--;
  }
  return kept;
}

export function chooseMove(g) {
  if (g.finished) return null;
  const p = g.players[g.turn];
  if (g.phase === 'evolve') {
    const {index} = growth(p,p.gems);
    return index === undefined ? {type:'skip'} : {type:'evolve',index};
  }
  const plans = plansFor(g,p);
  if (g.phase === 'return') {
    const kept = keep(p,plans,p.gems);
    return {type:'return',amounts:p.gems.map((n,i) => n-kept[i])};
  }

  const last = g.round === MAX_ROUNDS || g.players.some(player => player.score >= TARGET);
  const future = plans.filter(plan => missing(plan.cost,p.gems));
  let best, bestValue = -Infinity;
  function consider(action,value,gain) {
    if (p.score + gain >= TARGET || last) value += 100*gain;
    if (value > bestValue) { best = action; bestValue = value; }
  }
  function gather(action,colors,extra) {
    const hand = [...p.gems];
    for (const i of colors) hand[i]++;
    const kept = keep(p,plans,hand);
    const {gain} = growth(p,kept);
    consider(action,prospects(future,kept)*.66 + gain*.85 + extra,gain);
  }
  for (const colors of takeOptions(g)) gather({type:'take',colors},colors,0);

  for (const {id,slot,hand,cost,value,threat} of plans) {
    if (canCatch(p,id)) {
      const pay = defaultPay(p,cost);
      const after = p.gems.map((n,i) => n-pay[i]);
      const {gain} = growth({team:[...p.team,id]},after);
      const action = slot === undefined ? {type:'catch',hand} : {type:'catch',slot};
      consider(action,value + gain + sum(after)*.08 + (threat ? 6 : 0),SPECIES[id].points+gain);
    } else if (slot !== undefined && p.reserved.length < MAX_RESERVED) {
      const incentive = threat ? 6 : .2*value/(1+missing(cost,p.gems)) - .22;
      gather({type:'reserve',slot},g.bank[GOLD] ? [GOLD] : [],incentive);
    }
  }
  return best || {type:'pass'};
}
