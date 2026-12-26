import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';
import {randomBytes} from 'node:crypto';

const root = fileURLToPath(new URL('../miniprogram/',import.meta.url));
const require = createRequire(join(root, 'app.js'));
const app = require('./app.json');
const storage = new Map();
const book = require('./utils/book');
const sheet = require('./pages/game/sheet');
const event = (dataset,value) => ({currentTarget:{dataset}, detail:{value}});
let url = '';
function route(request) { url = request.url; }
globalThis.wx = {
  setStorageSync:(k,v) => storage.set(k,structuredClone(v)),
  getStorageSync:k => structuredClone(storage.get(k)),
  getStorageInfoSync:() => ({keys:[...storage.keys()]}),
  getWindowInfo:() => ({statusBarHeight:35}),
  nextTick:fn => fn(),
  getMenuButtonBoundingClientRect:() => ({top:40,height:32}),
  setNavigationBarTitle() {}, showToast() {}, pageScrollTo() {},
  getRandomValues({length,success}) { success({randomValues:new Uint8Array(randomBytes(length)).buffer}); },
  navigateTo:route, reLaunch:route, redirectTo:route
};
function setData(values,done) {
  for (const [path,value] of Object.entries(values)) {
    const parts = path.replace(/\[(\d+)\]/g,'.$1').split('.');
    const last = parts.pop();
    const field = parts.reduce((o,p) => o[p],this.data);
    field[last] = structuredClone(value);
  }
  if (done) done();
}
const configs = {};
for (const path of app.pages) {
  globalThis.Page = def => { configs[path.split('/')[1]] = def; };
  require('./' + path);
}
function page(name,query = {}) {
  const def = configs[name];
  const p = {...def,data:structuredClone(def.data),setData};
  p.onLoad?.(query);
  p.onShow?.();
  return p;
}
test('小程序同步产物与现有 Web 规则一致', () => {
  execFileSync(process.execPath, ['../scripts/sync-miniprogram.mjs','--check'], {cwd:root});
});
test('本机元数据读取失败时，首次保存不会覆盖原记录', t => {
  const path = require.resolve('./utils/book');
  const original = require.cache[path];
  const oldWx = globalThis.wx;
  t.after(() => {require.cache[path] = original; globalThis.wx = oldWx;});
  delete require.cache[path];
  let writes = 0;
  globalThis.wx = {...oldWx, showModal() {}, getStorageSync(){throw Error('读取中断');},
    setStorageSync(){writes++;}};
  assert.equal(require(path).persist(),false);
  assert.equal(writes,0);
});
test('通用积分保留模板、玩家与草稿，历史更正不丢下一笔，先手写回对局', async () => {
  const setup = page('setup',{mode:'custom'});
  setup.edit(event({field:'title'}, '晚餐后'));
  setup.edit(event({field:'players',i:0},'玩家2'));
  setup.resize(event({field:'items'}));
  setup.edit(event({field:'items',i:1},'奖励'));
  setup.saveTemplate();
  assert.equal(book.getData().templates.length,1);
  const reopened = page('setup',{mode:'custom'});
  assert.deepEqual(reopened.data.draft.items,['得分','奖励']);
  reopened.start();
  const id = url.split('id=')[1];
  const game = book.getGame(id);
  assert.deepEqual(game.players,['玩家2','玩家3']);
  assert.deepEqual(book.getData().favorites,['玩家2']);
  const scorer = page('game',{id});
  scorer.change(event({action:'item',i:1}));
  scorer.inputAmount(event({i:0},'20'));
  scorer.inputAmount(event({i:1},'10'));
  scorer.change(event({action:'sign',i:1}));
  scorer.commit();
  assert.equal(game.sheet.rounds[0].itemName,'奖励');
  assert.deepEqual(book.gameTotals(game),[20,-10]);
  scorer.inputAmount(event({i:1},'7'));
  scorer.edit(event({i:0}));
  scorer.inputAmount(event({i:0},'4'));
  scorer.commit();
  assert.deepEqual(book.gameTotals(game),[4,-10]);
  assert.equal(game.sheet.draft.amounts[1],'7');
  scorer.onHide();
  const first = page('first',{id});
  await first.draw();
  first.onHide();
  assert.ok(game.players.includes(first.data.winner));
  scorer.onShow();
  assert.equal(scorer.data.first, first.data.winner);
  scorer.onUnload();
  const history = page('history');
  history.search(event({},'玩家2'));
  assert.equal(history.data.records[0].id,id);
  history.select(event({id:'finished'}));
  assert.equal(history.data.records.length,0);
  delete require.cache[require.resolve('./utils/book')];
  const reloaded = require('./utils/book');
  assert.deepEqual(reloaded.getGame(id),game);
});
test('常用玩家校验与撤销移除，抽先手 2 至 100 人', async () => {
  const list = page('players');
  list.edit(event({},'晴晴'));
  list.add();
  list.edit(event({},'晴晴'));
  list.add();
  assert.match(list.data.error,/已经/);
  const i = list.data.entries.findIndex(n=>n.name==='晴晴');
  list.remove(event({i}));
  list.undo();
  assert.equal(list.data.entries[i].name,'晴晴');
  const p = page('first');
  p.choose(event({n:101}));
  assert.ok(p.data.error);
  p.choose(event({n:100}));
  await p.draw();
  p.onHide();
  assert.equal(p.data.players.length,100);
  assert.ok(p.data.players.includes(p.data.winner));
});
test('麻将自摸、杠分、一炮多响、流局、改分、结算和倍率', () => {
  page('setup',{mode:'mahjong'});
  const p = page('game',{id:url.split('id=')[1]});
  const pick = (action,i,value) => p.change(event({action,i,value}));
  pick('receiver',-1,0); pick('all',-1); pick('quick',-1,2);
  pick('add-gang'); pick('receiver',0,1); pick('payer',0,0); pick('quick',0,1);
  p.commit();
  assert.deepEqual(book.gameTotals(p.game),[5,-1,-2,-2]);
  pick('receiver',-1,1); pick('payer',-1,0); pick('quick',-1,2);
  pick('add-win'); pick('receiver',-2,2); p.commit();
  assert.deepEqual(book.gameTotals(p.game),[1,1,0,-2]);
  pick('draw'); p.commit(); p.edit(event({i:1})); pick('quick',-2,1); p.commit();
  assert.deepEqual(book.gameTotals(p.game),[0,1,1,-2]);
  sheet.finish(p.game); p.save();
  assert.equal(p.data.view.payments.length,2);
  p.showRates(); p.editRates(); p.setRate(event({i:0},'3')); p.saveRates();
  assert.equal(p.data.rates.patterns[0].value,3);
  p.onUnload();
});
test('骷髅王单人和多人记满九轮自动结算，伯明翰按分排序并保留详情', () => {
  for (const type of ['solo','multi']) {
    const setup=page('setup',{mode:'skull'});
    setup.choose(event({type})); setup.start();
    const p = page('game',{id:url.split('id=')[1]});
    assert.equal(p.game.players.length,type==='solo'?1:2);
    for(let i=0;i<9;i++) {
      p.change(event({action:'step',i:0,value:10})); p.commit();
    }
    assert.equal(p.game.status,'finished');
    assert.equal(p.data.view.ranking[0].total,90);
    p.onUnload();
  }
  page('setup',{mode:'brass'});
  const b=page('game',{id:url.split('id=')[1]});
  b.adjust(event({seat:0,step:5})); b.adjust(event({seat:1,step:-1}));
  b.nextBrass();
  assert.deepEqual(b.game.brass.order,[1,2,3,0]);
  b.toggleBrass();
  assert.deepEqual(b.data.view.totals,[5,-1,0,0]);
  b.onUnload();
});
test('四季物语从辅助进入，四色可同格、跨百、续用、撤销和确认清空', t => {
  const home = page('home');
  const card = home.data.tools.find(item => item.mode === 'seasons');
  home.select(event(card));
  home.onUnload();
  assert.equal(url, '/pages/seasons/index?mode=seasons');
  const p = page('seasons');
  const change = (action, value) => p.change(event({action, value}));
  assert.equal(p.data.units[0].length, 4);
  change('cell', 99);
  change('step', 1);
  change('select', 1);
  change('hundred', 200);
  assert.deepEqual(p.data.scores, [100,200,0,0]);
  assert.equal(p.data.units[0].length, 4);
  assert.equal(p.data.bases[0].length, 2);
  change('cell', 42);
  const restored = page('seasons');
  assert.deepEqual(restored.data.scores, [100,242,0,0]);
  assert.equal(restored.data.selected, 1);
  restored.change(event({action:'undo'}));
  assert.deepEqual(restored.data.scores, [100,200,0,0]);

  const account = require('./utils/account');
  const key = account.key;
  t.after(() => { account.key = key; });
  account.key = name => 'another.' + name;
  assert.deepEqual(page('seasons').data.scores, [0,0,0,0]);
  account.key = key;
  let confirm = false;
  const original = globalThis.wx;
  t.after(() => { globalThis.wx = original; });
  globalThis.wx = {...original, showModal:options => options.success({confirm})};
  restored.reset();
  assert.deepEqual(page('seasons').data.scores, [100,200,0,0]);
  confirm = true;
  restored.reset();
  assert.deepEqual(page('seasons').data.scores, [0,0,0,0]);
  assert.equal(restored.data.canUndo, false);
});
test('水晶池按当前颜色偷取，跳过零分，重开页面后一次撤销还原四色', t => {
  let p = page('seasons');
  const saved = storage.get(p.storageKey);
  t.after(() => saved ? storage.set(p.storageKey, saved) : storage.delete(p.storageKey));
  const change = (action, value) => p.change(event({action, value}));
  change('reset');
  assert.equal(p.data.steal.canSteal, false);
  for (const i of [1,2,3]) {
    change('select', i);
    change('cell', i);
  }
  change('select', 0);
  assert.equal(p.data.steal.label, '偷取 +3');
  change('steal');
  assert.deepEqual(p.data.scores, [3,0,1,2]);
  assert.equal(p.data.steal.label, '偷取 +2');
  change('steal');
  assert.deepEqual(p.data.scores, [5,0,0,1]);
  p = page('seasons');
  change('undo');
  assert.deepEqual(p.data.scores, [3,0,1,2]);
  change('select', 1);
  change('steal');
  assert.deepEqual(p.data.scores, [2,3,0,1]);
  change('hundred', 200);
  change('cell', 99);
  assert.equal(p.data.steal.canSteal, false);
  assert.equal(p.data.steal.label, '超出上限');
});
test('2048 续局、贪吃蛇转向、方块直落和后台暂停', () => {
  const merge = page('arcade',{mode:'merge'});
  merge.state = {cells:[2,2,...Array(14).fill(0)],score:0};
  merge.renderMerge(); merge.command('left');
  assert.equal(merge.data.score,4);
  assert.deepEqual(page('arcade',{mode:'merge'}).state,merge.state);
  const snake = page('arcade',{mode:'snake'});
  snake.command('up'); snake.advanceSnake(); snake.onHide();
  assert.equal(snake.state.direction,'up');
  assert.equal(snake.data.phase,'paused');
  const drops = page('arcade',{mode:'drops'});
  drops.command('drop'); drops.onHide();
  assert.ok(drops.state.score>0);
  assert.equal(drops.data.phase,'paused');
  for (const p of [merge,snake,drops]) p.onUnload();
});

