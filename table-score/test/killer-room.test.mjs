import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const board = {
  title:'记分', progress:'第 1 轮', finished:false, first:'',
  players:['甲', '乙'], totals:[1, -1], rounds:[[1, -1]]
};
const name = i => '玩家' + i;

async function openRoom(t, {mode, capacity, roles} = {}) {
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
  const room = await call(0, 'create', {mode, capacity, roles, name:name(0)});
  code = room.code;
  assert.match(code, /^[1-9]\d{5}$/);
  if (mode) assert.equal(room.mode, mode);
  return call;
}

test('记分房仍可发布和查看比分，拒绝游戏专用入口和操作', async t => {
  const call = await openRoom(t);
  await call(1, 'join', {name:name(1), mode:'killer'}, 400);
  await call(1, 'join', {name:name(1), mode:'sgs'}, 400);
  await call(1, 'join', {name:name(1), mode:'roles'}, 400);
  await call(1, 'join', {name:name(1)});
  await call(0, 'start', {round:0}, 400);
  const {version} = await call(0, 'watch');
  await call(0, 'publish', {version, board});
  const result = await call(1, 'watch');
  assert.deepEqual(result.board, board);
  assert.ok(!('killer' in result || 'sgs' in result || 'roles' in result));
});

test('固定身份房必须指定 5 至 10 人，房主占一席并自动准备', async t => {
  const call = await openRoom(t, {mode:'killer', capacity:10});
  for (const mode of ['killer', 'sgs']) {
    for (const capacity of [undefined, 4, 11, 5.5, '5']) {
      await call(1, 'create', {mode, capacity, name:name(1)}, 400);
    }
  }
  const {names, killer} = await call(0, 'watch');
  assert.deepEqual(names, [name(0)]);
  assert.deepEqual(killer, {round:0, phase:'lobby', capacity:10, ready:[name(0)]});
  await call(0, 'configure', {round:0, capacity:10, roles:[{name:'玩家', count:10}]}, 400);
  await call(0, 'ready', {round:0, ready:false}, 403);
  await call(1, 'join', {name:name(1), mode:'sgs'}, 400);
  for (let i = 1; i < 10; i++) await call(i, 'join', {name:name(i)});
  await call(10, 'join', {name:name(10)}, 400);
});

test('移除玩家撤销准备，原昵称再次加入也必须重新准备', async t => {
  const call = await openRoom(t, {mode:'killer', capacity:5});
  await call(1, 'join', {name:name(1)});
  await call(1, 'ready', {round:0, ready:true});
  await call(1, 'remove', {round:0, target:name(0)}, 403);
  await call(0, 'remove', {round:0, target:name(1)});
  await call(1, 'watch', {}, 410);
  await call(2, 'join', {name:name(1)});
  assert.deepEqual((await call(2, 'watch')).killer.ready, [name(0)]);
});

