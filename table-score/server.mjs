// Run one Node 24 process per database. Pending long polls live in this process.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomInt, createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { homedir } from 'node:os';
import { join, extname } from 'node:path';
import { deal, drawMission, view } from './killer.mjs';
import { rollDice, playDice, diceView } from './dice.mjs';
import { validateRoles } from './dist/identity-rules.js';
import { roomModes } from './dist/room-modes.js';
import { createWechatAuth } from './wechat-auth.mjs';

const db = new DatabaseSync(process.env.ROOM_DB || join(homedir(), '.tongzhuo-rooms.sqlite'));
const wechatAuth = createWechatAuth(db);
db.exec(`
  PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS rooms(
    code TEXT PRIMARY KEY, owner TEXT UNIQUE, updated INTEGER, revision INTEGER,
    members TEXT, board TEXT, killer TEXT
  );
  CREATE INDEX IF NOT EXISTS expiration ON rooms(updated);
`);
// Keep private cards separate from the public scoreboard, including in old databases.
if (!db.prepare('PRAGMA table_info(rooms)').all().some(column => column.name === 'killer')) {
  db.exec('ALTER TABLE rooms ADD COLUMN killer TEXT');
}
const lookup = db.prepare('SELECT * FROM rooms WHERE code=?');
const byOwner = db.prepare('SELECT code,killer FROM rooms WHERE owner=?');
const insert = db.prepare('INSERT INTO rooms(code,owner,updated,revision,members,killer) VALUES(?,?,?,0,?,?)');
const save = db.prepare('UPDATE rooms SET updated=?, revision=?, members=?, board=?, killer=? WHERE code=?');
const remove = db.prepare('DELETE FROM rooms WHERE code=?');
const expired = db.prepare('DELETE FROM rooms WHERE updated<=? RETURNING code');
const lifetime = 86400000;
const waiting = new Map();
const attempts = new Map();
function wake(code) {
  for (const finish of [...(waiting.get(code) || [])]) finish();
}
function cleanup() {
  for (const row of expired.all(Date.now() - lifetime)) wake(row.code);
  attempts.clear();
}
cleanup();
setInterval(cleanup, 60000).unref();

// Complete older rounds once, without reshuffling identities or extending room lifetime.
const unfinished = db.prepare(`
  SELECT code, killer FROM rooms
  WHERE COALESCE(json_extract(killer, '$.mode'), 'killer') = 'killer'
    AND json_type(killer, '$.state.players') = 'array'
    AND json_extract(killer, '$.state.mission') IS NULL
`).all();
for (const {code, killer} of unfinished) {
  const game = JSON.parse(killer);
  if (!game.state.players.some(player => player.role === '好人')) continue;
  game.state.mission = drawMission(game.state.players);
  db.prepare('UPDATE rooms SET killer=?, revision=revision+1 WHERE code=?').run(JSON.stringify(game), code);
}

function send(res, status, body) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(body));
}
function requireValid(ok, message = '请求格式有误', status = 400) {
  if (!ok) throw Object.assign(new Error(message), {status});
}
function validName(name) {
  return typeof name === 'string' && name.trim() && name.length <= 24;
}
function validBoard(board) {
  if (!board || typeof board.title !== 'string' || typeof board.progress !== 'string'
      || typeof board.finished !== 'boolean' || typeof board.first !== 'string'
      || !Array.isArray(board.players) || !board.players.length
      || !board.players.every(name => typeof name === 'string')) return false;
  const scores = row => Array.isArray(row) && row.length === board.players.length
    && row.every(n => n === null || Number.isFinite(n));
  return scores(board.totals) && Array.isArray(board.rounds) && board.rounds.every(scores);
}
// The existing killer column stores private room state, including hands of dice.
function roomMode(room) {
  return room.killer ? JSON.parse(room.killer).mode ?? 'killer' : undefined;
}
function readGame(room, members) {
  const game = JSON.parse(room.killer);
  if (game) game.mode ??= 'killer';
  if (game && !game.capacity) {
    // Rooms created before the headcount picker can keep their members and cards.
    game.capacity = Math.max(8, Object.keys(members).length);
    game.ready = game.state ? Object.values(members) : [members[room.owner]];
  }
  return game;
}
function poll(code, token, version, res) {
  function reply() {
    const room = lookup.get(code);
    if (!room || room.updated <= Date.now() - lifetime || !Object.hasOwn(JSON.parse(room.members), token)) {
      return send(res, 410, {error:'房间已关闭或已过期'});
    }
    const members = JSON.parse(room.members);
    const result = {version:room.revision, names:Object.values(members), host:room.owner === token};
    if (room.killer) {
      const {mode, round, capacity, ready, state, roles} = readGame(room, members);
      const playerView = mode === 'dice' ? diceView : view;
      const visible = state ? playerView(state, members[token]) : {phase:'lobby'};
      result[mode] = {round, capacity, ready, roles, ...visible};
    } else if (room.revision !== version) result.board = JSON.parse(room.board);
    send(res, 200, result);
  }
  const current = lookup.get(code);
  if (current.revision !== version) return reply();
  const group = waiting.get(code) || new Set();
  requireValid(group.size < 80, '连接过多，请稍后重试', 429);
  waiting.set(code, group);
  const timeout = setTimeout(finish, 21000);
  function detach() {
    clearTimeout(timeout);
    group.delete(finish);
    if (!group.size) waiting.delete(code);
    res.off('close', detach);
  }
  function finish() {
    detach();
    reply();
  }
  group.add(finish);
  res.on('close', detach);
}

