import test from 'node:test';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {DatabaseSync} from 'node:sqlite';
import {createWechatAuth} from '../wechat-auth.mjs';

const appId = 'wx-test-app';
const secret = 'server-only-demo';
const code = 'one+time&code';
const privateInfo = {openid:'private-open-id',session_key:'private-session-key'};

async function setup(t, configured = true) {
  const db = new DatabaseSync(':memory:');
  const calls = [];
  let time = Date.now();
  const fetchImpl = async (url, options) => {
    calls.push({url, options});
    switch (url.searchParams.get('js_code')) {
      case 'fault': throw Error(url.href);
      case 'invalid': return Response.json({errcode:40029,errmsg:secret,...privateInfo});
      case 'bad-body': return Response.json({session_key:privateInfo.session_key});
      case 'other': return Response.json({...privateInfo,openid:'other-open-id'});
      default: return Response.json(privateInfo);
    }
  };
  // Tests always run against an injected exchange and an ephemeral database.
  const previous = process.env;
  let handler;
  try {
    process.env = {...previous,WECHAT_APP_ID:appId,WECHAT_APP_SECRET:configured ? secret : ''};
    handler = createWechatAuth(db,{fetchImpl,now:()=>time});
  } finally {
    process.env = previous;
  }
  const server = createServer(handler);
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    db.close();
  });

  async function api(path, body, token, status = 200) {
    const headers = {'Content-Type':'application/json; charset=utf-8'};
    if (token) headers.Authorization = 'Bearer ' + token;
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/wechat/' + path,
      {method:path === 'me' ? 'GET' : 'POST', headers, body:JSON.stringify(body)});
    assert.equal(response.status,status);
    assert.equal(response.headers.get('cache-control'),'no-store');
    const text = await response.text();
    for (const value of [secret,code,...Object.values(privateInfo)]) assert.ok(!text.includes(value));
    const result = JSON.parse(text);
    if (status !== 200) assert.equal(typeof result.error,'string');
    return result;
  }
  return {api,db,calls,origin:'http://127.0.0.1:' + server.address().port,advance(ms) { time += ms; }};
}

test('微信凭证仅发往微信接口，同账号重复登录复用用户，凭证、OpenID 与令牌不会明文入库', async t => {
  const {api,db,calls,advance} = await setup(t);
  const first = await api('login',{appId,code});
  assert.match(first.token,/^[0-9a-f]{64}$/);
  assert.match(first.user.id,/^[0-9a-f]{32}$/);
  assert.equal(first.expiresAt - first.user.createdAt,30*86400000);
  const {url,options} = calls[0];
  assert.equal(url.origin + url.pathname,'https://api.weixin.qq.com/sns/jscode2session');
  assert.deepEqual(Object.fromEntries(url.searchParams),{appid:appId,secret,js_code:code,grant_type:'authorization_code'});
  assert.equal(options.redirect,'error');
  advance(500);
  const second = await api('login',{appId,code:'again'});
  assert.deepEqual(second.user,first.user);
  assert.notEqual(second.token,first.token);
  const other = await api('login',{appId,code:'other'});
  assert.notEqual(other.user.id,first.user.id);
  const stored = JSON.stringify([db.prepare('SELECT * FROM wechat_users').all(),db.prepare('SELECT * FROM wechat_sessions').all()]);
  for (const value of [secret,code,first.token,...Object.values(privateInfo)]) assert.ok(!stored.includes(value));
  assert.deepEqual(await api('me',undefined,first.token),{user:first.user,expiresAt:first.expiresAt});
  assert.deepEqual(await api('logout',undefined,first.token),{ok:true});
  await api('me',undefined,first.token,401);
  await api('me',undefined,second.token);
  advance(30*86400000);
  await api('me',undefined,second.token,401);
});

test('无效请求、伪造身份、上游错误均无法建立会话，错误信息不包含敏感数据', async t => {
  const {api,calls,db} = await setup(t);
  await api('me',undefined,undefined,401);
  await api('me',undefined,'0'.repeat(64),401);
  await api('login',{appId,openid:privateInfo.openid},undefined,400);
  await api('login',{appId:'wrong',code},undefined,400);
  await api('login',{appId,code:'a'.repeat(4096)},undefined,400);
  assert.equal(calls.length,0);
  await api('login',{appId,code:'invalid'},undefined,400);
  await api('login',{appId,code:'fault'},undefined,502);
  await api('login',{appId,code:'bad-body'},undefined,502);
  assert.equal(db.prepare('SELECT count(*) n FROM wechat_users').get().n,0);
  assert.equal(db.prepare('SELECT count(*) n FROM wechat_sessions').get().n,0);
});

test('未配置微信服务端密钥时拒绝登录，无外部调用', async t => {
  const {api,calls} = await setup(t,false);
  await api('login',{appId,code},undefined,503);
  assert.equal(calls.length,0);
});

