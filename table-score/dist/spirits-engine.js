export const TARGET = 18;
export const LIMIT = 10;
export const MAX_RESERVED = 2;
export const MAX_ROUNDS = 30;
export const GOLD = 5;

const hues = [0, 1, 2, 3, 4];
const sum = values => values.reduce((a, b) => a + b, 0);
const between = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const vector = (a, n, test) => Array.isArray(a) && a.length === n && Array.from(a).every(test);
const equal = (a, b) => vector(a, b.length, (n, i) => n === b[i]);
const supply = size => [...hues.map(() => size + 3), size + 2];

// 同一家族的三个形态相隔 10。终阶不在野外出现，只能由伙伴进化。
const names = [
  '叶芽羊','泡泡鳐','灯火蛾','月绒兔','铃羽雀','竹笋貘','潮汐獭','陶炉龟','星云鹿','蜜糖蜂',
  '青藤羊','浪花鳐','流火蛾','弦月兔','风铃雀','竹林貘','逐浪獭','暖窑龟','星河鹿','金露蜂',
  '森冠灵羊','沧海云鳐','焰灯蝶蛾','望月灵兔','天音灵雀','翠竹梦貘','沧澜灵獭','熔岩岛龟','银河神鹿','琥珀蜂后',
  '花冠鸮','冰晶鲸','霞光狐','长夜龙','晴空羽蛇'
];
const encounters = [[0,2,3,2,0], [2,0,2,0,4], [3,3,0,2,0], [0,3,0,2,4], [3,0,4,3,0]];
export const SPECIES = names.map((name, id) => {
  const stage = id < 30 ? Math.floor(id / 10) : id < 33 ? 3 : 4;
  const color = id % GOLD;
  const rotate = values => hues.map(i => values[(i + GOLD - color) % GOLD]);
  const second = id % 10 >= 5;
  const cost = stage === 0 ? rotate(second ? [0,2,0,1,1] : [0,1,1,0,1]) :
    stage === 1 ? rotate(second ? [1,0,3,2,0] : [0,2,0,1,2]) :
    stage === 2 ? [0,0,0,0,0] : encounters[id-30];
  const evo = stage === 0 ? rotate(second ? [1,0,1,0,0] : [1,0,0,1,0]) :
    stage === 1 ? rotate(second ? [0,1,0,1,1] : [2,0,1,0,0]) : null;
  return {id, name, stage, color, points:[1,2,4,4,6][stage], cost, bonus:[1,1,2,1,2][stage], evo};
});

const slots = [0,0,0,0,1,1,1,2,3];
const piles = [
  {start:0, end:9, copies:3}, {start:10, end:19, copies:2},
  {start:30, end:32, copies:2}, {start:33, end:34, copies:2}
];
function shuffled({start,end,copies}, random) {
  const deck = Array.from({length:(end-start+1)*copies}, (_,i) => start + Math.floor(i/copies));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i+1));
    [deck[i],deck[j]] = [deck[j],deck[i]];
  }
  return deck;
}

// 已洗好的牌按顺序补位，优先展示场上没有的物种。
function refill(g, slot) {
  const deck = g.decks[slots[slot]];
  g.market[slot] = null;
  if (!deck.length) return;
  const i = deck.findIndex(id => !g.market.includes(id));
  g.market[slot] = deck.splice(Math.max(0,i),1)[0];
}

export function createGame(count = 1, random = Math.random, first = 0) {
  if (!between(count,1,4)) count = 1;
  const size = Math.max(2,count);
  if (!between(first,0,size-1)) first = 0;
  const players = Array.from({length:size}, () => ({
    gems:Array(GOLD+1).fill(0), team:[], reserved:[], score:0, bonus:Array(GOLD).fill(0), evolutions:0
  }));
  const game = {
    count, first, turn:first, round:1, phase:'action', finished:false, players, bank:supply(size),
    market:Array(slots.length).fill(null), decks:piles.map(pile => shuffled(pile,random))
  };
  slots.forEach((_,slot) => refill(game,slot));
  // 第一轮保证存在一只采集三色后就够支付的幼灵。
  if (!game.market.some(id => id < 5)) {
    const index = game.decks[0].findIndex(id => id < 5);
    [game.market[0],game.decks[0][index]] = [game.decks[0][index],game.market[0]];
  }
  return game;
}

export function payment(p, id) {
  return SPECIES[id].cost.map((n,i) => Math.max(0,n-p.bonus[i]));
}