test('软糖方块按信息栏下方的可用宽高等比缩放，旋转、移动、下移和直落均可用手势完成', t => {
  t.mock.timers.enable({apis:['setTimeout']});
  const p = page('arcade',{mode:'drops'});
  t.after(() => p.onUnload());
  let stage;
  p.createSelectorQuery = () => ({
    select(selector) { assert.equal(selector,'.stage'); return this; },
    boundingClientRect() {},
    exec(done) { done([stage]); }
  });
  for (const [width,height] of [[292,302],[347,480],[362,560],[320,720]]) {
    stage = {width,height};
    p.onResize();
    const {boardWidth,boardHeight} = p.data;
    assert.ok(boardWidth <= width && boardHeight <= height);
    assert.ok(boardWidth === width || boardHeight === height);
    assert.ok(Math.abs((boardWidth-16)/8 - (boardHeight-16)/17) < 1e-6);
  }
  p.toggle();
  const piece = p.state.active;
  piece.cells = [[0,0],[1,0]];
  const start = () => p.touchStart({touches:[{clientX:100,clientY:100}]});
  const end = (dx=0,dy=0) => p.touchEnd({changedTouches:[{clientX:100+dx,clientY:100+dy}]});
  const x = piece.x;
  start(); end(-38);
  assert.equal(piece.x,x-1);
  start(); end(38);
  assert.equal(piece.x,x);
  start(); end();
  assert.deepEqual(piece.cells,[[0,0],[0,1]]);
  start(); p.softDrop(); t.mock.timers.tick(85); end();
  assert.equal(piece.y,2);
  t.mock.timers.tick(170);
  assert.equal(piece.y,2);
  assert.deepEqual(piece.cells,[[0,0],[0,1]]);
  start(); end(0,65);
  assert.equal(p.data.score,5);
  start(); p.softDrop(); p.toggle();
  const paused = structuredClone(p.state);
  t.mock.timers.tick(1200);
  assert.equal(p.data.phase,'paused');
  assert.deepEqual(p.state,paused);
});