test('仅房主能在全员准备后发牌，每局仅老板收到好人目标，老板与杀手共享互认动作', async t => {
  const call = await openRoom(t, {mode:'killer', capacity:5});
  const players = [0, 1, 2, 3, 4];
  const guests = players.slice(1);
  for (const i of guests.slice(0, 3)) {
    const joined = await call(i, 'join', {name:name(i), mode:i === 1 ? 'killer' : undefined});
    assert.equal(joined.mode, 'killer');
    await call(i, 'ready', {round:0, ready:true});
  }
  await call(0, 'start', {round:0}, 400);
  await call(4, 'join', {name:name(4)});
  await call(5, 'join', {name:name(5), capacity:10}, 400);
  await call(4, 'ready', {round:0, ready:'false'}, 400);
  await call(4, 'ready', {round:0, ready:true});
  await call(1, 'ready', {round:0, ready:false});
  const lobby = await call(0, 'watch');
  assert.deepEqual(lobby.killer.ready.toSorted(), [0, 2, 3, 4].map(name));
  await call(0, 'start', {round:0}, 400);
  const [updated] = await Promise.all([
    call(0, 'watch', {version:lobby.version}),
    call(1, 'ready', {round:0, ready:true})
  ]);
  assert.ok(updated.version > lobby.version);
  assert.deepEqual(updated.killer.ready.toSorted(), players.map(name));
  await call(1, 'start', {round:0}, 403);
  await call(0, 'start', {round:0, version:lobby.version}, 409);
  const started = await call(0, 'start', {round:0, version:updated.version});
  assert.deepEqual(Object.keys(started).sort(), ['code', 'mode', 'version']);
  await call(0, 'start', {round:1}, 409);
  await call(1, 'reset', {round:1}, 403);
  await call(2, 'ready', {round:1, ready:false}, 409);
  await call(5, 'join', {name:name(5)}, 409);
  await call(5, 'watch', {}, 410);

  async function checkCards(round) {
    const views = await Promise.all(players.map(i => call(i, 'watch')));
    const roles = views.map(v => v.killer.role);
    assert.deepEqual(roles.toSorted(), ['老板', '杀手', '好人', '好人', '好人'].sort());
    const names = players.map(name);
    const boss = roles.indexOf('老板');
    const {target, gesture, ready} = views[boss].killer;
    assert.equal(roles[names.indexOf(target)], '好人', '老板的目标必须是本局的一名好人');
    assert.match(gesture, /\S/);
    assert.deepEqual(ready.toSorted(), names);
    if (round === 1) assert.deepEqual(ready, updated.killer.ready);
    for (const [i, result] of views.entries()) {
      assert.deepEqual(Object.keys(result).sort(), ['host', 'killer', 'names', 'version']);
      assert.equal(result.host, i === 0);
      assert.deepEqual(result.names, names);
      const role = roles[i];
      const expected = {phase:'dealt', round, capacity:5, ready, role};
      if (role === '老板') expected.target = target;
      if (role === '老板' || role === '杀手') expected.gesture = gesture;
      assert.deepEqual(result.killer, expected);
      // Claiming the boss's nickname must not change the card selected by the token.
      assert.deepEqual(await call(i, 'watch', {name:name(boss)}), result);
    }
  }
  await checkCards(1);
  await call(0, 'reset', {round:1});
  const waiting = {phase:'lobby', capacity:5, ready:[name(0)]};
  assert.deepEqual((await call(1, 'watch')).killer, {...waiting, round:1});
  await call(1, 'ready', {round:0, ready:true}, 409);
  await Promise.all(guests.map(i => call(i, 'ready', {round:1, ready:true})));
  await call(0, 'start', {round:1});
  await checkCards(2);
  await call(0, 'reset', {round:1}, 409);
  await call(1, 'leave');
  assert.deepEqual((await call(0, 'watch')).killer, {...waiting, round:2});
  await call(1, 'watch', {}, 410);
});

test('三国杀八人房只接受本游戏或通用入口，私发一主二忠四反一内，重开需重新准备', async t => {
  const call = await openRoom(t, {mode:'sgs', capacity:8});
  const players = [0, 1, 2, 3, 4, 5, 6, 7];
  const guests = players.slice(1);
  await call(1, 'join', {name:name(1), mode:'killer'}, 400);
  for (const i of guests) {
    const joined = await call(i, 'join', {name:name(i), mode:i === 1 ? 'sgs' : undefined});
    assert.equal(joined.mode, 'sgs');
  }
  await call(0, 'start', {round:0}, 400);
  for (const i of guests) await call(i, 'ready', {round:0, ready:true});
  await call(1, 'start', {round:0}, 403);
  const started = await call(0, 'start', {round:0});
  assert.ok(!('sgs' in started || 'roles' in started));
  const views = await Promise.all(players.map(i => call(i, 'watch', {name:name(0)})));
  const roles = views.map(v => v.sgs.role);
  assert.deepEqual(roles.toSorted(), ['主公', '忠臣', '忠臣', '反贼', '反贼', '反贼', '反贼', '内奸'].sort());
  for (const [i, result] of views.entries()) {
    assert.deepEqual(Object.keys(result).sort(), ['host', 'names', 'sgs', 'version']);
    assert.deepEqual(result.sgs, {phase:'dealt', round:1, capacity:8, ready:players.map(name), role:roles[i]});
  }
  await call(0, 'reset', {round:1});
  assert.deepEqual((await call(1, 'watch')).sgs, {phase:'lobby', round:1, capacity:8, ready:[name(0)]});
  await call(0, 'start', {round:1}, 400);
  await Promise.all(guests.map(i => call(i, 'ready', {round:1, ready:true})));
  await call(0, 'start', {round:1});
  assert.equal((await call(1, 'watch')).sgs.round, 2);
});

