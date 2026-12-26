import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SPECIES, TARGET, LIMIT, MAX_ROUNDS, MAX_RESERVED, GOLD,
  createGame, play, validGame, standings, payment, defaultPay,
  canTake, canPass, canCatch, canEvolve
} from '../dist/spirits-engine.js';
import {chooseMove} from '../dist/spirits-ai.js';

function seeded(seed) {
  return () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32);
}

const start = (count=2, first=0) => createGame(count,seeded(31),first);
const sum = values => values.reduce((a,b) => a+b,0);
const take = (...colors) => ({type:'take',colors});
const reserve = slot => ({type:'reserve',slot});
const capture = slot => ({type:'catch',slot});
const evolve = index => ({type:'evolve',index});
const giveBack = (...amounts) => ({type:'return',amounts});

function reload(state) {
  const saved = JSON.parse(JSON.stringify(state));
  assert.ok(validGame(saved),`第 ${saved.round} 轮，阶段 ${saved.phase}`);
  return saved;
}

function move(state, action) {
  const next = play(state,action);
  assert.notEqual(next,state,JSON.stringify(action));
  return reload(next);
}

function reject(state,...actions) {
  const copy = structuredClone(state);
  for (const action of actions) assert.equal(play(state,action),state,JSON.stringify(action));
  assert.deepEqual(state,copy);
}

// 构造已采集灵珠的中局，始终从公共库存中扣除。
function supply(state, amounts) {
  state.round = Math.max(state.round,10);
  amounts.forEach((n,i) => {
    state.bank[i] -= n;
    state.players[state.turn].gems[i] += n;
  });
  assert.ok(validGame(state));
}

test('图鉴包含十条完整进化链、三种稀有精灵和两种传说精灵', () => {
  assert.equal(SPECIES.length,35);
  assert.equal(new Set(SPECIES.map(s => s.name)).size,35);
  for (const [id,s] of SPECIES.entries()) {
    const stage = id < 30 ? Math.floor(id/10) : id < 33 ? 3 : 4;
    assert.equal(s.id,id);
    assert.equal(s.stage,stage);
    assert.equal(s.color,id%5);
    assert.equal(s.points,[1,2,4,4,6][stage]);
    assert.equal(s.bonus,[1,1,2,1,2][stage]);
    assert.equal(s.cost.length,GOLD);
    assert.ok(s.cost.every(n => Number.isInteger(n) && n >= 0));
    assert.ok([[3,4],[5,6],[0],[7,8],[9,10]][stage].includes(sum(s.cost)));
    if (stage < 2) {
      assert.equal(s.evo.length,GOLD);
      assert.equal(sum(s.evo),stage+2);
      assert.equal(SPECIES[id+10].color,s.color);
    } else assert.equal(s.evo,null);
    if (stage === 2) assert.equal(canCatch(start().players[0],id),false);
  }
});

test('人机和同屏开局可指定先手，幼灵、成长、稀有、传说按区补位', () => {
  for (const count of [1,2,3,4]) {
    const size = Math.max(2,count);
    const g = start(count,size-1);
    assert.deepEqual(reload(g),start(count,size-1));
    assert.equal(g.players.length,size);
    assert.equal(g.first,size-1);
    assert.equal(g.turn,g.first);
    assert.deepEqual(g.bank,[...Array(5).fill(size+3),size+2]);
    assert.deepEqual(g.market.map(id => SPECIES[id].stage),[0,0,0,0,1,1,1,3,4]);
    assert.deepEqual(g.decks.map(d => d.length),[26,17,5,3]);
    const cards = g.market.concat(g.decks.flat());
    for (const s of SPECIES) {
      assert.equal(cards.filter(id => id === s.id).length,[3,2,0,2,2][s.stage]);
    }
    for (const [deck,slot] of [0,4,7,8].entries()) {
      const next = move(g,reserve(slot));
      assert.equal(next.decks[deck].length,g.decks[deck].length-1);
      assert.equal(SPECIES[next.market[slot]].stage,SPECIES[g.market[slot]].stage);
      assert.deepEqual(next.players[g.turn].reserved,[g.market[slot]]);
    }
  }
});

