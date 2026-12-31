import test from 'node:test';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { readFileSync } from 'node:fs';
import {
  COLORS, GOLD, TARGET, LIMIT, MAX_ROUNDS, createGame, readGame, validGame, play, canPass, payment,
  defaultPay, canCraft, availableKinds, canShow, standings
} from '../dist/gems-engine.js';
import {chooseMove} from '../dist/gems-ai.js';

function seeded(seed) {
  return () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32);
}
const sum = xs => xs.reduce((a,b) => a+b, 0);
const start = (count=2,first=0) => createGame(count,seeded(9),first);
const take = (...colors) => ({type:'take',colors});
const reserve = card => ({type:'reserve',id:card.id});
const blind = tier => ({type:'reserve',tier});
const craft = card => ({type:'craft',id:card.id});
const giveBack = (...amounts) => ({type:'return',amounts});

function move(state,action) {
  const next = play(state,action);
  assert.notEqual(next,state,JSON.stringify(action));
  return next;
}
function reject(state,...actions) {
  const copy = structuredClone(state);
  for (const action of actions) assert.equal(play(state,action),state,JSON.stringify(action));
  assert.deepEqual(state,copy);
}
function give(state,amounts) {
  amounts.forEach((n,i) => {
    state.bank[i] -= n;
    state.players[state.turn].gems[i] += n;
  });
}

test('三层图纸和联展开局洗好，先手与人数独立', () => {
  for (const count of [1,2,3,4]) {
    const size = Math.max(count,2);
    const state = start(count,size-1);
    assert.deepEqual(state,start(count,size-1));
    assert.equal(state.turn,state.first);
    assert.equal(state.turn,size-1);
    assert.equal(state.players.length,size);
    assert.deepEqual(state.bank,[...Array(5).fill(size+3),size+2]);
    assert.deepEqual(state.market.map(c => c.tier),[0,0,0,1,1,1,2,2,2]);
    assert.deepEqual(state.decks.map(d => d.length),[37,27,17]);
    const cards = [...state.market,...state.decks.flat()];
    assert.equal(new Set(cards.map(c => c.id)).size,90);
    assert.equal(state.shows.length,3);
    for (const s of [...state.shows,...state.showDeck]) {
      assert.ok([2,4].includes(s.points));
      assert.equal(new Set(s.kinds).size,s.kinds.length);
    }
    assert.ok(validGame(state));
  }
});

test('全部图纸按等级和声望定价，五色总需求均衡，未享受折扣时支付原价', () => {
  const state = start();
  const prices = [{},{},{}];
  const demand = prices.map(() => Array(GOLD).fill(0));
  const supply = prices.map(() => Array(GOLD).fill(0));
  for (const card of [...state.market,...state.decks.flat()]) {
    const {tier,points,cost} = card;
    assert.ok(Number.isInteger(points));
    assert.equal(cost.length,GOLD);
    assert.ok(cost.every(n => Number.isInteger(n) && n >= 0 && n <= 7));
    assert.ok(cost.filter(Boolean).length <= 4);
    assert.deepEqual(payment(state.players[0],card),cost);
    cost.forEach((n,i) => { demand[tier][i] += n; });
    supply[tier][card.color]++;
    (prices[tier][points] ??= new Set()).add(sum(cost));
  }
  assert.deepEqual(demand, [33,41,43].map(n => Array(GOLD).fill(n)));
  assert.deepEqual(supply, [8,6,4].map(n => Array(GOLD).fill(n)));
  assert.deepEqual(prices,[
    {0:new Set([3,4,5]),1:new Set([4])},
    {1:new Set([7,8]),2:new Set([5,7,8]),3:new Set([6])},
    {3:new Set([14]),4:new Set([7,12]),5:new Set([10])}
  ]);
});