// 小程序页面和服务端之间走真实 HTTP，仅替换微信运行环境及微信的外部接口。
test('我的 → 微信登录、编辑资料、导入、切换账号、掉线和过期处理', async t => {
  const backend = await setup(t);
  const require = createRequire(new URL('../miniprogram/app.js',import.meta.url));
  const account = require('./utils/account');
  const book = require('./utils/book');
  const profile = require('./utils/profile');
  const base = require('./utils/config').apiBase;
  const storage = new Map();
  const files = new Map();
  const requests = [];
  let app, config, route, loginCode = code, offline = false;
  globalThis.App = def => { app = def; };
  globalThis.Page = def => { config = def; };
  globalThis.wx = {
    getAccountInfoSync:()=>({miniProgram:{appId}}),
    login(options) { options.success({code:loginCode}); },
    request(options) {
      assert.ok(options.url.startsWith(base + '/api/wechat/'));
      requests.push(options);
      if (offline) return options.fail({});
      fetch(backend.origin + options.url.slice(base.length), {
        method:options.method,headers:options.header,body:JSON.stringify(options.data)
      }).then(async res=>options.success({statusCode:res.status,data:await res.json()}),options.fail);
    },
    env:{USER_DATA_PATH:'wxfile://usr'},
    getFileSystemManager:()=>({
      accessSync(path){ if (!files.has(path)) throw Error('missing'); },
      copyFileSync(path,dest){ files.set(dest,path); },
      unlinkSync(path){ files.delete(path); }
    }),
    getStorageInfoSync:()=>({keys:[...storage.keys()]}),
    getStorageSync:k=>structuredClone(storage.get(k)),
    setStorageSync:(k,v)=>storage.set(k,structuredClone(v)),removeStorageSync:k=>storage.delete(k),
    reLaunch(options){route=options.url; options.success?.();},
    navigateTo(options){route=options.url;},
    navigateBack(options){route='/pages/mine/index'; options.success?.();},
    showToast(){},showModal(options){options.success?.({confirm:true});}
  };
  require('./app');
  require('./pages/mine/index');
  const mine = config;
  require('./pages/profile/index');
  const details = config;
  function page(def) {
    const p = {...def,data:structuredClone(def.data),setData(values) {
      for (const [key,value] of Object.entries(values)) {
        if (key==='person.avatar') this.data.person.avatar=value;
        else this.data[key]=structuredClone(value);
      }
    }};
    p.onLoad?.(); p.onShow?.();
    return p;
  }
  app.onLaunch(); app.onShow();
  t.after(()=>app.onHide());
  const guestGame = book.createGame({mode:'custom',title:'游客桌',players:['小明']});
  book.getData().favorites.push('小明');
  book.persist();
  const guest = page(mine);
  assert.equal(guest.data.person.loggedIn,false);
  assert.equal(guest.data.recent[0].id,guestGame.id);
  guest.players();
  assert.equal(route,'/pages/players/index');
  guest.history();
  assert.equal(route,'/pages/history/index');
  await Promise.all([guest.login(),guest.login()]);
  assert.equal(backend.calls.length,1);
  assert.equal(route,'/pages/mine/index');
  const a = account.user();
  assert.ok(a);
  assert.equal(book.getData().games.length,0);
  assert.equal(book.saveGame(guestGame),false);
  const logged = page(mine);
  logged.edit();
  assert.equal(route,'/pages/profile/index');
  assert.equal(logged.data.person.loggedIn,true);
  const edit = page(details);
  assert.doesNotMatch(JSON.stringify([logged.data,edit.data]),/token|openid|session_key/);
  edit.chooseAvatar({detail:{avatarUrl:'wxfile://tmp/1.jpg'}});
  edit.save({detail:{value:{nickname:'  阿青  '}}});
  assert.equal(profile.read().name,'阿青');
  assert.equal(files.get(profile.read().avatar),'wxfile://tmp/1.jpg');
  const viewer = page(details);
  viewer.importGuest();
  assert.deepEqual(book.getData().favorites,['小明']);
  const game = book.getGame(guestGame.id);
  game.title = '我的第一桌'; book.saveGame(game);
  viewer.importGuest();
  assert.equal(book.getData().games.length,1);
  assert.equal(book.getGame(guestGame.id).title,'我的第一桌');
  assert.equal(page(mine).data.recent[0].title,'我的第一桌');
  app.onLaunch();
  await account.refresh();
  assert.deepEqual(account.user(),a);
  assert.equal(requests.at(-1).method,'GET');
  const firstToken = requests.at(-1).header.Authorization.slice(7);
  await account.logout();
  await backend.api('me',undefined,firstToken,401);
  assert.equal(account.user(),null);
  assert.equal(page(mine).data.recent[0].title,'游客桌');
  loginCode = 'other';
  await page(mine).login();
  assert.notEqual(account.user().id,a.id);
  assert.deepEqual(book.getData().favorites,[]);
  assert.equal(profile.read().nickname,'');
  assert.equal(book.getGame(guestGame.id),undefined);
  await account.logout();
  loginCode = 'again';
  await page(mine).login();
  assert.deepEqual(account.user(),a);
  assert.equal(profile.read().name,'阿青');
  assert.equal(book.getGame(guestGame.id).title,'我的第一桌');
  offline = true;
  await account.refresh();
  assert.deepEqual(account.user(),a);
  offline = false;
  backend.advance(31*86400000);
  await account.refresh();
  assert.equal(account.user(),null);
  assert.equal(book.getGame(guestGame.id).title,'游客桌');
  loginCode = 'invalid';
  const failed = page(mine);
  await failed.login();
  assert.match(failed.data.error,/失效/);
  assert.equal(failed.data.busy,false);
  assert.equal(account.user(),null);
});