test('三色各一或库存至少四颗时同色取二，不能直接拿虹珠', () => {
  const g = start();
  const copy = structuredClone(g);
  reject(g,null,{},take(),take(0),take(0,1),take(1,1,2),take(1,1,1),take(0,1,2,3),
    take('1',2,3),take(0,2,GOLD),take(0,-1,2),reserve(9),capture(-1),capture(0),
    {type:'catch',hand:0},{type:'pass'},evolve(0),{type:'skip'},giveBack(0,0,0,0,0,0));
  const first = move(g,take(2,0,1));
  assert.deepEqual(g,copy);
  assert.ok(canTake(first,[0,0]));
  const second = move(first,take(0,0));
  assert.deepEqual(second.bank,[2,4,4,5,5,4]);
  assert.deepEqual(second.players[1].gems,[2,0,0,0,0,0]);
  assert.equal(second.round,2);
  reject(move(first,take(0,1,2)),take(0,0));
});

test('库存不足三色时各取一，超限必须一次归还到十颗，虹珠可归还', () => {
  let g = start();
  for (let i=0;i<5;i++) g = move(g,take(0,1,2));
  reject(g,take(3),take(0,3,4));
  g = move(g,take(3,4));
  g = move(g,reserve(0));
  g = move(g,take(3,4));
  g = move(g,take(3,4));
  assert.equal(g.phase,'return');
  assert.equal(g.turn,0);
  reject(g,reserve(0),take(3,4),{type:'skip'},giveBack(1,0,0,0,0,0),giveBack(1,1,1,0,0,0),
    giveBack(2,0,0,0,0),giveBack(0,0,0,0,0,2),giveBack(3,-1,0,0,0,0));
  const next = move(g,giveBack(1,0,0,0,0,1));
  assert.equal(next.turn,1);
  assert.equal(sum(next.players[0].gems),LIMIT);
  assert.equal(next.bank[GOLD],4);
});

test('预留上限两张，牌堆用完留空，虹珠发完仍可预留', () => {
  let g = start(4);
  for (let i=0;i<4;i++) g = move(g,reserve(8));
  assert.equal(g.market[8],null);
  reject(g,reserve(8),capture(8));
  for (let i=0;i<4;i++) g = move(g,reserve(1));
  assert.equal(MAX_RESERVED,2);
  assert.deepEqual(g.players.map(p => p.reserved.length),[2,2,2,2]);
  assert.deepEqual(g.players.map(p => p.gems[GOLD]),[2,2,1,1]);
  assert.equal(g.bank[GOLD],0);
  reject(g,reserve(4));
});

test('预留只供本人捕捉，同色优先，虹珠补足差额，永久折扣按颜色叠加', () => {
  let g = start();
  const id = g.market[0], s = SPECIES[id];
  const hand = {type:'catch',hand:0};
  g = move(g,reserve(0));
  reject(g,hand);
  g = move(g,reserve(1));
  const i = s.cost.findIndex(Boolean);
  supply(g,s.cost.with(i,s.cost[i]-1));
  const p = g.players[0];
  assert.ok(canCatch(p,id));
  assert.deepEqual(defaultPay(p,s.cost),p.gems);
  assert.deepEqual(defaultPay({...p,gems:[...s.cost,1]},s.cost),[...s.cost,0]);
  reject(g,{...hand,slot:0},{...hand,hand:1});
  const next = move(g,hand);
  const owner = next.players[0];
  assert.deepEqual(owner.team,[id]);
  assert.deepEqual(owner.reserved,[]);
  assert.equal(owner.bonus[s.color],1);
  assert.equal(sum(owner.gems),0);
  assert.deepEqual(next.market,g.market);
  assert.deepEqual(next.bank,g.bank.map((n,j) => n+p.gems[j]));
  const target = SPECIES.find(other => other.cost[s.color] >= 2);
  assert.deepEqual(payment(owner,target.id),target.cost.with(s.color,target.cost[s.color]-1));
  assert.deepEqual(payment({...owner,bonus:Array(5).fill(10)},target.id),[0,0,0,0,0]);
});

