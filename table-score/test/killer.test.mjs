import test from 'node:test';
import assert from 'node:assert/strict';
import {deal, view} from '../killer.mjs';
import {roleCounts} from '../dist/identity-rules.js';

const names = ['__proto__', 'constructor', 'toString', '🎲', '茶', '0', 'A', 'B', 'C', 'D'];

test('5 至 10 人均分配一名老板、一名杀手和其余好人，保留座次', () => {
  for (let size = 5; size <= 10; size++) {
    const seats = Object.freeze(names.slice(0, size));
    const {players} = deal(seats);
    assert.deepEqual(roleCounts('killer', size), {老板:1, 杀手:1, 好人:size - 2});
    assert.deepEqual(players.map(p => p.name), seats);
    assert.equal(players.filter(p => p.role === '老板').length, 1);
    assert.equal(players.filter(p => p.role === '杀手').length, 1);
    assert.equal(players.filter(p => p.role === '好人').length, size - 2);
  }
});

test('三国杀 5 至 10 人的身份配置与实际发牌一致，保留座次', () => {
  const expected = ['1121', '1131', '1231', '1241', '1341', '1342'];
  for (let size = 5; size <= 10; size++) {
    const seats = Object.freeze(names.slice(0, size));
    const {players} = deal(seats, 'sgs');
    assert.deepEqual(players.map(p => p.name), seats);
    const counts = roleCounts('sgs', size);
    assert.deepEqual(Object.keys(counts), ['主公', '忠臣', '反贼', '内奸']);
    assert.equal(Object.values(counts).join(''), expected[size - 5]);
    for (const [role, count] of Object.entries(counts)) {
      assert.equal(players.filter(p => p.role === role).length, count);
    }
  }
});

test('人数超出范围、昵称重复或无效时不可开局', () => {
  assert.throws(() => deal(names, '__proto__'), {status:400});
  for (const mode of ['killer', 'sgs']) {
    for (const invalid of [null, names.slice(0, 4), [...names, 'X']]) {
      assert.throws(() => deal(invalid, mode), {status:400});
    }
    for (const name of ['__proto__', '  ', null, 0]) {
      assert.throws(() => deal([...names.slice(0, 4), name], mode), {status:400});
    }
  }
});

test('恢复对局后每位玩家只能看到自己的身份，特殊昵称照常匹配，旁观者无权查看', () => {
  for (const mode of ['killer', 'sgs']) {
    const state = deal(names, mode);
    const restored = JSON.parse(JSON.stringify(state));
    for (const {name, role} of state.players) {
      assert.deepEqual(view(restored, name), {phase:'dealt', role});
    }
    assert.throws(() => view(restored, '旁观者'), {status:403});
  }
});
