import { createHash, randomBytes } from 'node:crypto';

const lifetime = 30 * 24 * 60 * 60 * 1000;
const digest = value => createHash('sha256').update(value).digest('hex');

function reply(res, status, body) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'});
  res.end(JSON.stringify(typeof body === 'string' ? {error:body} : body));
}

async function readLogin(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) return null;
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4096) return null;
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks)); }
  catch { return null; }
}

export function createWechatAuth(db, {fetchImpl = fetch, now = Date.now} = {}) {
  const appId = process.env.WECHAT_APP_ID?.trim();
  const secret = process.env.WECHAT_APP_SECRET?.trim();
  if (!appId || !secret) return (req, res) => reply(res, 503, '服务端尚未配置微信登录');

  db.exec(`
    CREATE TABLE IF NOT EXISTS wechat_users(
      id TEXT PRIMARY KEY, identity_hash TEXT UNIQUE NOT NULL, created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS wechat_sessions(
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES wechat_users(id),
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS wechat_expiry ON wechat_sessions(expires_at);
  `);
  const register = db.prepare(`INSERT INTO wechat_users(id,identity_hash,created_at)
    VALUES(?,?,?) ON CONFLICT(identity_hash) DO NOTHING`);
  const account = db.prepare('SELECT id,created_at AS createdAt FROM wechat_users WHERE identity_hash=?');
  const issue = db.prepare('INSERT INTO wechat_sessions(token_hash,user_id,expires_at) VALUES(?,?,?)');
  const session = db.prepare(`SELECT u.id,u.created_at AS createdAt,s.expires_at AS expiresAt
    FROM wechat_sessions s JOIN wechat_users u ON s.user_id=u.id
    WHERE s.token_hash=? AND s.expires_at>?`);
  const revoke = db.prepare('DELETE FROM wechat_sessions WHERE token_hash=?');
  const prune = db.prepare('DELETE FROM wechat_sessions WHERE expires_at<=?');
  const tokenHash = token => digest(appId + ':' + token);
  const attempts = new Map();
  let resetAt = 0;

  async function login(req, res) {
    const input = await readLogin(req);
    if (!input || typeof input.code !== 'string' || !/^\S{1,512}$/.test(input.code)) {
      return reply(res, 400, '请重新获取微信登录凭证');
    }
    if (input.appId !== appId) return reply(res, 400, '小程序 AppID 与服务端配置不一致');

    const time = now();
    if (time >= resetAt) {
      attempts.clear();
      resetAt = time + 60000;
      prune.run(time);
    }
    const ip = process.env.TRUST_PROXY === '1' ? req.headers['x-real-ip'] : req.socket.remoteAddress;
    const count = (attempts.get(ip) || 0) + 1;
    attempts.set(ip, count);
    if (count > 60) return reply(res, 429, '登录频繁，请稍后再试');

    const url = new URL('https://api.weixin.qq.com/sns/jscode2session');
    url.search = new URLSearchParams({appid:appId, secret, js_code:input.code, grant_type:'authorization_code'});
    // 不转发或记录请求地址、微信返回的密钥和上游报错详情。
    let data;
    try {
      const response = await fetchImpl(url, {redirect:'error', signal:AbortSignal.timeout(8000)});
      if (!response.ok) return reply(res, 502, '微信登录服务暂不可用');
      data = await response.json();
    } catch {
      return reply(res, 502, '连接微信登录服务失败，请稍后重试');
    }
    if (data?.errcode === 40029 || data?.errcode === 40163) return reply(res, 400, '微信登录凭证失效，请重试');
    if (data?.errcode === 45011) return reply(res, 429, '登录频繁，请稍后再试');
    if (data?.errcode || typeof data?.openid !== 'string' || !data.openid.trim()) {
      return reply(res, 502, '微信登录失败，请稍后重试');
    }
    const identity = digest(appId + ':' + data.openid);
    const createdAt = now();
    register.run(randomBytes(16).toString('hex'), identity, createdAt);
    const user = account.get(identity);
    const token = randomBytes(32).toString('hex');
    const expiresAt = createdAt + lifetime;
    issue.run(tokenHash(token), user.id, expiresAt);
    reply(res, 200, {token, expiresAt, user});
  }

  return async function wechatAuth(req, res) {
    try {
      const path = req.url.split('?')[0];
      const me = path === '/api/wechat/me';
      if (!me && path !== '/api/wechat/login' && path !== '/api/wechat/logout') return reply(res, 404, '接口不存在');
      if (req.method !== (me ? 'GET' : 'POST')) return reply(res, 405, '请求方式有误');
      if (path === '/api/wechat/login') return await login(req, res);
      const token = /^Bearer ([0-9a-f]{64})$/i.exec(req.headers.authorization || '')?.[1];
      const hash = token && tokenHash(token);
      const result = hash && session.get(hash, now());
      if (!result) return reply(res, 401, '登录已失效，请重新登录');
      if (me) {
        const {id, createdAt, expiresAt} = result;
        return reply(res, 200, {expiresAt, user:{id, createdAt}});
      }
      revoke.run(hash);
      reply(res, 200, {ok:true});
    } catch {
      reply(res, 500, '账号服务暂不可用');
    }
  };
}