export function defaultPay(p, cost) {
  const paid = cost.map((n,i) => Math.min(n,p.gems[i]));
  return [...paid, sum(cost) - sum(paid)];
}

export function canCatch(p, id) {
  return between(id,0,SPECIES.length-1) && SPECIES[id].stage !== 2 &&
    defaultPay(p,payment(p,id))[GOLD] <= p.gems[GOLD];
}

export function canEvolve(p, index) {
  if (!between(index,0,p.team.length-1)) return false;
  const cost = SPECIES[p.team[index]].evo;
  return !!cost && defaultPay(p,cost)[GOLD] <= p.gems[GOLD];
}

export function takeOptions(g) {
  if (g.finished || g.phase !== 'action') return [];
  const available = hues.filter(i => g.bank[i] > 0);
  const choices = available.length > 0 && available.length < 3 ? [available] : [];
  for (const [i,a] of available.entries()) {
    if (g.bank[a] >= 4) choices.push([a,a]);
    for (let j = i+1; j < available.length; j++) {
      for (let k = j+1; k < available.length; k++) choices.push([a,available[j],available[k]]);
    }
  }
  return choices;
}

export function canTake(g, colors) {
  if (!Array.isArray(colors) || !between(colors.length,1,3) || !Array.from(colors).every(c => between(c,0,GOLD-1))) return false;
  const sorted = [...colors].sort((a,b) => a-b);
  return takeOptions(g).some(choice => equal(sorted,choice));
}

export function canPass(g) {
  if (g.finished || g.phase !== 'action' || takeOptions(g).length) return false;
  const p = g.players[g.turn];
  if (p.reserved.length < MAX_RESERVED && g.market.some(id => id !== null)) return false;
  return !g.market.concat(p.reserved).some(id => canCatch(p,id));
}

export function standings(g) {
  const players = g.players;
  const compare = (a,b) => players[b].score - players[a].score || players[b].evolutions - players[a].evolutions;
  let rank = 1;
  return players.map((_,i) => i).sort(compare).map((seat,i,order) => {
    if (i && compare(order[i-1],seat)) rank = i+1;
    return {seat,rank};
  });
}

function refund(g,p,amounts) {
  amounts.forEach((n,i) => { p.gems[i] -= n; g.bank[i] += n; });
}

function mainAction(g,p,a) {
  if (a.type === 'pass') return canPass(g);
  if (a.type === 'take') {
    if (!canTake(g,a.colors)) return false;
    for (const i of a.colors) { g.bank[i]--; p.gems[i]++; }
    return true;
  }
  const held = a.hand !== undefined;
  if (held === (a.slot !== undefined)) return false;
  if (held ? !between(a.hand,0,p.reserved.length-1) : !between(a.slot,0,g.market.length-1)) return false;
  const id = held ? p.reserved[a.hand] : g.market[a.slot];
  if (id === null) return false;
  if (a.type === 'reserve') {
    if (held || p.reserved.length >= MAX_RESERVED) return false;
    p.reserved.push(id);
    if (g.bank[GOLD]) { g.bank[GOLD]--; p.gems[GOLD]++; }
  } else if (a.type === 'catch') {
    if (!canCatch(p,id)) return false;
    refund(g,p,defaultPay(p,payment(p,id)));
    p.team.push(id);
    p.score += SPECIES[id].points;
    p.bonus[SPECIES[id].color] += SPECIES[id].bonus;
  } else return false;
  if (held) p.reserved.splice(a.hand,1);
  else refill(g,a.slot);
  return true;
}

export function play(state,a) {
  if (state.finished || !a) return state;
  const {turn,phase} = state;
  const current = state.players[turn];
  const p = {...current, gems:[...current.gems], team:[...current.team],
    reserved:[...current.reserved], bonus:[...current.bonus]};
  const g = {...state, players:[...state.players], bank:[...state.bank],
    market:[...state.market], decks:state.decks.map(d => [...d])};
  g.players[turn] = p;
  if (phase === 'action') {
    if (!mainAction(g,p,a)) return state;
    if (sum(p.gems) > LIMIT) return {...g, phase:'return'};
  } else if (phase === 'return') {
    if (a.type !== 'return' || !vector(a.amounts,GOLD+1,(n,i) => between(n,0,p.gems[i])) ||
        sum(a.amounts) !== sum(p.gems)-LIMIT) return state;
    refund(g,p,a.amounts);
  } else if (phase === 'evolve') {
    if (a.type === 'evolve') {
      if (!canEvolve(p,a.index)) return state;
      const from = SPECIES[p.team[a.index]], to = SPECIES[from.id+10];
      refund(g,p,defaultPay(p,from.evo));
      p.team[a.index] = to.id;
      p.evolutions++;
      p.score += to.points - from.points;
      p.bonus[to.color] += to.bonus - from.bonus;
    } else if (a.type !== 'skip') return state;
  } else return state;
  if (phase !== 'evolve' && p.team.some((_,i) => canEvolve(p,i))) return {...g,phase:'evolve'};
  g.turn = (turn+1) % g.players.length;
  if (g.turn === g.first) {
    if (g.round >= MAX_ROUNDS || g.players.some(other => other.score >= TARGET)) {
      return {...g,finished:true,phase:'finished'};
    }
    g.round++;
  }
  return {...g,phase:'action'};
}

