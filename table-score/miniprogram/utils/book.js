const {gameProgress, gameTotals} = require('./rules/scores');
const {brassPlayers, createBrassState} = require('./rules/brass');
const account = require('./account');

const metaKey = 'tongzhuo.book.v1';
const gamePrefix = 'tongzhuo.game.v1.';
let data;
let scope;
let nextId = 0;
let unreadable = false;
let warned = false;

function makeId() {
  // 本机记录和模板只需本地唯一，不作为房间或登录凭证。
  return Date.now().toString(36) + '-' + (++nextId).toString(36) + '-' + Math.random().toString(36).slice(2,10);
}

function warn(message) {
  if (warned) return;
  warned = true;
  wx.showModal({title:'本地存储异常', content:message, showCancel:false, complete() { warned = false; }});
}

// 每局单独存放，更新草稿只写当前对局。用存储键本身作索引，避免双写中断。
function readData(prefix) {
  let saved = {};
  const games = [];
  let failed = false;
  let badMeta = false;
  try {
    saved = wx.getStorageSync(prefix + metaKey) || {};
    if (typeof saved !== 'object') throw Error('invalid metadata');
  } catch (_) {
    saved = {};
    badMeta = failed = true;
  }
  try {
    const keys = wx.getStorageInfoSync().keys;
    for (const key of keys) {
      if (!key.startsWith(prefix + gamePrefix)) continue;
      try {
        const game = wx.getStorageSync(key);
        if (game && prefix + gamePrefix + game.id === key && Array.isArray(game.players) &&
            (game.mode !== 'brass' || game.brass)) games.push(game);
        else failed = true;
      } catch (_) { failed = true; }
    }
  } catch (_) { failed = true; }
  const result = {
    favorites: Array.isArray(saved.favorites) ? saved.favorites : [],
    templates: Array.isArray(saved.templates) ? saved.templates : [],
    setupDrafts: saved.setupDrafts || {},
    firstPlayer: saved.firstPlayer || {players:[], winner:''},
    games
  };
  return {result,failed,badMeta};
}

function getData() {
  const prefix = account.key('');
  if (data && scope === prefix) return data;
  const loaded = readData(prefix);
  scope = prefix;
  data = loaded.result;
  unreadable = loaded.badMeta;
  if (loaded.failed) warn('部分记录暂时无法读取，请重新打开小程序后再试。原记录已保留。');
  return data;
}

function write(key, value) {
  try {
    wx.setStorageSync(key, value);
    return true;
  } catch (_) {
    warn('这次修改未能存到本机。请保留当前页面，检查存储空间后再试。');
    return false;
  }
}
function persist() {
  const {favorites, templates, setupDrafts, firstPlayer} = getData();
  if (unreadable) return false;
  return write(scope + metaKey, {favorites, templates, setupDrafts, firstPlayer});
}

// 只有用户确认时才复制本机游客的常用玩家和对局。保留两边原记录，重试不会覆盖已修改的对局。
function importGuest() {
  if (!account.user()) throw Error('请先登录');
  const guest = readData('');
  const target = getData();
  if (guest.failed || unreadable) throw Error('部分记录读取失败，请重新打开小程序后再试');
  const before = target.favorites;
  target.favorites = Array.from(new Set([...before,...guest.result.favorites]));
  const players = target.favorites.length - before.length;
  if (players && !persist()) {
    target.favorites = before;
    return null;
  }
  const existing = new Set(wx.getStorageInfoSync().keys);
  let games = 0;
  for (const game of guest.result.games) {
    const key = scope + gamePrefix + game.id;
    if (existing.has(key)) continue;
    if (!write(key,game)) return null;
    target.games.push(game);
    games++;
  }
  return {players,games};
}
function getGame(id) {
  return getData().games.find(game => game.id === id);
}
function getRoom() {
  return require('./rooms').getRoom();
}
function saveGame(game, creating = false) {
  const games = getData().games;
  if (!creating && !games.includes(game)) return false;
  game.updatedAt = Date.now();
  if (!write(scope + gamePrefix + game.id, game)) return false;
  const at = games.findIndex(g => g.id === game.id);
  if (at === -1) games.unshift(game);
  else games[at] = game;
  const room = getRoom();
  if (room && room.host && room.gameId === game.id) require('./rooms').publish(game);
  return true;
}
function createGame({mode, title, players, items, skullScoring}) {
  const game = {
    id:makeId(), mode, title, players:players.slice(), items:(items || []).slice(),
    status:'active', createdAt:Date.now()
  };
  if (mode === 'brass') game.brass = createBrassState();
  if (mode === 'skull') game.skullScoring = skullScoring;
  return saveGame(game,true) ? game : null;
}
function sortedGames() {
  return getData().games.slice().sort((a,b) => b.updatedAt - a.updatedAt);
}
const pad = n => String(n).padStart(2, '0');
function summarize(game) {
  const d = new Date(game.updatedAt);
  return {
    id:game.id, title:game.title, mode:game.mode,
    finished:game.status === 'finished', players:game.players.join('、'),
    progress:gameProgress(game),
    stamp:(d.getMonth()+1) + '月' + d.getDate() + '日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
  };
}
module.exports = {makeId, getData, persist, importGuest, getGame, getRoom, saveGame, createGame,
  sortedGames, summarize, brassPlayers, createBrassState, gameProgress, gameTotals};
