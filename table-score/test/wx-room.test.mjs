import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {setTimeout as wait} from 'node:timers/promises';

const require = createRequire(new URL('../miniprogram/app.js',import.meta.url));
const rooms = require('./utils/rooms');
const book = require('./utils/book');
const model = require('./pages/room/model');
const url = require('./utils/config').apiBase;
let roomPage, homePage;
globalThis.Page = page => {roomPage = page;};
require('./pages/room/index');
globalThis.Page = page => {homePage = page;};
require('./pages/home/index');

async function setup(t) {
  const proc = spawn(process.execPath,[fileURLToPath(new URL('../server.mjs',import.meta.url))],{
    env:{...process.env,HOST:'127.0.0.1',PORT:'0',ROOM_DB:':memory:'},stdio:['ignore','pipe','inherit']
  });
  t.after(() => proc.kill());
  const {value} = await proc.stdout[Symbol.asyncIterator]().next();
  const endpoint = 'http://127.0.0.1:' + /port: (\d+)/.exec(value)[1] + '/api/room';
  const store = new Map();
  async function call(data,signal) {
    const response = await fetch(endpoint,{
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data),signal
    });
    return {statusCode:response.status,data:await response.json()};
  }
  globalThis.wx = {
    showToast() {}, setNavigationBarTitle() {},
    getRandomValues({length,success}) { success({randomValues:Uint8Array.from(randomBytes(length)).buffer}); },
    setStorageSync:(k,v)=>store.set(k,structuredClone(v)),
    removeStorageSync:k=>store.delete(k), getStorageSync:k=>store.get(k),
    getStorageInfoSync:()=>({keys:[...store.keys()]}),
    request(options) {
      assert.equal(options.url,url+'/api/room');
      assert.equal(options.header['Content-Type'],'application/json');
      const controller = new AbortController();
      call(options.data,controller.signal).then(options.success,options.fail);
      return {abort(){controller.abort();}};
    }
  };
  const token = randomBytes(32).toString('hex');
  async function guest(action,fields = {}) {
    const res = await call({action,token,code:rooms.getRoom()?.code,...fields}, AbortSignal.timeout(2000));
    assert.equal(res.statusCode,200,JSON.stringify(res.data));
    return res.data;
  }
  let current;
  const off = rooms.subscribe((room,state)=>{ current = {room,...state}; });
  async function until(check) {
    for (let i=0; i<200; i++) {
      if(check(current)) return current;
      await wait(10);
    }
    assert.fail('房间状态超时 ' + JSON.stringify(current));
  }
  rooms.onShow();
  t.after(()=>{off(); rooms.onHide();});
  return {guest,until};
}

test('邀请只使用房号和已知房间类型，二维码可离线生成',()=>{
  const path = rooms.roomPath('123456','sgs');
  assert.deepEqual(rooms.invitation(path),{code:'123456',mode:'sgs'});
  assert.deepEqual(rooms.invitation('123456'),{code:'123456'});
  assert.equal(rooms.invitation('1234567'),null);
  assert.equal(rooms.invitation(path+'&token=guest'),null);
  assert.equal(rooms.invitation('https://example.org/#/games/killer/123456'),null);
  let fills = 0;
  model.drawInvitation({getContext:()=>({fillRect(){fills++;}})}, {code:'123456'});
  assert.ok(fills > 100);
});

test('从首页加入 Web 房间，房主关房时自动撤下返回房间入口',async t=>{
  const {guest:host,until} = await setup(t);
  const {code} = await host('create',{name:'甲',mode:'dice',capacity:2});
  await rooms.connect({host:false,name:'乙',code});
  await until(s=>s.names.length===2);
  const home = {...homePage, data:structuredClone(homePage.data),
    setData(values){Object.assign(this.data,structuredClone(values));}};
  home.onShow();
  t.after(()=>home.onUnload());
  assert.equal(home.data.roomCode,code);
  assert.equal(home.data.roomTitle,'大话骰');
  await host('close');
  await until(s=>!s.room);
  assert.equal(home.data.roomCode,'');
  assert.equal(home.data.roomTitle,'联机房间');
});

test('小程序房主和 Web 观众跨端同步，只发布公开分数，切后台再恢复最新状态',async t=>{
  const {guest,until} = await setup(t);
  const session = await rooms.connect({host:true,name:'甲'});
  assert.match(session.code,/^[1-9]\d{5}$/);
  assert.ok(!('token' in session));
  const share = roomPage.onShareAppMessage.call({data:{room:session,title:'记分',art:'/art/hero.webp'}});
  assert.equal(share.path,rooms.roomPath(session.code));
  await guest('join',{name:'乙'});
  await until(s=>s.names.length===2);
  const g = book.createGame({mode:'custom',title:'游戏',players:['甲','乙'],items:['积分']});
  assert.equal(rooms.attach(g.id),true);
  assert.equal(rooms.attach('other'),false);
  g.sheet={draft:{value:'这项应保密'},rounds:[{scores:[10,-5]}]};
  book.saveGame(g);
  await until(s=>s.board?.totals[0]===10);
  const {board} = await guest('watch');
  assert.deepEqual(board.totals,[10,-5]);
  assert.doesNotMatch(JSON.stringify(board),/保密|draft|token/);
  rooms.onHide();
  g.sheet.rounds.push({scores:[10,5]});
  book.saveGame(g);
  assert.deepEqual((await guest('watch')).board.totals,[10,-5]);
  rooms.onShow();
  await until(s=>s.board?.totals[0]===20);
  assert.deepEqual((await guest('watch')).board.totals,[20,0]);
  await rooms.exit();
  assert.equal(rooms.getRoom(),null);
  assert.equal(book.getGame(g.id).title,'游戏');
});

for (const mode of ['roles','dice']) {
  test('联机'+mode+'从准备、开局、私密内容查看到退房',async t=>{
    const {guest,until} = await setup(t);
    await rooms.connect({host:true,name:'甲',mode,capacity:2,
      roles:mode==='roles'?[{name:'派对队长',count:1},{name:'队员',count:1}]:undefined});
    await guest('join',{name:'乙'});
    await guest('ready',{round:0,ready:true});
    const ready = await until(s=>s.game?.ready.length===2);
    await rooms.act({action:'start',round:0,version:ready.version});
    const stage = await until(s=>s.game?.round===1);
    const publicData=model.view(stage.room,stage);
    assert.equal(publicData.people.length,2);
    assert.doesNotMatch(JSON.stringify(publicData),/"role":|"hand":/);
    const page = {...roomPage, data:structuredClone(roomPage.data),
      setData(values){Object.assign(this.data,structuredClone(values));}};
    page.onLoad({mode});
    page.onShow();
    if (mode==='roles') {
      assert.equal(stage.game.phase,'dealt');
      assert.notEqual(stage.game.role,(await guest('watch')).roles.role);
      page.showRole();
      assert.equal(page.data.secrets.role,stage.game.role);
      page.onHide();
      assert.equal(page.data.secrets,null);
    } else {
      assert.equal(publicData.table.mine,true);
      page.peek();
      assert.equal(page.data.hand.length,5);
      page.onHide();
      assert.equal(page.data.hand.length,0);
      await rooms.act({action:'bid',face:2,count:3,round:1,version:stage.version});
      const watch = await guest('watch');
      await guest('challenge',{round:1,version:watch.version});
      const end = await until(s=>s.game?.phase==='result');
      assert.equal(model.view(end.room,end).table.hands.length,2);
    }
    page.onUnload();
    await rooms.exit();
  });
}
