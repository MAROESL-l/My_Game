import test from 'node:test';
import assert from 'node:assert/strict';
import {deal, gestures, view} from '../killer.mjs';
import {roleCounts, validateRoles} from '../dist/identity-rules.js';

const names = ['__proto__', 'constructor', 'toString', '🎲', '茶', '0', 'A', 'B', 'C', 'D'];

test('笨蛋杀手有 50 个不重复的互认动作', () => {
  assert.equal(gestures.length, 50);
  assert.ok(gestures.every(gesture => gesture.trim().length > 0));
  assert.equal(new Set(gestures.map(gesture => gesture.trim())).size, gestures.length);
});

test('5 至 10 人均分配一名老板、一名杀手和其余好人，保留座次', () => {
  for (let size = 5; size <= 10; size++) {
    const seats = Object.freeze(names.slice(0, size));
    const state = deal(seats);
    const {players} = state;
    assert.deepEqual(roleCounts('killer', size), {老板:1, 杀手:1, 好人:size - 2});
    assert.deepEqual(players.map(p => p.name), seats);
    assert.equal(players.filter(p => p.role === '老板').length, 1);
    assert.equal(players.filter(p => p.role === '杀手').length, 1);
    assert.equal(players.filter(p => p.role === '好人').length, size - 2);
    const boss = view(state, players.find(p => p.role === '老板').name);
    const assassin = view(state, players.find(p => p.role === '杀手').name);
    assert.equal(players.find(p => p.name === boss.target)?.role, '好人');
    assert.ok(gestures.includes(boss.gesture));
    assert.deepEqual(assassin, {phase:'dealt', role:'杀手', gesture:boss.gesture});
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

test('恢复对局保留任务，按身份隔离信息，特殊昵称照常匹配，旁观者无权查看', () => {
  for (const mode of ['killer', 'sgs']) {
    const state = deal(names, mode);
    const restored = JSON.parse(JSON.stringify(state));
    for (const {name, role} of state.players) {
      const expected = {phase:'dealt', role};
      if (role === '老板' || role === '杀手') expected.gesture = state.mission.gesture;
      if (role === '老板') expected.target = state.mission.target;
      assert.deepEqual(view(restored, name), expected);
    }
    assert.throws(() => view(restored, '旁观者'), {status:403});
  }
});

test('自定义同名身份不会收到笨蛋杀手的目标或动作', () => {
  const roles = ['老板', '杀手', '好人'].map(name => ({name, count:1}));
  const state = deal(names.slice(0, 3), 'roles', roles);
  assert.ok(!state.mission);
  for (const {name, role} of state.players) {
    assert.deepEqual(view(state, name), {phase:'dealt', role});
  }
});

test('自定义身份按设定张数发牌，支持特殊名称、清理空白并隔离私密信息', () => {
  const roles = [{name:' __proto__ ', count:2, extra:1}, {name:'<侦探>', count:1}, {name:'constructor', count:1}];
  assert.deepEqual(validateRoles(4, roles)[0], {name:'__proto__', count:2});
  const seats = names.slice(0, 4);
  const state = JSON.parse(JSON.stringify(deal(seats, 'roles', roles)));
  assert.deepEqual(state.players.map(p => p.name), seats);
  assert.deepEqual(state.players.map(p => p.role).sort(), ['__proto__','__proto__','<侦探>','constructor'].sort());
  for (const {name, role} of state.players) {
    assert.deepEqual(view(state, name), {phase:'dealt', role});
  }
  assert.throws(() => view(state, '未入座'), {status:403});
});

test('自定义身份支持 2 至 32 人，允许同一种身份或每人不同身份', () => {
  for (const size of [2, 32]) {
    const seats = Array.from({length:size}, (_, i) => '玩家' + i);
    const same = deal(seats, 'roles', [{name:'村民', count:size}]);
    assert.equal(same.players.filter(p => p.role === '村民').length, size);
    const unique = deal(seats, 'roles', seats.map(name => ({name, count:1})));
    assert.equal(new Set(unique.players.map(p => p.role)).size, size);
  }
});

test('自定义身份拒绝无效配置，发牌时也按实际人数核对牌数', () => {
  const roles = [{name:'村民', count:4}];
  for (const capacity of [1, 33, 4.5, '4', null]) {
    assert.throws(() => validateRoles(capacity, roles), {status:400});
  }
  for (const invalid of [undefined, {}, [], [null], Array(2), Array(33),
    [{name:'村民', count:1}, {name:' 村民 ', count:3}],
    ...['', '  ', 0, '名'.repeat(17)].map(name => [{name, count:4}]),
    ...[undefined, '4', -1, 0, 1.5, 33].map(count => [{name:'村民', count}])]) {
    assert.throws(() => validateRoles(4, invalid), {status:400});
  }
  assert.throws(() => deal(names.slice(0, 5), 'roles', roles), {status:400, message:/还差 1 张/});
  assert.throws(() => deal(names.slice(0, 2), 'roles', roles), {status:400, message:/多了 2 张/});
});
