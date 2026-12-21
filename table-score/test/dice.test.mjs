import test from 'node:test';
import assert from 'node:assert/strict';
import {rollDice, playDice, diceView} from '../dice.mjs';
import {minCount} from '../dist/dice-rules.js';

const seats = ['__proto__', '甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', 'constructor'];
const bid = (count, face) => ({action:'bid', count, face});
const challenge = {action:'challenge'};

test('大话骰按座次为 2 至 10 人各摇五颗骰子，恢复对局只展示本人的骰子', () => {
  for (let size = 2; size <= 10; size++) {
    const names = seats.slice(0, size);
    const game = JSON.parse(JSON.stringify(rollDice(names)));
    assert.deepEqual(game.hands.map(hand => hand.name), names);
    for (const {name, dice} of game.hands) {
      assert.equal(dice.length, 5);
      assert.ok(dice.every(value => Number.isInteger(value) && value >= 1 && value <= 6));
      assert.deepEqual(diceView(game, name), {
        phase:'playing', turn:names[0], hand:dice, bids:[], wild:true
      });
    }
    assert.throws(() => diceView(game, '旁观者'), {status:403});
  }
  for (const invalid of [null, ['甲'], [...seats, 'X'], ['甲', '甲'], ['甲', ' '], ['甲', 0]]) {
    assert.throws(() => rollDice(invalid), {status:400});
  }
  assert.throws(() => rollDice(seats, '旁观者'), {status:400});
});

test('首叫门槛随人数变化，每次须增加数量或在数量相同的情况下提高点数', () => {
  for (let players = 2; players <= 10; players++) {
    assert.equal(minCount(players, [], 1), players);
    assert.equal(minCount(players, [], 2), players + 1);
    assert.equal(minCount(players, [bid(12, 4)], 5), 12);
    assert.equal(minCount(players, [bid(12, 4)], 4), 13);
    assert.equal(minCount(players, [bid(12, 4)], 1), 13);
  }
  const game = rollDice(['甲', '乙', '丙'], '丙');
  for (const invalid of [bid(2, 1), bid(3, 2), bid(16, 1), bid(4.5, 2), bid('4', 2),
    bid(4, 0), bid(4, 7), bid(4, 1.5), bid(4, '1')]) {
    assert.throws(() => playDice(game, '丙', invalid), {status:400});
  }
  assert.throws(() => playDice(game, '甲', bid(4, 2)), {status:403});
  assert.throws(() => playDice(game, '丙', challenge), {status:409});
  assert.deepEqual(game.bids, []);
  playDice(game, '丙', bid(4, 2));
  assert.equal(game.turn, '甲');
  assert.throws(() => playDice(game, '甲', bid(4, 2)), {status:400});
  assert.throws(() => playDice(game, '甲', bid(4, 1)), {status:400});
  assert.throws(() => playDice(game, '甲', bid(3, 6)), {status:400});
  assert.equal(game.wild, true);
  playDice(game, '甲', bid(4, 3));
  playDice(game, '乙', bid(5, 1));
  assert.equal(game.turn, '丙');
  assert.deepEqual(game.bids, [
    {name:'丙', count:4, face:2}, {name:'甲', count:4, face:3}, {name:'乙', count:5, face:1}
  ]);
  playDice(game, '丙', bid(15, 6));
  assert.throws(() => playDice(game, '甲', bid(16, 1)), {status:400});
  assert.equal(minCount(3, game.bids, 6), 16);
  playDice(game, '甲', challenge);
  assert.equal(game.result.challenger, '甲');
});

function fixedRoll() {
  const game = rollDice(['甲', '乙']);
  game.hands[0].dice = [1, 1, 2, 3, 4];
  game.hands[1].dice = [2, 3, 4, 5, 6];
  return game;
}

test('1 默认万能，开骰后公布全桌骰子，刚好达到叫数也算开骰者输', () => {
  for (const [count, loser] of [[3, '乙'], [4, '乙'], [5, '甲']]) {
    const game = fixedRoll();
    playDice(game, '甲', bid(count, 2));
    assert.throws(() => playDice(game, '甲', challenge), {status:403});
    playDice(game, '乙', challenge);
    assert.deepEqual(diceView(game, '甲'), {
      phase:'result', turn:'乙', hand:game.hands[0].dice, bids:[{name:'甲', count, face:2}], wild:true,
      result:{challenger:'乙', loser, actual:4}, hands:game.hands
    });
    assert.throws(() => playDice(game, '乙', challenge), {status:409});
    assert.throws(() => playDice(game, '乙', bid(8, 2)), {status:409});
  }
});

test('叫过 1 后整局只数实际点数，再来一局重新启用万能点', () => {
  const opening = fixedRoll();
  playDice(opening, '甲', bid(2, 1));
  playDice(opening, '乙', challenge);
  assert.equal(opening.result.actual, 2);

  const game = fixedRoll();
  playDice(game, '甲', bid(2, 1));
  playDice(game, '乙', bid(2, 2));
  playDice(game, '甲', bid(3, 3));
  assert.equal(diceView(game, '乙').wild, false);
  playDice(game, '乙', challenge);
  assert.deepEqual(game.result, {challenger:'乙', loser:'甲', actual:2});
  const next = rollDice(['甲', '乙'], game.result.loser);
  assert.equal(next.wild, true);
  assert.equal(next.turn, '甲');
  assert.deepEqual(next.bids, []);
});
