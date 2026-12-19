import { initRooms } from './rooms.js?v=1.12.0';
import { identityModes } from './identity-rules.js?v=1.12.0';
import { candyOrbit, catalogArt, catalogTrail, tableArt } from './candy.js?v=1.10.5';
import { renderFirst, renderFirstSettings } from './first.js?v=1.10.5';
import { renderSetup, renderPlayers } from './setup.js?v=1.10.5';
import { renderGame, gameProgress } from './game.js?v=1.10.5';
import { brassPlayers, createBrassState, renderBrassDetails } from './brass.js?v=1.10.5';
import { bestScore } from './arcade.js?v=1.10.5';
import { renderSnake } from './snake.js?v=1.10.5';
import { renderMerge } from './merge.js?v=1.10.5';
import { renderDrops } from './drops.js?v=1.10.5';

const MODES = {
  mahjong: ['麻将', '多人收付，按局结算'],
  skull: ['骷髅王', '单人或多人，九轮记分'],
  custom: ['通用积分', '自定分项，灵活加减'],
  brass: ['伯明翰', '四色计分，按分排顺序']
};
const ACTIVITIES = {
  draw: ['抽取先手', '随机选出先手玩家', '#/first'],
  killer: [identityModes.killer.title, '5–10 人，随机分身份', '#' + identityModes.killer.path],
  sgs: [identityModes.sgs.title, '5–10 人，标准身份局', '#' + identityModes.sgs.path],
  snake: ['贪吃蛇', '吃糖果，挑战最高分', '#/games/snake', renderSnake],
  merge: ['软糖 2048', '合并数字，凑出 2048', '#/games/2048', renderMerge],
  drops: ['软糖方块', '拼满一行就能消除', '#/games/blocks', renderDrops]
};
const CATALOG = [
  { id:'scores', title:'记分', art:'cards', items:['mahjong', 'skull', 'custom'] },
  { id:'tools', title:'辅助', art:'wand', items:['brass', 'draw', 'sgs'] },
  { id:'games', title:'游戏', art:'gamepad', items:['killer', 'snake', 'merge', 'drops'] }
];
const shapes = {
  dice: '<rect x="3" y="3" width="18" height="18" rx="3.5"/><g fill="currentColor" stroke="none"><circle cx="7.5" cy="7.5" r="1.55"/><circle cx="16.5" cy="7.5" r="1.55"/><circle cx="12" cy="12" r="1.55"/><circle cx="7.5" cy="16.5" r="1.55"/><circle cx="16.5" cy="16.5" r="1.55"/></g>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  book: '<path d="M5 5a2 2 0 0 1 2-2h12v18H7a2 2 0 0 1-2-2V5Zm0 13a2 2 0 0 1 2-2h12M9 7h6M9 10h4"/>',
  players: '<circle cx="9" cy="8" r="3.2"/><path d="M2.5 20v-1.5a6.5 6.5 0 0 1 13 0V20M16 4.9a3.2 3.2 0 0 1 0 6.2m1.5 3a5.6 5.6 0 0 1 4 5.4"/>',
  offline: '<path d="M7 17.5H6a4.5 4.5 0 0 1-.5-9 6.6 6.6 0 0 1 12.7-1.2A5.2 5.2 0 0 1 19 17.5"/><path d="m8.5 15.6 2.7 2.7 5.6-5.7"/>',
  signal: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5m0 4h.01"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.3 15.3 5 5"/>',
  resume: '<circle cx="12" cy="12" r="9"/><path d="m10.3 8.4 5 3.6-5 3.6z"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>'
};
function icon(name, size = 18) {
  return '<svg class="ui-icon" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(shapes[name] || '')+'</svg>';
}
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
}
const root = document.querySelector('#content');
const key = 'tongzhuo.scorebook.v1';
const blankData = () => ({games:[], favorites:[], templates:[], setupDrafts:{}, firstPlayer:{players:[],winner:'',draft:''}});
const data = blankData();
function restore(raw) {
  const saved = raw ? JSON.parse(raw) : blankData();
  for (const field of ['games','favorites','templates']) data[field] = Array.isArray(saved[field]) ? saved[field] : [];
  data.firstPlayer = saved.firstPlayer && Array.isArray(saved.firstPlayer.players) ? saved.firstPlayer : blankData().firstPlayer;
  data.setupDrafts = saved.setupDrafts && typeof saved.setupDrafts === 'object' ? saved.setupDrafts : {};
}
let storageFailed = false;
try { restore(localStorage.getItem(key)); } catch { storageFailed = true; }
const notice = document.querySelector('#notice');
let timer, noticeRoute;
function notify(message, route) {
  noticeRoute = route;
  notice.textContent = message;
  notice.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { notice.hidden = true; }, 3500);
}
const rooms = initRooms({data, root, modes:MODES, groups:CATALOG, esc, notify, go, icon});
function persist() {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    rooms.publish();
    if (storageFailed) {storageFailed = false; showOffline();}
    return true;
  } catch {
    storageFailed = true;
    showOffline();
    notify('浏览器未能保存这次变更。请保留本页，并检查浏览器存储空间。');
    return false;
  }
}
function go(path) {
  if (location.hash === '#'+path) navigate();
  else location.hash = path;
}
function createGame({mode,title,players,items,skullScoring}) {
  const now = Date.now();
  const game = {id:crypto.randomUUID(), mode, title, players:[...players], items:[...(items || [])], status:'active', createdAt:now, updatedAt:now};
  if (mode === 'skull') game.skullScoring = skullScoring;
  if (mode === 'brass') game.brass = createBrassState();
  data.games.unshift(game);
  persist();
  const [, page, , code] = location.hash.split('/');
  if (page === 'setup' && rooms.canStart(code)) rooms.attach(game.id);
  return game;
}
const ctx = {
  data, persist, icon,
  notify:message => notify(message, previousRoute),
  openFirstDraw:() => go('/first/draw'),
  pickFirst:id => go('/first/'+encodeURIComponent(id)),
  save(game) {
    game.updatedAt = Date.now();
    return persist();
  },
  startGame(options) {
    const game = createGame(options);
    go('/game/'+game.id);
  }
};
const sortedGames = () => data.games.filter(g => g.mode !== 'brass' || g.brass).sort((a,b) => b.updatedAt-a.updatedAt);
function stamp(ms) {
  return new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(ms);
}
function records(list) {
  return '<ul class="game-list">'+list.map(g => {
    const finished = g.status === 'finished';
    return `<li><a class="record" href="#/game/${encodeURIComponent(g.id)}">
      <img alt="" src="./art/${esc(g.mode)}.webp" loading="lazy">
      <div class="record-info"><h3>${esc(g.title)}<span class="status-tag ${finished ? 'done' : ''}">${finished ? '已结束' : '进行中'}</span></h3><p>${esc(g.players.join('、'))}</p></div>
      <div class="record-extra"><strong>${esc(gameProgress(g))}</strong><time>${esc(stamp(g.updatedAt))}</time></div>${icon('arrow')}
    </a></li>`;
  }).join('')+'</ul>';
}
function emptyPanel(title, hint) {
  return `<div class="empty-panel"><span class="empty-ico">${tableArt('book')}${candyOrbit(4,0)}</span>
    <div>${title ? '<strong>' + title + '</strong>' : ''}<p>${hint}</p></div></div>`;
}
function catalogCard(id, slot) {
  const [name, description, href = '#/setup/' + id, play] = ACTIVITIES[id] || MODES[id];
  const record = play ? bestScore(id) : 0;
  const badge = record ? `<span class="catalog-best" aria-label="最高分 ${record}">${tableArt('star')}${record}</span>` : '';
  const art = id === 'draw' ? tableArt('machine') + candyOrbit(1, 3)
    : `<img class="catalog-scene" src="./art/catalog-${id}.svg" width="180" height="144" alt=""
        data-still="./art/${identityModes[id]?.image || id + '.webp'}" draggable="false">`;
  return `<a class="catalog-game game-${id}" href="${href}" style="--slot:${slot}">
    <div class="catalog-art">${art}${badge}</div>
    <div class="catalog-caption"><h3>${name}</h3><p>${description}</p>${icon(play || id === 'killer' ? 'resume' : 'arrow', 17)}</div>
  </a>`;
}
function dashboard() {
  const list = sortedGames();
  let slot = 0;
  const catalog = CATALOG.map(({id, title, art, items}) => `
    <nav class="catalog-group catalog-${id}" aria-labelledby="catalog-${id}">
      <h2 class="catalog-title" id="catalog-${id}">${catalogArt(art)}${title}${catalogTrail(id)}</h2>
      <div class="club-catalog" style="--columns:${items.length}">${items.map(item => catalogCard(item, slot++)).join('')}</div>
    </nav>`).join('');

  root.innerHTML = '<div class="club-home"><h1 class="home-title">同桌记分</h1>' + rooms.home() +
    '<div class="catalog-groups">' + catalog + '</div>' +
    '<section class="club-recent"><header><h2>' + catalogArt('book') + '最近对局</h2>' +
    '<a class="section-action" href="#/history">查看全部' + icon('arrow',16) + '</a></header>' +
    (list.length ? records(list.slice(0,3)) : emptyPanel('', '开局后，最近的对局会显示在这里。')) +
    '</section></div>';
  for (const image of root.querySelectorAll('.catalog-scene')) {
    image.addEventListener('error', () => {
      image.classList.remove('catalog-scene');
      image.src = image.dataset.still;
    }, {once:true});
  }
}
let historyStatus = 'all';
let historyQuery = '';
function historyPage() {
  root.innerHTML = `<section class="history-page">
    <h1>${tableArt('book')}对局记录</h1>
    <div class="history-tools"><div class="history-filters" role="group" aria-label="对局状态"></div>
    <label class="history-search">${icon('search',19)}<input type="search" aria-label="搜索游戏或玩家" placeholder="搜索游戏或玩家"></label></div>
    <div id="history-list"></div></section>`;
  const input = root.querySelector('input');
  input.value = historyQuery;
  const filters = root.querySelector('.history-filters');
  const games = sortedGames();
  function updateList() {
    const query = historyQuery.trim().toLocaleLowerCase();
    const list = games.filter(g => (historyStatus === 'all' || g.status === historyStatus) && [g.title,...g.players].join(' ').toLocaleLowerCase().includes(query));
    root.querySelector('#history-list').innerHTML = list.length ? records(list) : games.length ? emptyPanel('没有匹配的对局','试试其他游戏名、玩家名或对局状态。') : emptyPanel('还没有对局记录','到记分台选择游戏，开局后会自动保存在这里。');
  }
  filters.innerHTML = [['all','全部'],['active','进行中'],['finished','已结束']].map(([key,label]) => {
    const count = key === 'all' ? games.length : games.filter(g => g.status === key).length;
    return `<button type="button" data-key="${key}" aria-pressed="${key === historyStatus}">${label}<span>${count}</span></button>`;
  }).join('');
  filters.onclick = event => {
    const button = event.target.closest('button');
    if (!button || historyStatus === button.dataset.key) return;
    historyStatus = button.dataset.key;
    for (const item of filters.children) item.setAttribute('aria-pressed', item === button);
    updateList();
    enterView(root.querySelector('#history-list'));
  };
  input.oninput = () => { historyQuery = input.value; updateList(); };
  updateList();
}
function enterView(element) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  element.animate([{ opacity:.4, translate:'0 8px' }, { opacity:1, translate:'0 0' }],
    { duration:240, easing:'cubic-bezier(.2,.75,.25,1)' });
}
document.querySelector('#scan-room').addEventListener('click', async () => {
  try {
    const {openScanner} = await import('./scan.js?v=1.12.0');
    if (!siteHeader.hidden) openScanner(go);
  } catch {
    notify('扫码工具未能加载，请刷新后再试。', previousRoute);
  }
});