test('当回合捕捉的幼灵可进化，费用不打折，允许虹珠代付，进化替换原有分数及加成', () => {
  const g = start(4);
  const id = g.market[0], baby = SPECIES[id], grown = SPECIES[id+10];
  const color = baby.evo.findIndex(Boolean);
  const price = baby.evo.with(color,baby.evo[color]-1);
  supply(g,[...baby.cost.map((n,i) => n+price[i]),1]);
  const pending = move(g,capture(0));
  assert.equal(pending.phase,'evolve');
  assert.equal(pending.turn,0);
  const owner = pending.players[0];
  assert.equal(owner.score,1);
  assert.ok(canEvolve(owner,0));
  assert.equal(canEvolve({...owner,bonus:Array(5).fill(10),gems:[...price,0]},0),false);
  reject(pending,evolve(-1),evolve(1),take(0,1,2),reserve(0),capture(1),{type:'pass'});
  const skipped = move(pending,{type:'skip'});
  assert.deepEqual(skipped.players[0],owner);
  assert.equal(skipped.turn,1);
  let next = move(pending,evolve(0));
  assert.deepEqual(next.market,pending.market);
  assert.deepEqual(next.decks,pending.decks);
  assert.equal(next.turn,1);
  assert.deepEqual(next.players[0].team,[grown.id]);
  assert.equal(next.players[0].score,2);
  assert.equal(next.players[0].bonus[baby.color],1);
  assert.equal(next.players[0].evolutions,1);
  assert.equal(sum(next.players[0].gems),0);
  assert.deepEqual(next.bank,g.bank.map((n,i) => n+g.players[0].gems[i]));
  for (let i=1;i<4;i++) next = move(next,reserve(1));
  supply(next,grown.evo);
  next = move(next,reserve(0));
  next = move(next,evolve(0));
  const final = next.players[0];
  assert.deepEqual(final.team,[id+20]);
  assert.equal(final.score,4);
  assert.equal(final.bonus[baby.color],2);
  assert.equal(final.evolutions,2);
  assert.equal(sum(final.gems),1);
  assert.equal(canEvolve(final,0),false);
});

test('超限先归还，再以剩余灵珠判断能否进化，每回合只进化一次', () => {
  let g = start();
  const baby = SPECIES[g.market[0]];
  supply(g,baby.cost);
  g = move(move(g,capture(0)),reserve(1));
  supply(g,[2,2,2,2,2]);
  const over = move(g,take(0,1,2));
  assert.equal(over.phase,'return');
  assert.equal(over.turn,0);
  reject(over,evolve(0),{type:'skip'});
  const ready = move(over,giveBack(1,1,1,0,0,0));
  assert.equal(ready.phase,'evolve');
  assert.equal(ready.turn,0);
  const grown = move(ready,evolve(0));
  assert.equal(grown.turn,1);
  assert.equal(grown.phase,'action');
  assert.equal(grown.players[0].team[0],baby.id+10);
  assert.equal(sum(grown.players[0].gems),LIMIT-2);
  reject(grown,evolve(0));

  const amounts = Array(6).fill(0);
  const needed = baby.evo.findIndex(Boolean);
  amounts[needed] = over.players[0].gems[needed];
  amounts[(needed+1)%GOLD] = 3-amounts[needed];
  const noEvolution = move(over,{type:'return',amounts});
  assert.equal(noEvolution.phase,'action');
  assert.equal(noEvolution.turn,1);
  assert.equal(canEvolve(noEvolution.players[0],0),false);
});

test('灵珠池耗尽且预留已满时，只有无法捕捉的玩家可以跳过', () => {
  let g = start(4);
  for (let i=0;i<2;i++) {
    g = move(g,reserve(8));
    for (let seat=1;seat<4;seat++) g = move(g,take(0,1,2));
  }
  // 三名对手各持十颗，先手有两张高价预留和五色各一颗加两颗虹珠。
  g.round = 10;
  g.players[0].gems = [1,1,1,1,1,2];
  for (const p of g.players.slice(1)) p.gems = [2,2,2,2,2,0];
  g.bank = [0,0,0,0,0,4];
  assert.ok(validGame(g));
  assert.equal(canPass(g),false);
  reject(g,{type:'pass'});
  // 先手此前在超限时退回虹珠，只留一种颜色，凑不齐场上任一费用。
  g.players[0].gems = [5,0,0,0,0,0];
  g.bank[GOLD] += 2;
  g.players[1].gems = [0,3,3,2,2,0];
  g.players[2].gems = [0,2,2,3,3,0];
  assert.ok(validGame(g));
  assert.ok(canPass(g));
  assert.deepEqual(chooseMove(g),{type:'pass'});
  assert.equal(move(g,{type:'pass'}).turn,1);
});