function removePlayer(game, members, identity) {
  const name = members[identity];
  delete members[identity];
  if (game) {
    game.ready = game.state ? [Object.values(members)[0]] : game.ready.filter(n => n !== name);
    game.state = null;
  }
}

function gameAction(game, body, members, identity, host, revision) {
  const {action, round, target, ready} = body;
  const name = members[identity];
  requireValid(round === game.round, '局次已更新，请重试', 409);
  if (game.mode === 'dice' && (action === 'bid' || action === 'challenge')) {
    requireValid(body.version === revision, '叫骰已更新，请重新确认', 409);
    return playDice(game.state, name, body);
  }
  if (action !== 'ready') requireValid(host, '只有房主可以操作', 403);
  if (game.mode === 'dice' && action === 'next') {
    requireValid(game.state?.result, '请等待本局结束', 409);
    requireValid(body.version === undefined || body.version === revision, '对局已更新，请重新确认', 409);
    game.state = rollDice(Object.values(members), game.state.result.loser);
    game.round++;
    return;
  }
  if (action === 'reset') {
    requireValid(game.state, '已经在等待准备', 409);
    game.state = null;
    game.ready = [name];
    return;
  }
  requireValid(!game.state, '本局已开始，请等待下一局', 409);
  if (action === 'configure') {
    requireValid(game.mode === 'roles', '此房间不支持自定义身份');
    const roles = validateRoles(body.capacity, body.roles);
    requireValid(body.capacity >= Object.keys(members).length, '游玩人数不能少于已入座人数');
    if (JSON.stringify(game.roles) !== JSON.stringify(roles)) {
      game.roles = roles;
      game.capacity = body.capacity;
      game.ready = [name];
      game.changedAt = revision + 1;
    }
  } else if (action === 'ready') {
    requireValid(!host, '房主无需准备', 403);
    requireValid(typeof ready === 'boolean');
    requireValid(!(body.version < game.changedAt), '身份设置已更新，请重新准备', 409);
    game.ready = game.ready.filter(n => n !== name);
    if (ready) game.ready.push(name);
  } else if (action === 'start') {
    const names = Object.values(members);
    requireValid(names.length === game.capacity, '请等待玩家到齐');
    requireValid(names.every(n => game.ready.includes(n)), '请等待所有玩家准备');
    game.state = game.mode === 'dice' ? rollDice(names) : deal(names, game.mode, game.roles);
    game.round++;
  } else if (action === 'remove') {
    const id = Object.keys(members).find(id => members[id] === target);
    requireValid(id && id !== identity, '请选择其他玩家');
    removePlayer(game, members, id);
  } else requireValid(false);
}