test('新对局的 90 张图纸包含三阶共 12 种已核对的购牌条件', () => {
  const {market,decks} = start();
  const cards = [...market,...decks.flat()].map(({tier,color,points,cost}) => [tier,color,points,cost]);
  assert.equal(cards.length,90);
  assert.equal(COLORS[3],'黑玛瑙');
  // 阶级、奖励色、声望、原价（红、蓝、绿、黑、白）。
  const expected = [
    [0,0,0,[0,1,1,1,1]],
    [0,2,0,[2,1,0,2,0]],
    [0,0,0,[0,0,0,0,3]],
    [0,2,0,[1,1,0,2,1]],
    [1,1,3,[0,6,0,0,0]],
    [1,0,3,[6,0,0,0,0]],
    [1,3,1,[0,0,3,2,3]],
    [1,2,3,[0,0,6,0,0]],
    [2,1,3,[3,0,3,5,3]],
    [2,3,4,[7,0,0,0,0]],
    [2,3,4,[6,0,3,3,0]],
    [2,1,4,[0,0,0,0,7]]
  ];
  const missing = expected.filter(row => !cards.some(card => isDeepStrictEqual(card,row)));
  assert.deepEqual(missing,[]);
});

test('超过十颗的图纸须先用永久折扣降价，黄金代付也占持有名额', () => {
  const state = start(4);
  assert.equal(LIMIT,10);
  const expensive = [...state.market,...state.decks.flat()].filter(c => sum(c.cost) > LIMIT);
  assert.ok(expensive.length);
  for (const card of expensive) {
    const discount = sum(card.cost) - LIMIT;
    // 抵扣需求最多的颜色，再用一枚黄金替代一颗仍需支付的宝石。
    const color = card.cost.indexOf(Math.max(...card.cost));
    const due = card.cost.with(color,card.cost[color]-discount);
    const useGold = due.findIndex(Boolean);
    const gems = [...due.with(useGold,due[useGold]-1),1];
    const bonus = state.players[0].bonus.with(color,discount-1);
    const player = {gems,bonus};
    assert.equal(sum(gems),LIMIT);
    assert.equal(canCraft(player,card),false);
    bonus[color]++;
    assert.deepEqual(payment(player,card),due);
    assert.equal(canCraft(player,card),true);
    assert.deepEqual(defaultPay(player,card),gems);
  }
});

test('采集三种不同颜色，双取须至少四颗，拒绝黄金、无效输入和跨阶段操作', () => {
  const s = start();
  reject(s,null,{},take(),take(0),take(0,1),take(0,1,1),take(0,1,GOLD),take('0',1,2),
    take(0,-1,2),take(1.5,2,3),take(0,1,2,3),blind(-1),blind(3),blind('0'),
    reserve({id:999}),craft(s.market[0]),{type:'pass'},{type:'skip'},giveBack(1,0,0,0,0,0));
  const copy = structuredClone(s);
  const one = move(s,take(0,1,2));
  const two = move(one,take(0,0));
  assert.deepEqual(s,copy);
  assert.deepEqual(two.bank,[2,4,4,5,5,4]);
  assert.deepEqual(two.players[1].gems,[2,0,0,0,0,0]);
  assert.equal(two.round,2);
  reject(move(one,take(0,1,2)),take(0,0));
});

test('剩余不足三色时拿尽不同色，超限须一次退到十颗，允许退黄金', () => {
  let s = start();
  for (let i=0;i<5;i++) s = move(s,take(0,1,2));
  assert.deepEqual(s.bank,[0,0,0,5,5,4]);
  reject(s,take(3),take(2,3,4));
  s = move(s,take(3,4));
  s = move(s,blind(1));
  s = move(s,take(3,4));
  s = move(s,take(3,4));
  assert.equal(s.phase,'return');
  assert.equal(s.turn,0);
  assert.ok(validGame(s));
  reject(s,take(3,4),blind(1),{type:'skip'},giveBack(1,0,0,0,0,0),giveBack(3,0,0,0,0,0),
    giveBack(0,0,0,0,0,2),giveBack(3,0,0,0,0,-1),giveBack(2,0,0,0,0));
  const reply = move(s,chooseMove(s));
  assert.equal(sum(reply.players[0].gems),LIMIT);
  const next = move(s,giveBack(1,0,0,0,0,1));
  assert.equal(next.bank[GOLD],4);
  assert.equal(next.turn,1);
  assert.ok(validGame(next));
  reject(next,take(0,3));
  assert.equal(move(next,take(0,3,4)).phase,'return');
});