const siteHeader = document.querySelector('.appbar');
const pageTop = document.querySelector('.page-top');
const pageBack = document.querySelector('#page-back');
const ratesButton = document.querySelector('#mahjong-rates-button');
ratesButton.addEventListener('click', async () => {
  try {
    const { showMahjongRates } = await import('./mahjong-rates.js?v=1.10.5');
    if (!ratesButton.hidden) showMahjongRates();
  } catch {
    notify('倍率表暂时无法打开，请刷新后再试。', previousRoute);
  }
});
let previousRoute;
let leavePage;
function navigate({scroll=true} = {}) {
  const route = location.hash.slice(1) || '/';
  if (route !== previousRoute) document.querySelector('#mahjong-rates[open]')?.close();
  // Scorebook updates from another tab should not interrupt a mini-game.
  if (leavePage && route === previousRoute) return;
  leavePage?.();
  leavePage = undefined;
  if (noticeRoute && route !== noticeRoute) notice.hidden = true;
  const [, page, id, code] = route.split('/');
  rooms.updateBar();
  const roomSetup = page === 'setup' && code;
  if (roomSetup && !rooms.canStart(code)) {
    go('/');
    return;
  }
  const game = (page === 'game' || page === 'first') ? data.games.find(g => g.id === id) : undefined;
  ratesButton.hidden = page !== 'game' || game?.mode !== 'mahjong';
  if (page === 'setup' && id === 'mahjong') {
    const board = createGame({
      mode: 'mahjong',
      title: MODES.mahjong[0],
      players: ['东', '南', '西', '北']
    });
    history.replaceState(null, '', '#/game/'+board.id);
    navigate({scroll});
    return;
  }
  if ((page === 'setup' && id === 'brass') || (game?.mode === 'brass' && (!game.brass || page === 'first'))) {
    const board = (roomSetup ? null : data.games.find(g => g.mode === 'brass' && g.brass && !rooms.owns(g.id)))
      ?? createGame({mode:'brass', title:MODES.brass[0], players:brassPlayers});
    history.replaceState(null, '', '#/game/'+board.id);
    navigate({scroll});
    return;
  }
  const drawPage = page === 'first' && (Boolean(game) || id === 'draw');
  const arcade = Object.values(ACTIVITIES).find(([, , href, render]) => render && href === '#' + route);
  document.body.classList.toggle('first-draw-view', drawPage);
  document.body.classList.toggle('first-settings-view', page === 'first' && !drawPage);
  let title = '记分台';
  let parent = '/';
  if (identityModes[id]?.path === '/' + page + '/' + id) {
    title = identityModes[id].title;
    leavePage = rooms.identityPanel(id, code);
  }
  else if (page === 'room') { title = '联机房间'; rooms.panel(id); }
  else if (arcade) { title = arcade[0]; leavePage = arcade[3](root, pageTop, title); }
  else if (page === 'setup' && Object.hasOwn(MODES,id)) { title = MODES[id][0]+'开局'; renderSetup(root,id,ctx); }
  else if (page === 'first') {
    title = '抽取先手';
    if (drawPage) {
      parent = game ? '/game/'+encodeURIComponent(game.id) : '/first';
      renderFirst(root,ctx,game);
    } else renderFirstSettings(root,ctx);
  }
  else if (page === 'players') { title = '常用玩家'; renderPlayers(root,ctx); }
  else if (page === 'history') { title = '对局记录'; historyPage(); }
  else if (page === 'game' && game?.brass && route === '/game/'+id+'/details') {
    title = '伯明翰得分详情';
    parent = '/game/'+id;
    renderBrassDetails(root,game);
  }
  else if (page === 'game' && game) {
    title = game.title;
    if (previousRoute === '/history' || previousRoute === '/setup/'+game.mode) parent = previousRoute;
    renderGame(root,game,ctx);
  } else dashboard();

  if (roomSetup) parent = '/room';
  if (history.state?.scoreRoute !== route) {
    history.replaceState({scoreRoute:route, parent, returnToPrevious:previousRoute === parent}, '');
  }
  previousRoute = route;
  const detail = title !== '记分台' || (page === 'game' && Boolean(game));
  siteHeader.hidden = detail;
  pageTop.hidden = !detail;
  document.body.classList.toggle('detail-view', detail);
  document.title = title+' · 同桌记分';
  if (scroll) {
    window.scrollTo(0,0);
    if (detail && !drawPage && page !== 'first' && !game?.brass) enterView(root);
    if (detail) pageBack.focus({preventScroll:true});
  }
}
pageBack.addEventListener('click', () => {
  const state = history.state;
  if (state?.returnToPrevious) history.back();
  else go(state?.parent || '/');
});
window.addEventListener('hashchange', () => navigate());
document.querySelector('.skip-link').onclick = e => {e.preventDefault(); root.focus();};
window.addEventListener('storage', e => {
  if (e.key === key || e.key === null) {
    try { restore(localStorage.getItem(key)); navigate({scroll:false}); } catch { notify('读取本机记录失败。'); }
  }
});
const localPreview = ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
let cacheState = 'preparing';
function showOffline() {
  const badge = document.querySelector('#offline-state');
  let label, warn = false;
  if (storageFailed) {label='本机存储不可用'; warn=true;}
  else if (localPreview) label = '本地预览';
  else if (cacheState === 'ready') label = navigator.onLine ? '离线可用' : '离线记分中';
  else if (cacheState === 'failed') {label='离线缓存未就绪';warn=true;}
  else label='正在缓存';
  badge.classList.toggle('warn',warn);
  badge.innerHTML = icon(warn ? 'signal' : 'offline',16) + label;
}
async function prepareOffline() {
  if (!('serviceWorker' in navigator)) {cacheState='failed';showOffline();return;}
  try {
    const registration = await navigator.serviceWorker.register('./sw.js');
    if (registration.active) {cacheState='ready';showOffline();}
    if (registration.installing) {
      const installing = registration.installing;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'redundant' && !registration.active) {cacheState='failed';showOffline();}
      });
    }
    await navigator.serviceWorker.ready;
    cacheState='ready';
  } catch {cacheState='failed';}
  showOffline();
}
window.addEventListener('online', () => {showOffline();if(cacheState==='failed') prepareOffline();});
window.addEventListener('offline', showOffline);
showOffline();
navigate();
if (!localPreview) prepareOffline();