async function rooms(req, res) {
  requireValid(req.method === 'POST' && req.headers['content-type'] === 'application/json');
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    requireValid(size <= 512 * 1024, '对局记录过长，请另开房间', 413);
    chunks.push(chunk);
  }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks)); } catch { requireValid(false); }
  const {action, token, code, name, board, version, mode, capacity} = body || {};
  requireValid(typeof token === 'string' && /^[a-f0-9]{64}$/.test(token));
  const identity = createHash('sha256').update(token).digest('hex');
  const now = Date.now();
  if (action === 'create' || action === 'join') {
    requireValid(mode === undefined || typeof mode === 'string' && Object.hasOwn(roomModes, mode));
    const ip = process.env.TRUST_PROXY === '1' ? req.headers['x-real-ip'] : req.socket.remoteAddress;
    const count = (attempts.get(ip) || 0) + 1;
    attempts.set(ip, count);
    // A full 32-player table may share one network address.
    requireValid(count <= 40, '操作频繁，请稍后再试', 429);
    requireValid(validName(name), '请填写昵称，最多 12 个汉字');
  }
  if (action === 'create') {
    let roles;
    if (mode === 'roles') {
      roles = validateRoles(capacity, body.roles);
    } else if (mode === 'dice') {
      requireValid(Number.isInteger(capacity) && capacity >= 2 && capacity <= 10, '请选择 2 至 10 人');
    } else if (mode) {
      requireValid(Number.isInteger(capacity) && capacity >= 5 && capacity <= 10, '请选择 5 至 10 人');
    }
    const previous = byOwner.get(identity);
    if (previous) {
      requireValid(roomMode(previous) === mode, '已创建其他房间', 409);
      return send(res, 200, {code:previous.code, mode});
    }
    for (let i = 0; i < 50; i++) {
      const number = String(randomInt(100000, 1000000));
      if (lookup.get(number)) continue;
      const game = mode ? JSON.stringify({mode, round:0, capacity, roles, ready:[name.trim()], state:null}) : null;
      insert.run(number, identity, now, JSON.stringify({[identity]:name.trim()}), game);
      return send(res, 200, {code:number, mode});
    }
    return send(res, 503, {error:'房间已满，请稍后再试'});
  }
  requireValid(typeof code === 'string' && /^[1-9]\d{5}$/.test(code));
  const room = lookup.get(code);
  requireValid(room && room.updated > now - lifetime, '房间不存在或已过期', 410);
  const members = JSON.parse(room.members);
  const game = readGame(room, members);
  const roomInfo = {code, mode:game?.mode};
  if (action === 'join') {
    requireValid(!mode || mode === game?.mode, '房间类型不符，请核对房间号');
    if (members[identity]) return send(res, 200, roomInfo);
    requireValid(!game?.state, '本局已开始，请等房主返回大厅再加入', 409);
    requireValid(Object.keys(members).length < (game?.capacity ?? 32), '房间已满');
    requireValid(!Object.values(members).includes(name.trim()), '昵称已被使用，请换一个');
    members[identity] = name.trim();
  } else {
    requireValid(Object.hasOwn(members, identity), '已退出房间', 410);
    if (action === 'watch') return poll(code, identity, version, res);
    if (action === 'leave' && identity !== room.owner) {
      removePlayer(game, members, identity);
    } else if (game && action !== 'close') {
      if (action === 'start' && version !== undefined) {
        requireValid(version === room.revision, '玩家名单已更新，请重新确认', 409);
      }
      gameAction(game, body, members, identity, identity === room.owner, room.revision);
    } else {
      requireValid(identity === room.owner, '只有房主可以操作', 403);
      if (action === 'close') {
        remove.run(code);
        wake(code);
        return send(res, 200, {});
      }
      requireValid(action === 'publish' && validBoard(board));
      const encoded = JSON.stringify(board);
      if (encoded === room.board) return send(res, 200, {version:room.revision});
      requireValid(version === room.revision, '请重新同步', 409);
      room.board = encoded;
    }
  }
  save.run(now, room.revision + 1, JSON.stringify(members), room.board, game ? JSON.stringify(game) : null, code);
  wake(code);
  send(res, 200, {...roomInfo, version:room.revision + 1});
}

const types = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.webp':'image/webp'};
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const path = req.url.split('?')[0];
    if (path.startsWith('/api/wechat/')) return await wechatAuth(req, res);
    if (path === '/api/room') return await rooms(req, res);
    const file = path === '/' ? '/index.html' : path;
    const type = types[extname(file)];
    if (!type || !/^\/(art\/)?[\w-]+\.\w+$/.test(file)) return send(res, 404, {});
    const data = await readFile(new URL('./dist' + file, import.meta.url));
    res.writeHead(200, {'Content-Type':type});
    res.end(data);
  } catch (error) {
    if (error.code === 'ENOENT') return send(res, 404, {});
    if (!error.status) console.error(error);
    send(res, error.status || 500, {error:error.status ? error.message : '房间服务暂时不可用'});
  }
});
server.requestTimeout = 30000;
server.listen(Number(process.env.PORT || 4187), process.env.HOST || '127.0.0.1', () => {
  console.log('同桌派对已启动', server.address());
});