test('预留明牌同层补位，盲抽取牌顶，黄金耗尽仍能预留，最多三张', () => {
  const s = start();
  const one = move(s,reserve(s.market[4]));
  assert.deepEqual(one.players[0].reserved,[s.market[4]]);
  assert.deepEqual(one.market[4],s.decks[1].at(-1));
  assert.equal(one.players[0].gems[GOLD],1);
  assert.equal(one.bank[GOLD],3);
  const two = move(one,blind(2));
  assert.deepEqual(two.market,one.market);
  assert.deepEqual(two.players[1].reserved,[s.decks[2].at(-1)]);
  let full = two;
  for (let i=0;i<4;i++) full = move(full,blind(0));
  assert.equal(full.bank[GOLD],0);
  assert.deepEqual(full.players.map(p => p.gems[GOLD]),[2,2]);
  reject(full,blind(0),reserve(full.market[0]));
  assert.ok(validGame(full));
});

test('永久折扣逐色抵扣，默认先用本色，允许手动换用黄金并精确退回银行', () => {
  const s = start();
  const card = s.market[0];
  const one = move(s,reserve(card));
  const opponent = structuredClone(one);
  give(opponent,card.cost);
  reject(opponent,craft(card));
  const ready = move(one,take(0,1,2));
  give(ready,card.cost);
  const player = ready.players[0];
  const color = card.cost.findIndex(Boolean);
  const pay = [...card.cost,0];
  assert.deepEqual(defaultPay(player,card),pay);
  assert.deepEqual(payment({...player,bonus:[5,5,5,5,5]},card),[0,0,0,0,0]);
  const useGold = pay.with(color,pay[color]-1).with(GOLD,1);
  for (const wrong of [pay.slice(0,5),pay.with(GOLD,1),useGold.with(GOLD,0),useGold.with(GOLD,-1)]) {
    reject(ready,{...craft(card),pay:wrong});
  }
  const made = move(ready,craft(card));
  assert.deepEqual(made.market,ready.market);
  assert.deepEqual(made.players[0].reserved,[]);
  assert.deepEqual(made.players[0].built,[card]);
  assert.equal(made.players[0].score,card.points);
  assert.equal(made.players[0].bonus[card.color],1);
  assert.deepEqual(made.players[0].gems,[0,0,0,0,0,1]);
  const alternative = move(ready,{...craft(card),pay:useGold});
  assert.deepEqual(alternative.bank,ready.bank.map((n,i) => n+useGold[i]));
  assert.equal(alternative.players[0].gems[color],1);
  player.gems[color]--;
  assert.ok(canCraft(player,card));
  assert.deepEqual(defaultPay(player,card),useGold);
  assert.deepEqual(move(ready,craft(card)).players[0].gems,[0,0,0,0,0,0]);
});

test('牌堆用完明牌留空，仍能采集或打造时不能跳过主行动', () => {
  const s = start();
  s.decks[0] = [];
  reject(s,blind(0));
  give(s,s.market[0].cost);
  assert.equal(move(s,craft(s.market[0])).market[0],null);
  s.bank.fill(0);
  s.decks = [[],[],[]];
  assert.equal(canPass(s),false);
  s.market.fill(null);
  assert.ok(canPass(s));
  assert.equal(move(s,chooseMove(s)).turn,1);
});

// 先手是第三位，已有耳环、王冠和手镯，共 13 分，能选择两场有重叠款式的联展。
function beforeExhibition() {
  const state = start(3,2);
  state.round = 8;
  const player = state.players[2];
  const shows = [...state.shows, ...state.showDeck];
  state.shows = shows.filter(s => [103,107,109].includes(s.id));
  state.showDeck = shows.filter(s => !state.shows.includes(s));
  const deck = state.decks[2];
  deck.push(...state.market.splice(6));
  for (const [kind,points] of [[2,4],[3,4],[5,5]]) {
    const slot = deck.findIndex(card => card.kind === kind && card.points === points);
    assert.notEqual(slot,-1);
    const [card] = deck.splice(slot,1);
    player.built.push(card);
    player.bonus[card.color]++;
    player.score += card.points;
  }
  state.market.push(...deck.splice(-3));
  give(state,[2,2,2,2,1]);
  assert.ok(validGame(state));
  return state;
}

const reload = state => {
  const saved = JSON.parse(JSON.stringify(state));
  assert.ok(validGame(saved));
  return saved;
};

