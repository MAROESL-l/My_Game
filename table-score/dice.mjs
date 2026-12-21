import {randomInt} from 'node:crypto';
import {minCount} from './dist/dice-rules.js';

function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), {status});
}

export function rollDice(names, first = names?.[0]) {
  check(Array.isArray(names) && names.length >= 2 && names.length <= 10, '需要 2 至 10 人才能开局');
  check([...names].every(name => typeof name === 'string' && name.trim()) &&
    new Set(names).size === names.length && names.includes(first), '请检查玩家名单');
  const hands = names.map(name => ({
    name, dice:Array.from({length:5}, () => randomInt(1, 7))
  }));
  return {hands, turn:first, bids:[], wild:true, result:null};
}

export function playDice(state, name, {action, count, face}) {
  check(state && !state.result, '本局尚未开始或已结束', 409);
  check(state.turn === name, '还没轮到你', 403);
  const {hands, bids, wild} = state;
  if (action === 'challenge') {
    const last = bids.at(-1);
    check(last, '还没有人叫骰', 409);
    const actual = hands.flatMap(hand => hand.dice)
      .filter(value => value === last.face || (wild && value === 1)).length;
    state.result = {challenger:name, loser:actual >= last.count ? name : last.name, actual};
    return;
  }

  check(action === 'bid', '未知的操作');
  check(Number.isInteger(face) && face >= 1 && face <= 6, '请选择 1 至 6 点');
  const minimum = minCount(hands.length, bids, face);
  const total = hands.length * 5;
  check(minimum <= total, '请改叫更大的点数或开骰');
  check(Number.isInteger(count) && count >= minimum && count <= total, `数量应为 ${minimum} 至 ${total} 的整数`);
  bids.push({name, count, face});
  if (face === 1) state.wild = false;
  const seat = hands.findIndex(hand => hand.name === name);
  state.turn = hands[(seat + 1) % hands.length].name;
}

export function diceView(state, name) {
  const {turn, hands, bids, wild, result} = state;
  const player = hands.find(hand => hand.name === name);
  check(player, '你没有参与本局游戏', 403);
  const visible = {turn, hand:player.dice, bids, wild};
  return result ? {phase:'result', ...visible, result, hands} : {phase:'playing', ...visible};
}