// 存档中的物种只保留编号。恢复时校验每类的可用数量、进化次数及计分。
export function validGame(g) {
  if (!g || !between(g.count,1,4)) return false;
  const {players,first,turn,round,phase,finished,bank,decks,market} = g;
  const size = Math.max(2,g.count);
  if (!between(first,0,size-1) || !between(turn,0,size-1) || !between(round,1,MAX_ROUNDS) ||
      !['action','return','evolve','finished'].includes(phase) || finished !== (phase === 'finished') ||
      (finished && turn !== first)) return false;
  const supplyTotal = supply(size);
  const inRange = (n,i) => between(n,0,supplyTotal[i]);
  if (!vector(bank,GOLD+1,inRange)) return false;
  const totals = [...bank];
  const stock = SPECIES.map(({stage}) => stage === 0 ? 3 : stage === 2 ? 0 : 2);
  const takeCard = (id,pile) => {
    const {start,end} = piles[pile];
    return between(id,start,end) && --stock[id] >= 0;
  };
  const list = (a,max,check) => Array.isArray(a) && a.length <= max && Array.from(a).every(check);
  if (!vector(decks,piles.length,(deck,i) => list(deck,30,id => takeCard(id,i))) ||
      !vector(market,slots.length,(id,i) => id === null ? decks[slots[i]].length === 0 : takeCard(id,slots[i]))) return false;

  const team = SPECIES.map(() => 0);
  const order = seat => (seat+size-first) % size;
  let evolutions = 0;
  if (!vector(players,size,(p,seat) => {
    const pending = seat === turn && (phase === 'return' || phase === 'evolve');
    const acted = finished || order(seat) < order(turn) || pending;
    const moves = round-1 + Number(acted);
    if (!p || !vector(p.gems,GOLD+1,inRange) ||
        !list(p.reserved,MAX_RESERVED,id => between(id,0,SPECIES.length-1) && --stock[id] >= 0) ||
        !list(p.team,moves-p.reserved.length,id => between(id,0,SPECIES.length-1))) return false;
    const held = sum(p.gems);
    if (phase === 'return' && seat === turn ? !between(held,LIMIT+1,LIMIT+3) : held > LIMIT) return false;
    if (held > 3*(moves-p.team.length-p.reserved.length) + p.reserved.length) return false;
    p.gems.forEach((n,i) => { totals[i] += n; });

    let score = 0, minEvo = 0, maxEvo = 0;
    const bonus = hues.map(() => 0);
    for (const id of p.team) {
      team[id]++;
      const s = SPECIES[id];
      score += s.points;
      bonus[s.color] += s.bonus;
      if (s.stage === 2) minEvo++;
      if (s.stage <= 2) maxEvo += s.stage;
    }
    if (!between(p.evolutions,minEvo,Math.min(maxEvo,moves-Number(pending)))) return false;
    evolutions += p.evolutions;
    return score === p.score && equal(p.bonus,bonus) && score < TARGET+8 &&
      (score < TARGET || (acted && !(pending && phase === 'return')));
  })) return false;
  if (!equal(totals,supplyTotal)) return false;
  // 剩余数量即各家族被捕捉时的初始形态数量，成长体也可能直接被捕捉。
  for (let id=0; id<10; id++) {
    if (stock[id] < team[id] ||
        stock[id]+stock[id+10] !== team[id]+team[id+10]+team[id+20]) return false;
    evolutions -= stock[id]-team[id]+team[id+20];
  }
  if (evolutions || !equal(stock.slice(30),team.slice(30))) return false;
  if (phase === 'evolve' && !players[turn].team.some((_,i) => canEvolve(players[turn],i))) return false;
  return !finished || round === MAX_ROUNDS || players.some(p => p.score >= TARGET);
}