test('第三位先手达到目标后打完当轮才结算，第 30 轮封顶', () => {
  let g = start(4,2);
  for (let round=0;round<3;round++) {
    supply(g,payment(g.players[2],g.market[8]));
    g = move(g,capture(8));
    assert.equal(g.players[2].score,6*(round+1));
    assert.equal(g.finished,false);
    for (const seat of [3,0,1]) {
      assert.equal(g.turn,seat);
      g = move(g,round<2 ? reserve(1) : take(0,1,2));
    }
  }
  assert.equal(g.round,12);
  assert.equal(g.turn,2);
  assert.equal(g.players[2].score,TARGET);
  assert.equal(g.phase,'finished');
  assert.equal(standings(g)[0].seat,2);
  assert.equal(chooseMove(g),null);
  reject(g,take(2,3,4),capture(1),reserve(0),evolve(0),{type:'skip'});
  const capped = start(2,1);
  capped.round = MAX_ROUNDS;
  const last = move(capped,take(0,1,2));
  assert.equal(last.finished,false);
  assert.equal(move(last,take(2,3,4)).finished,true);
});

test('同分时进化次数多的胜出，同分同次数共享名次', () => {
  const players = [[18,1],[18,3],[18,3],[17,5]].map(([score,evolutions])=>({score,evolutions}));
  assert.deepEqual(standings({players}),[
    {seat:1,rank:1},{seat:2,rank:1},{seat:0,rank:3},{seat:3,rank:4}
  ]);
});

test('存档拒绝非法形态、数量异常、虚假进化、分数折扣不匹配及错误阶段', () => {
  let g = start();
  supply(g,SPECIES[g.market[0]].cost);
  g = move(move(g,capture(0)),reserve(4));
  for (const edit of [
    s=>s.players[1].reserved.push(20),s=>s.players[0].team[0]+=10,
    s=>s.players[0].score++,s=>s.players[0].bonus[2]++,s=>s.players[0].evolutions++,
    s=>s.bank[0]++,s=>s.decks[0].pop(),s=>s.decks[3].push(34),
    s=>s.market[0]=s.market[7],s=>s.market[7]=null,s=>s.market[8]='33',
    s=>s.phase='evolve',s=>s.phase='return',s=>s.finished=true,s=>s.players=null,
    s=>s.first=-1,s=>s.round=MAX_ROUNDS+1,s=>s.turn=s.players.length
  ]) {
    const bad = structuredClone(g);
    edit(bad);
    assert.equal(validGame(bad),false,String(edit));
  }
});

test('电脑只看公开队伍、场上精灵和自己的预留', () => {
  const g = move(move(start(1,1),reserve(4)),reserve(7));
  const choice = chooseMove(g);
  const hidden = {get(){assert.fail('不应读取隐藏数据');}};
  Object.defineProperty(g,'decks',hidden);
  Object.defineProperty(g.players[0],'reserved',hidden);
  assert.deepEqual(chooseMove(g),choice);
});

test('人机及各人数同屏轮换先手模拟，逐步读档后灵珠与卡牌守恒', () => {
  for (const count of [1,2,3,4]) for (let seed=0;seed<8;seed++) {
    const size = Math.max(count,2);
    let g = createGame(count,seeded(seed),seed%size);
    const bank = [...g.bank];
    const initial = g.market.length + sum(g.decks.map(d=>d.length));
    assert.equal(new Set(g.market).size,9);
    assert.ok(g.market.some(id=>sum(SPECIES[id].cost)===3));
    let steps=0;
    while (!g.finished) {
      assert.ok(++steps <= MAX_ROUNDS*size*3);
      g = move(g,chooseMove(g));
      const cards = g.market.filter(id=>id!==null).length + sum(g.decks.map(d=>d.length));
      assert.equal(cards + sum(g.players.map(p=>p.team.length+p.reserved.length)),initial);
      assert.deepEqual(g.bank.map((n,i)=>n+sum(g.players.map(p=>p.gems[i]))),bank);
    }
    assert.equal(g.turn,g.first);
    assert.ok(g.round===MAX_ROUNDS || g.players.some(p=>p.score>=TARGET));
  }
});
