// Run one Node 24 process per database. Pending long polls live in this process.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomInt, createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { homedir } from 'node:os';
import { join, extname } from 'node:path';

const db = new DatabaseSync(process.env.ROOM_DB || join(homedir(), '.tongzhuo-rooms.sqlite'));
db.exec(`
  PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS rooms(
    code TEXT PRIMARY KEY, owner TEXT UNIQUE, updated INTEGER, revision INTEGER,
    members TEXT, board TEXT
  );
  CREATE INDEX IF NOT EXISTS expiration ON rooms(updated);
`);
const lookup = db.prepare('SELECT * FROM rooms WHERE code=?');
const byOwner = db.prepare('SELECT code FROM rooms WHERE owner=?');
const insert = db.prepare('INSERT INTO rooms VALUES(?,?,?,0,?,NULL)');
const save = db.prepare('UPDATE rooms SET updated=?, revision=?, members=?, board=? WHERE code=?');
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
function poll(code, token, version, res) {
  function reply() {
    const room = lookup.get(code);
    if (!room || room.updated <= Date.now() - lifetime || !Object.hasOwn(JSON.parse(room.members), token)) {
      return send(res, 410, {error:'房间已关闭或已过期'});
    }
    const members = JSON.parse(room.members);
    const result = {version:room.revision, names:Object.values(members), host:room.owner === token};
    if (room.revision !== version) result.board = JSON.parse(room.board);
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
  const {action, token, code, name, board, version} = body || {};
  requireValid(typeof token === 'string' && /^[a-f0-9]{64}$/.test(token));
  const identity = createHash('sha256').update(token).digest('hex');
  const now = Date.now();
  if (action === 'create' || action === 'join') {
    const ip = process.env.TRUST_PROXY === '1' ? req.headers['x-real-ip'] : req.socket.remoteAddress;
    const count = (attempts.get(ip) || 0) + 1;
    attempts.set(ip, count);
    requireValid(count <= 30, '操作频繁，请稍后再试', 429);
    requireValid(validName(name), '请填写昵称，最多 12 个汉字');
  }
  if (action === 'create') {
    const previous = byOwner.get(identity);
    if (previous) return send(res, 200, previous);
    for (let i = 0; i < 50; i++) {
      const number = String(randomInt(100000, 1000000));
      if (lookup.get(number)) continue;
      insert.run(number, identity, now, JSON.stringify({[identity]:name.trim()}));
      return send(res, 200, {code:number});
    }
    return send(res, 503, {error:'房间已满，请稍后再试'});
  }
  requireValid(typeof code === 'string' && /^[1-9]\d{5}$/.test(code));
  const room = lookup.get(code);
  requireValid(room && room.updated > now - lifetime, '房间不存在或已过期', 410);
  const members = JSON.parse(room.members);
  if (action === 'join') {
    if (members[identity]) return send(res, 200, {code});
    requireValid(Object.keys(members).length < 32, '房间已满');
    requireValid(!Object.values(members).includes(name.trim()), '昵称已被使用，请换一个');
    members[identity] = name.trim();
  } else {
    requireValid(Object.hasOwn(members, identity), '已退出房间', 410);
    if (action === 'watch') return poll(code, identity, version, res);
    if (action === 'leave' && identity !== room.owner) {
      delete members[identity];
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
  save.run(now, room.revision + 1, JSON.stringify(members), room.board, code);
  wake(code);
  send(res, 200, {code, version:room.revision + 1});
}

const types = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.webp':'image/webp'};
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const path = req.url.split('?')[0];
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
  console.log('同桌记分已启动', server.address());
});