test('超限先归还，再选一场联展或跳过；参展保留折扣，同件不能重复展出', () => {
  const over = reload(move(beforeExhibition(),take(0,1,2)));
  assert.equal(over.phase,'return');
  const pending = reload(move(over,giveBack(1,1,0,0,0,0)));
  assert.equal(pending.phase,'show');
  assert.equal(pending.turn,2);
  const player = pending.players[2];
  const options = pending.shows.filter(s => canShow(player,s));
  assert.equal(options.length,2);
  const small = options.find(s => s.points === 2);
  const large = options.find(s => s.points === 4);
  assert.deepEqual(chooseMove(pending),{type:'show',id:large.id});
  reject(pending,take(0,1,2),blind(1),{type:'show',id:pending.shows.find(s=>!options.includes(s)).id});
  const skipped = move(pending,{type:'skip'});
  assert.equal(skipped.turn,0);
  assert.deepEqual(skipped.players[2],player);
  assert.deepEqual(skipped.shows,pending.shows);
  const next = reload(move(pending,{type:'show',id:small.id}));
  const owner = next.players[2];
  assert.equal(owner.score,TARGET);
  assert.deepEqual(owner.shows,[small]);
  assert.equal(next.shows[pending.shows.indexOf(small)].id,pending.showDeck.at(-1).id);
  assert.deepEqual(owner.built,player.built);
  assert.deepEqual(owner.bonus,player.bonus);
  assert.deepEqual(availableKinds(owner),[0,0,0,0,0,1]);
  assert.equal(canShow(owner,large),false);
  assert.equal(next.phase,'action');
  reject(next,{type:'show',id:large.id});
});

test('第三位先手触发终局，第一、二位各补一次行动，再回到先手结算', () => {
  const pending = move(beforeExhibition(),take(0,0));
  const ready = move(pending,chooseMove(pending));
  const reached = reload(move(ready,chooseMove(ready)));
  assert.ok(reached.players[2].score > TARGET);
  assert.equal(reached.turn,0);
  assert.equal(reached.finished,false);
  const last = move(reached,take(0,1,2));
  assert.equal(last.turn,1);
  assert.equal(last.finished,false);
  const end = reload(move(last,take(0,1,2)));
  assert.equal(end.round,reached.round);
  assert.equal(end.turn,end.first);
  assert.equal(end.phase,'finished');
  assert.equal(standings(end)[0].seat,2);
  assert.equal(chooseMove(end),null);
  reject(end,take(0,1,2),blind(0),{type:'skip'});
  const capped = start(2,1);
  capped.round = MAX_ROUNDS;
  assert.ok(reload(move(move(capped,take(0,1,2)),take(0,1,2))).finished);
});

test('同声望时先看联展多，再看作品少，完全相同则共享名次', () => {
  const players = [[0,3],[1,5],[1,4],[1,4]].map(([shows,built]) => ({
    score:TARGET,shows:Array(shows),built:Array(built)
  }));
  assert.deepEqual(standings({players}),[
    {seat:2,rank:1},{seat:3,rank:1},{seat:1,rank:3},{seat:0,rank:4}
  ]);
  players[0].score++;
  assert.deepEqual(standings({players})[0],{seat:0,rank:1});
});

test('升级旧存档只更新各区域的原价，不改变牌序、回合、宝石或已获得的奖励', () => {
  const current = move(beforeExhibition(),blind(1));
  assert.equal(current.phase,'show');
  const old = structuredClone(current);
  for (const cards of [old.market,...old.decks,...old.players.flatMap(p => [p.reserved,p.built])]) {
    for (const card of cards) card.cost = [1,1,0,0,0];
  }
  const raw = JSON.stringify(old);
  assert.equal(readGame(raw),null);
  assert.deepEqual(readGame(raw,true),current);
  assert.deepEqual(readGame(JSON.stringify(current)),current);
  old.players[2].reserved[0].points++;
  assert.equal(readGame(JSON.stringify(old),true),null);
  assert.equal(readGame('{',true),null);
  assert.equal(readGame('{"market":[]}',true),null);
});

const v4 = readFileSync(new URL('./fixtures/gems-v4.json',import.meta.url),'utf8');