test('自定义房仅房主能改人数和配牌，修改后需要重新准备，发牌只公开各身份总数', async t => {
  const initial = [{name:'侦探', count:1}, {name:'路人', count:2}];
  const call = await openRoom(t, {mode:'roles', capacity:3, roles:initial});
  await call(1, 'create', {name:name(1), mode:'roles', capacity:4, roles:initial}, 400);
  for (const mode of ['killer', 'sgs']) await call(1, 'join', {name:name(1), mode}, 400);
  for (const i of [1, 2]) {
    const joined = await call(i, 'join', {name:name(i), mode:i === 1 ? 'roles' : undefined});
    assert.equal(joined.mode, 'roles');
    await call(i, 'ready', {round:0, ready:true});
  }
  const before = await call(1, 'watch');
  assert.deepEqual(before.roles.roles, initial);
  const config = {round:0, capacity:4, roles:[{name:' 老板 ', count:1}, {name:'杀手', count:1}, {name:'好人', count:2}]};
  await call(1, 'configure', config, 403);
  await call(0, 'configure', {round:0, capacity:2, roles:[{name:'平民', count:2}]}, 400);
  await call(0, 'configure', {...config, roles:[{name:'平民', count:1}, {name:' 平民 ', count:3}]}, 400);
  assert.deepEqual(await call(1, 'watch'), before);

  const [updated] = await Promise.all([
    call(1, 'watch', {version:before.version}),
    call(0, 'configure', config)
  ]);
  const roles = [{name:'老板', count:1}, {name:'杀手', count:1}, {name:'好人', count:2}];
  const lobby = {phase:'lobby', round:0, capacity:4, roles, ready:[name(0)]};
  assert.deepEqual(updated.roles, lobby);
  await call(1, 'ready', {round:0, ready:true, version:before.version}, 409);
  await call(3, 'join', {name:name(3)});
  await call(3, 'ready', {round:0, ready:true});
  await call(0, 'start', {round:0}, 400);
  for (const i of [1, 2]) await call(i, 'ready', {round:0, ready:true, version:updated.version});
  await call(0, 'start', {round:0});
  await call(0, 'configure', {...config, round:1}, 409);
  const views = await Promise.all([0, 1, 2, 3].map(i => call(i, 'watch', {name:name(0)})));
  assert.deepEqual(views.map(v => v.roles.role).sort(), ['老板', '杀手', '好人', '好人'].sort());
  for (const result of views) {
    assert.deepEqual(Object.keys(result).sort(), ['host', 'names', 'roles', 'version']);
    assert.deepEqual(result.roles, {phase:'dealt', round:1, capacity:4, roles,
      ready:[0, 3, 1, 2].map(name), role:result.roles.role});
  }
  await call(0, 'reset', {round:1});
  assert.deepEqual((await call(1, 'watch')).roles, {...lobby, round:1});
});

test('自定义房允许同一网络的 32 名玩家入座', async t => {
  const call = await openRoom(t, {mode:'roles', capacity:32, roles:[{name:'红队', count:16}, {name:'蓝队', count:16}]});
  for (let i = 1; i < 32; i++) await call(i, 'join', {name:name(i)});
  await call(32, 'join', {name:name(32)}, 400);
  assert.equal((await call(0, 'watch')).names.length, 32);
});
