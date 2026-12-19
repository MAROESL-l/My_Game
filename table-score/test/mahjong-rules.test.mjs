import test from 'node:test';
import assert from 'node:assert/strict';
import { mahjongScores, parseMahjongRound, selectReceiver } from '../dist/mahjong-rules.js';
import { settlementTransfers } from '../dist/mahjong-settlement.js';

const game = {players:['东', '南', '西', '北'], sheet:{rounds:[]}};
const blank = {to:null, from:[], amount:''};
const win = {to:0, from:[1], amount:'10'};
const gang = {to:2, from:[0, 1, 3], amount:'2'};
const max = Number.MAX_SAFE_INTEGER;

test('先点自摸、改选收分人和修改旧记录都保留三家全付，手选付款人不自动扩充', () => {
  const draft = {...blank, allPay:true, amount:'5'};
  selectReceiver(game, draft, 0);
  assert.deepEqual(draft.from, [1, 2, 3]);
  selectReceiver(game, draft, 2);
  assert.deepEqual(parseMahjongRound(game, draft).scores, [-5, -5, 15, -5]);
  const old = {...gang};
  selectReceiver(game, old, 3);
  assert.deepEqual(old.from, [0, 1, 2]);
  const manual = {...win, from:[1, 3]};
  selectReceiver(game, manual, 1);
  assert.deepEqual(manual.from, [3]);
});

test('自摸按每家分数预览，保存时合并多笔杠分并保留原草稿', () => {
  const draft = {...win, from:[1, 2, 3], gangs:[gang, {to:3, from:[1], amount:'3'}]};
  const before = structuredClone(draft);
  assert.deepEqual(mahjongScores(game, draft), [30, -10, -10, -10]);
  assert.deepEqual(parseMahjongRound(game, draft).scores, [28, -15, -4, -9]);
  assert.deepEqual(draft, before);
});

test('一炮多响由同一人按各家的分数分别支付，赢家不能重复或兼任点炮人', () => {
  const draft = {...win, extraWins:[{to:2, amount:'5'}, {to:3, amount:'8'}]};
  const round = parseMahjongRound(game, draft);
  assert.deepEqual(round.scores, [10, -23, 5, 8]);
  assert.deepEqual(round.extraWins, [{to:2, amount:5}, {to:3, amount:8}]);
  assert.throws(() => parseMahjongRound(game, {...draft, from:[1, 2]}), {transfer:-1, field:'from'});
  for (const to of [0, 1, 2]) {
    const extraWins = [draft.extraWins[0], {to, amount:'8'}];
    assert.throws(() => parseMahjongRound(game, {...win, extraWins}), {transfer:-3, field:'to'});
  }
});

test('可单记杠分，流局忽略胡牌草稿并保留杠分，也可全员零分', () => {
  assert.deepEqual(parseMahjongRound(game, {...blank, gangs:[gang]}).scores, [-2, -2, 6, -2]);
  const draw = parseMahjongRound(game, {...win, extraWins:[{to:3, amount:'5'}], draw:true, gangs:[gang]});
  assert.deepEqual(draw, {...blank, amount:0, draw:true, gangs:[{...gang, amount:2}], scores:[-2, -2, 6, -2]});
  assert.deepEqual(parseMahjongRound(game, {draw:true}).scores, [0, 0, 0, 0]);
});

test('拒绝空白局、只选自摸还未选收分人的草稿和未填完整的杠分', () => {
  assert.throws(() => parseMahjongRound(game, blank));
  assert.throws(() => parseMahjongRound(game, {...blank, allPay:true, gangs:[gang]}), {transfer:-1, field:'to'});
  assert.throws(() => parseMahjongRound(game, {draw:true, gangs:[gang, blank]}), {transfer:1, field:'to'});
});

test('预览和保存均拒绝无效座位、重复付款、自己付给自己和非法分数', () => {
  for (const patch of [
    {to:4}, {from:[-1]}, {from:[1, 1]}, {from:[0]}, {from:[]},
    {amount:'0'}, {amount:'-1'}, {amount:'1.5'}, {amount:'1e2'}, {amount:String(max), from:[1, 2]}
  ]) {
    const draft = {...win, ...patch};
    assert.equal(mahjongScores(game, draft), null);
    assert.throws(() => parseMahjongRound(game, draft));
  }
  const overflow = {...win, amount:String(max), gangs:[win]};
  assert.throws(() => parseMahjongRound(game, overflow), {transfer:0, field:'amount'});
});

test('编辑时替换原局，并校验后续每局的累计分数', () => {
  const rounds = [{scores:[max - 1, 1 - max, 0, 0]}, {scores:[1, -1, 0, 0]}, {scores:[-1, 1, 0, 0]}];
  const editing = {...game, sheet:{rounds, editing:{index:0}}};
  assert.deepEqual(parseMahjongRound(editing, win).scores, [10, -10, 0, 0]);
  assert.throws(() => parseMahjongRound(editing, {...win, amount:String(max)}), /第 2 局/);
  assert.throws(() => parseMahjongRound({...game, sheet:{rounds}}, win));
});

test('四人结算优先一笔结清，金额不匹配时分笔收付，拒绝不平衡的总分', () => {
  assert.deepEqual(settlementTransfers([-5, -3, 3, 5]), [{from:0, to:3, amount:5}, {from:1, to:2, amount:3}]);
  const totals = Object.freeze([8, -3, -7, 2]);
  const net = [0, 0, 0, 0];
  for (const {from, to, amount} of settlementTransfers(totals)) {
    net[from] -= amount;
    net[to] += amount;
  }
  assert.deepEqual(net, totals);
  assert.deepEqual(settlementTransfers([0, 0, 0, 0]), []);
  assert.equal(settlementTransfers([8, -3, -7, 1]), null);
});