test('已开始的 60 张牌对局保留原牌序、费用和进度，可继续行动和存档', () => {
  const old = readGame(v4);
  assert.deepEqual(old,JSON.parse(v4));
  assert.deepEqual(old.players[0].gems,[1,1,1,0,0,0]);
  const next = move(old,take(3,4,2));
  assert.equal(next.round,2);
  assert.deepEqual(next.decks.map(d => d.length),[22,17,12]);
  assert.deepEqual(readGame(JSON.stringify(next)),next);
  assert.equal(validGame({...old,catalog:2}),false);
});

test('旧局的已购牌和预留牌保留原有折扣色，换价后能再次存取', () => {
  const old = JSON.parse(v4);
  old.round = 10;
  const deck = old.decks[2];
  const takeCard = id => deck.splice(deck.findIndex(c => c.id === id),1)[0];
  const built = takeCard(49), reserved = takeCard(51);
  built.color = 3;
  reserved.color = 0;
  reserved.cost = [0,0,7,0,0];
  const player = old.players[0];
  player.built.push(built);
  player.reserved.push(reserved);
  player.score = built.points;
  player.bonus[3]++;
  const raw = JSON.stringify(old);
  assert.equal(readGame(raw),null);
  const migrated = readGame(raw,true);
  reserved.cost = [7,0,0,0,0];
  assert.deepEqual(migrated.players,old.players);
  assert.deepEqual(readGame(JSON.stringify(migrated)),migrated);
  reserved.color = 3;
  assert.equal(readGame(JSON.stringify(old),true),null);
});

test('拒绝伪造牌面、重复编号、资源不守恒和不可能的阶段存档', () => {
  const good = move(start(),blind(0));
  assert.ok(validGame(good));
  for (const edit of [
    s => { delete s.catalog; }, s => { s.catalog = 3; }, s => { s.legacyColors = true; },
    s => { s.market[5].alt = !s.market[5].alt; }, s => { delete s.players[0].reserved[0].alt; },
    s => { s.bank[0]++; }, s => { s.players[0].bonus[2]++; }, s => { s.players[0].score++; },
    s => { s.players[0].reserved[0].name='<img>'; }, s => { s.decks[1][0].points++; },
    s => { s.market[0].cost[0]++; }, s => { s.players[0].reserved[0].cost.fill(0); },
    s => { s.decks[2][0].cost.push(s.decks[2][0].cost.shift()); },
    s => { s.decks[0][0]=s.market[0]; }, s => { s.market[0]=null; }, s => { s.shows[0].kinds.pop(); },
    s => { s.showDeck.pop(); }, s => { s.turn=-1; }, s => { s.phase='return'; },
    s => { s.phase='show'; }, s => { s.finished=true; }, s => { s.players=null; }
  ]) {
    const bad = structuredClone(good);
    edit(bad);
    assert.equal(validGame(bad),false,String(edit));
  }
});

test('电脑只用公开信息和自己的预留，不能窥看牌堆、未揭示联展或对手暗牌', () => {
  const state = move(move(start(1,1),blind(0)),blind(2));
  const expected = chooseMove(state);
  const secret = {get(){ assert.fail('读取了暗牌'); }};
  Object.defineProperties(state,{decks:secret,showDeck:secret});
  Object.defineProperty(state.players[0],'reserved',secret);
  assert.deepEqual(chooseMove(state),expected);
});

test('人机和同屏不同先手全程模拟，每步都能续局，所有宝石及图纸守恒', () => {
  for (const count of [1,2,3,4]) for (let seed=0;seed<6;seed++) {
    const size = Math.max(2,count);
    let state = createGame(count,seeded(seed),seed%size);
    assert.ok(state.market.slice(0,3).some(c => sum(c.cost) === 3),'开局至少有一张原价三颗的一阶明牌');
    const initial = [...state.bank];
    let steps = 0;
    while (!state.finished) {
      assert.ok(++steps <= MAX_ROUNDS*size*3);
      state = reload(move(state,chooseMove(state)));
      const held = state.players.flatMap(p => [...p.built,...p.reserved]);
      const cards = [...state.market.filter(Boolean),...state.decks.flat(),...held];
      assert.equal(new Set(cards.map(c=>c.id)).size,90);
      assert.deepEqual(state.bank.map((n,i)=>n + sum(state.players.map(p=>p.gems[i]))),initial);
    }
    assert.ok(state.round === MAX_ROUNDS || state.players.some(p => p.score >= TARGET));
    assert.equal(state.turn,state.first);
  }
});