test('首页糖果 Logo 和每个玩法入口都绑定了循环播放、有画面变化的关键帧', () => {
  const read = file => readFileSync(join(root,'pages/home',file),'utf8');
  const home = read('index.wxss');
  const mark = read('mark.wxss');
  const catalog = read('catalog.wxss');
  assert.match(home, /@import ["']\.\/mark\.wxss["']/);
  assert.match(home, /@import ["']\.\/catalog\.wxss["']/);
  const moving = new Set();
  for (const [,name,body] of [home,mark,catalog].join('\n').matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?)\n\}/g)) {
    const frames = new Set(Array.from(body.matchAll(/\{([^}]+)\}/g), m => m[1].trim()));
    // 只有 to 的轨道和车轮从元素的初始状态开始播放。
    if (/^\s*to\s*\{/.test(body)) frames.add('');
    if (frames.size > 1 && /transform:|opacity:/.test(body)) moving.add(name);
  }
  assert.match(mark, /\.mark-animated\s*\{[^}]*animation-iteration-count:\s*infinite/);
  for (const name of ['mark-flip','mark-blink','mark-bounce']) {
    assert.ok(mark.includes('animation-name: '+name+';') && moving.has(name), name);
  }
  const modes = new Set();
  const template = read('catalog.wxml');
  for (const [,layer,mode,name] of catalog.matchAll(/\.plane\.(layer-(\w+)-\d+)\s*\{\s*animation:\s*([\w-]+)\s+[^;}]*infinite/g)) {
    if (template.includes('plane '+layer+'"') && moving.has(name)) modes.add(mode);
  }
  if (/\.machine\s*\{\s*animation:\s*machine-bob [^;}]*infinite/.test(home) && moving.has('machine-bob')) modes.add('draw');
  for (const group of ['scores','tools','party','arcade']) {
    for (const item of configs.home.data[group]) assert.ok(modes.has(item.mode), item.title+' 缺少循环动画');
  }
});

const compiler = '/Applications/wechatwebdevtools.app/Contents/Resources/app.asar.unpacked/node_modules/wcc-exec';
test('微信编译器逐页检查 WXSS 和 WXML，渲染入口并查找缺失资源、事件', {skip:!existsSync(join(compiler,'wcc'))}, () => {
  const files = readdirSync(join(root,'pages'),{recursive:true}).map(f=>'./pages/'+f);
  const partials = files.filter(file=>file.endsWith('.wxss') && !file.endsWith('/index.wxss'));
  for (const f of ['./app.wxss', ...files.filter(f => f.endsWith('/index.wxss'))]) {
    execFileSync(join(compiler,'wcsc'), [f,...partials], {cwd:root});
  }
  const code = execFileSync(join(compiler,'wcc'), files.filter(f=>f.endsWith('.wxml')), {cwd:root,encoding:'utf8'});
  const warnings = [];
  const report = (...args) => warnings.push(args.join(' '));
  const sandbox = vm.createContext({window:{}, console:{log:report,warn:report,error:report}});
  vm.runInContext(code,sandbox);
  function inspect(p,name) {
    const tree = sandbox.$gwx('./pages/'+name+'/index.wxml')(p.data);
    function visit(node) {
      for (const [attr,val] of Object.entries(node.attr||{})) {
        if (/^(bind|catch)/.test(attr)) assert.equal(typeof p[val], 'function', name + ' 未绑定 ' + val);
        if (attr==='src') assert.ok(val && existsSync(join(root,val)),name + ' 缺少 ' + val);
      }
      for (const child of node.children || []) visit(child);
    }
    visit(tree);
    assert.deepEqual(warnings,[],name + ' 渲染警告 ' + warnings.join('\n'));
    return JSON.stringify(tree);
  }
  const start = page('home');
  const home = inspect(start,'home');
  assert.match(home,/mark-faces\.png/);
  assert.match(home,/mark-eyes\.png/);
  for (const group of ['scores','tools','party','arcade']) {
    for (const item of start.data[group]) {
      const pattern = item.mode === 'draw' ? 'machine' : 'layer-' + item.mode + '-';
      assert.ok(home.includes(pattern),'缺少首页动画 '+item.mode);
    }
  }
  start.onHide();
  assert.match(inspect(start,'home'),/motion-paused/);
  start.onShow();
  assert.doesNotMatch(inspect(start,'home'),/motion-paused/);
  start.onUnload();
  assert.equal(home.match(/"bindtap":"select"/g).length,13);
  const pool = inspect(page('seasons'),'seasons');
  assert.equal(pool.match(/"data-action":"cell"/g).length,100);
  assert.equal(pool.match(/"data-action":"hundred"/g).length,3);
  assert.equal(pool.match(/"data-action":"steal"/g).length,1);
  assert.equal(pool.match(/"class":"marker /g).length,8);
  assert.doesNotMatch(home,/最近对局|常用玩家|历史对局|对局记录/);
  assert.match(home,/扫一扫/);
  assert.deepEqual(app.tabBar.list.map(item=>item.text),['首页','我的']);
  for (const tab of app.tabBar.list) {
    assert.ok(app.pages.includes(tab.pagePath));
    for (const image of [tab.iconPath,tab.selectedIconPath]) assert.ok(existsSync(join(root,image)));
  }
  const mine = page('mine');
  const guest = inspect(mine,'mine');
  for (const text of ['常用玩家','微信登录','历史对局','最近对局']) assert.ok(guest.includes(text));
  const person = {loggedIn:true,name:'测试用户',nickname:'测试用户',avatar:'/art/mark.png',code:'ABCD1234',joined:'2026年12月20日'};
  mine.setData({person});
  const loggedIn = inspect(mine,'mine');
  assert.match(loggedIn,/个人信息/);
  assert.doesNotMatch(loggedIn,/微信登录/);
  const details = inspect({...configs.profile,data:{person}},'profile');
  for (const text of ['chooseAvatar','nickname','测试用户','ABCD1234','退出登录']) assert.ok(details.includes(text));
  for (const name of ['players','history','first']) inspect(page(name),name);
  for (const mode of ['custom','skull']) inspect(page('setup',{mode}),'setup');
  for (const mode of ['snake','drops','merge']) {
    const p=page('arcade',{mode});
    const screen=inspect(p,'arcade');
    if (mode==='drops') {
      assert.doesNotMatch(screen,/keypad|keyTap/);
      for (const label of ['下一块','消行','等级','长按下移','下滑直落','softDrop']) assert.ok(screen.includes(label));
    } else {
      assert.equal(screen.match(/"bindtap":"keyTap"/g).length,4);
    }
    p.onUnload();
  }
  for (const mode of ['','dice','killer','roles','sgs']) {
    const p=page('room',{mode});
    inspect(p,'room');
    const room = {mode,code:'123456',name:'甲',host:true,status:'已连接'};
    const names = ['甲','乙','丙','丁','戊'];
    const game = mode ? {ready:names,capacity:5,phase:'lobby',round:0} : null;
    if (mode==='roles') game.roles = [{name:'侦探',count:1},{name:'平民',count:4}];
    p.render(room,{version:1,names,game});
    assert.match(inspect(p,'room'),mode?/开始游戏/:/选择记分方式/);
    if (!mode) {
      const board = {players:names,totals:[1,2,3,4,5],rounds:[[1,2,3,4,5]]};
      p.render({...room,host:false},{version:2,names,game,board});
      assert.match(inspect(p,'room'),/累计/);
    } else if (mode==='dice') {
      p.render(room,{version:2,names,game:{...game,phase:'playing',round:1,bids:[],turn:'甲',hand:[1,2,3,4,5]}});
      assert.match(inspect(p,'room'),/查看我的骰子/);
      p.peek();
      const hand = inspect(p,'room');
      assert.match(hand,/收起骰子/);
      assert.equal(hand.match(/die die-/g).length,11);
    } else {
      p.render(room,{version:2,names,game:{...game,phase:'dealt',round:1,role:'私密身份'}});
      assert.doesNotMatch(inspect(p,'room'),/私密身份/);
      p.showRole();
      assert.match(inspect(p,'room'),/私密身份/);
      p.hideRole();
      assert.doesNotMatch(inspect(p,'room'),/私密身份/);
    }
    p.onUnload();
  }
  for (const mode of ['mahjong','custom','skull','brass']) {
    const g = book.createGame({mode,players:mode==='brass'?book.brassPlayers:['东','南','西','北'],title:'测试'});
    const p=page('game',{id:g.id});
    const tree=inspect(p,'game');
    assert.match(tree,/保存本局收付|保存本笔得分|保存本轮得分|下一轮/);
    if (mode==='mahjong') {
      p.showRates();
      assert.match(inspect(p,'game'),/十三幺/);
    }
    p.onUnload();
  }
});
