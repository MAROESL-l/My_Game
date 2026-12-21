import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const names = ['甲', '乙', '丙'];

async function openRoom(t, capacity) {
  const server = spawn(process.execPath, [fileURLToPath(new URL('../server.mjs', import.meta.url))], {
    env:{...process.env, HOST:'127.0.0.1', PORT:'0', ROOM_DB:':memory:'},
    stdio:['ignore', 'pipe', 'inherit']
  });
  t.after(() => server.kill());
  const {value} = await server.stdout[Symbol.asyncIterator]().next();
  const port = /port: (\d+)/.exec(String(value))?.[1];
  assert.ok(port, '房间服务未能启动');

  let code;
  async function call(i, action, fields = {}, expected = 200) {
    const token = String(i).padStart(64, '0');
    const response = await fetch(`http://127.0.0.1:${port}/api/room`, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({token, code, action, ...fields}), signal:AbortSignal.timeout(5000)
    });
    const result = await response.json();
    assert.equal(response.status, expected, action + ' ' + JSON.stringify(result));
    return result;
  }
  const room = await call(0, 'create', {mode:'dice', capacity, name:names[0]});
  code = room.code;
  assert.equal(room.mode, 'dice');
  return call;
}

test('大话骰限制 2 至 10 人，满员且全员准备后只能由房主开始', async t => {
  const call = await openRoom(t, 2);
  for (const capacity of [undefined, 1, 2.5, 11, '2']) {
    await call(1, 'create', {mode:'dice', capacity, name:'乙'}, 400);
  }
  assert.deepEqual((await call(0, 'watch')).dice, {phase:'lobby', round:0, capacity:2, ready:['甲']});
  await call(0, 'start', {round:0}, 400);
  await call(1, 'join', {name:'乙', mode:'killer'}, 400);
  assert.equal((await call(1, 'join', {name:'乙'})).mode, 'dice');
  await call(2, 'join', {name:'丙'}, 400);
  await call(0, 'start', {round:0}, 400);
  const {version} = await call(1, 'ready', {round:0, ready:true});
  await call(1, 'start', {round:0, version}, 403);
  await call(0, 'start', {round:0, version});
  await call(2, 'join', {name:'丙'}, 409);
  await call(2, 'watch', {}, 410);
  await call(1, 'leave');
  assert.deepEqual((await call(0, 'watch')).dice, {phase:'lobby', round:1, capacity:2, ready:['甲']});
  assert.equal((await call(1, 'create', {mode:'dice', capacity:10, name:'乙'})).mode, 'dice');
});

test('开骰前每人只看到自己的骰子，开骰后公开核对万能点，输家先叫下一局', async t => {
  const call = await openRoom(t, 3);
  for (const i of [1, 2]) {
    await call(i, 'join', {name:names[i], mode:'dice'});
    await call(i, 'ready', {round:0, ready:true});
  }
  const start = await call(0, 'start', {round:0});
  assert.deepEqual(Object.keys(start).sort(), ['code', 'mode', 'version']);
  const hands = [];
  for (const [i, name] of names.entries()) {
    const view = await call(i, 'watch', {name:names[(i + 1) % 3]});
    const {hand} = view.dice;
    assert.equal(hand.length, 5);
    assert.ok(hand.every(n => Number.isInteger(n) && n >= 1 && n <= 6));
    assert.deepEqual(view, {version:start.version, host:i === 0, names, dice:{
      phase:'playing', capacity:3, round:1, ready:names, turn:'甲', wild:true, bids:[], hand
    }});
    hands.push({name, dice:hand});
  }
  const [updated, bid] = await Promise.all([
    call(1, 'watch', {version:start.version}),
    call(0, 'bid', {round:1, version:start.version, count:4, face:3})
  ]);
  assert.equal(updated.version, bid.version);
  assert.deepEqual(updated.dice.hand, hands[1].dice);
  assert.equal(updated.dice.turn, '乙');
  assert.deepEqual(updated.dice.bids, [{name:'甲', count:4, face:3}]);
  assert.ok(!('hands' in updated.dice));
  await call(1, 'challenge', {round:1, version:bid.version});
  const {dice, version} = await call(2, 'watch');
  assert.equal(dice.phase, 'result');
  assert.deepEqual(dice.hands, hands);
  const actual = hands.flatMap(h => h.dice).filter(n => n === 3 || n === 1).length;
  assert.deepEqual(dice.result, {challenger:'乙', actual, loser:actual >= 4 ? '乙' : '甲'});
  await call(1, 'challenge', {round:1, version}, 409);
  await call(1, 'next', {round:1, version}, 403);
  await call(0, 'next', {round:1, version});
  const next = (await call(1, 'watch')).dice;
  assert.deepEqual(next, {phase:'playing', capacity:3, round:2, ready:names, turn:dice.result.loser,
    wild:true, bids:[], hand:next.hand});
  await call(1, 'reset', {round:2}, 403);
  await call(0, 'reset', {round:2});
  assert.deepEqual((await call(2, 'watch')).dice, {phase:'lobby', capacity:3, round:2, ready:['甲']});
});

test('拒绝越权、过期和非法叫骰，叫过 1 后只按实际点数结算', async t => {
  const call = await openRoom(t, 2);
  await call(1, 'join', {name:'乙'});
  await call(1, 'ready', {round:0, ready:true});
  const {version} = await call(0, 'start', {round:0});
  const first = {round:1, version, count:2, face:1};
  await call(0, 'next', {round:1, version}, 409);
  await call(0, 'challenge', {round:1, version}, 409);
  await call(1, 'bid', {...first, name:'甲'}, 403);
  await call(0, 'bid', {...first, round:0}, 409);
  await call(0, 'bid', {...first, version:undefined}, 409);
  await call(0, 'bid', {...first, face:2}, 400);
  await call(0, 'bid', {...first, count:11}, 400);
  const bid = await call(0, 'bid', first);
  const second = {round:1, version:bid.version, count:3, face:4};
  await call(1, 'challenge', {round:1, version}, 409);
  await call(0, 'challenge', second, 403);
  await call(1, 'bid', {...second, count:2, face:1}, 400);
  const raised = await call(1, 'bid', second);
  await call(0, 'bid', {...first, count:5}, 409);
  await call(0, 'challenge', {round:1, version:raised.version});
  const {dice} = await call(0, 'watch');
  assert.equal(dice.wild, false);
  const actual = dice.hands.flatMap(h => h.dice).filter(n => n === 4).length;
  assert.deepEqual(dice.result, {challenger:'甲', actual, loser:actual >= 3 ? '甲' : '乙'});
});
