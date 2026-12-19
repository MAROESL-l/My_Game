import { renderIdentity } from './identity.js?v=1.12.0';
import { identityModes } from './identity-rules.js?v=1.12.0';
import {gameProgress, gameTotals} from './game.js?v=1.10.5';
import {candyPiece, candyOrbit, tableArt} from './candy.js?v=1.10.5';

function roomArt() {
  return `<div class="room-art" aria-hidden="true"><img src="./art/hero.webp" alt="">${candyOrbit(1, 0)}</div>`;
}

const key = 'tongzhuo.room.v1';
function newToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
}

async function request(body, signal) {
  const response = await fetch('./api/room', {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body), signal
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error), {status:response.status});
  return result;
}

// Only public score rows leave the host's scorebook.
function scoreboard(game, hostName) {
  const rounds = game.brass ? [...game.brass.rounds, game.brass] : game.sheet?.rounds || [];
  const totals = game.brass
    ? game.players.map((_, i) => rounds.reduce((sum, row) => sum + row.scores[i], 0))
    : gameTotals(game);
  return {
    title:game.title, progress:gameProgress(game), finished:game.status === 'finished',
    players:game.skullScoring === 'solo' && game.players[0] === '我' ? [hostName] : game.players,
    unit:game.mode === 'mahjong' ? '局' : game.mode === 'custom' ? '笔' : '轮',
    first:game.firstPlayer?.winner || '', totals,
    rounds:rounds.map(row => row.scores)
  };
}

export function initRooms({data, root, modes, groups, esc, notify, go, icon}) {
  let room;
  let board;
  let identity, identityPage;
  let names = [];
  let status = '连接中';
  let version = -1;
  let pending;
  let controller;
  let retry;
  let running = false;
  let exiting = false;
  const game = () => data.games.find(item => item.id === room?.gameId);
  const bar = document.createElement('a');
  bar.className = 'room-bar';
  bar.href = '#/room';
  document.querySelector('.page-top').append(bar);
  function updateBar() {
    bar.hidden = !room || room.mode || !room.host || ![room.gameId, room.code].some(id => id && location.hash.split('/').includes(id));
    if (room) bar.textContent = '房间 ' + room.code + ' · ' + status;
  }
  function remember(value) {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
    room = value;
  }
  function stopSync() {
    controller?.abort();
    clearTimeout(retry);
    version = -1;
    pending = board = identity = undefined;
    names = [];
    status = '连接中';
  }
  function reset() {
    stopSync();
    remember(null);
    updateBar();
    if (identityPage || location.hash.startsWith('#/room') || root.querySelector('.club-home')) go('/');
  }
  function display() {
    updateBar();
    if (identityPage) return identityPage.update(identity, names, status, version);
    const panel = root.querySelector('[data-room-panel]');
    if (!room || !panel) return;
    const connection = panel.querySelector('[data-status]');
    connection.textContent = status;
    connection.classList.toggle('connected', status === '已连接');
    const members = panel.querySelector('[data-members]');
    const people = names.length ? names : [room.name];
    // Keep the chips still when a long poll returns with no changes.
    if (members.children.length !== people.length || people.some((name, i) => members.children[i].textContent !== name)) {
      members.innerHTML = people.map((name, i) => '<li>' + candyPiece(i) + esc(name) + '</li>').join('');
    }
    const scores = panel.querySelector('[data-board]');
    if (!board) {
      if (!room.host && !scores.children.length) scores.innerHTML = '<p class="room-wait">' + candyPiece(2) + '等待房主开局…</p>';
      return;
    }
    const cells = values => values.map(value => '<td>' + esc(value ?? '—') + '</td>').join('');
    if (scores.dataset.revision === String(version)) return;
    scores.dataset.revision = version;
    const previous = scores.querySelector('.room-table');
    scores.innerHTML = '<h2>' + candyPiece(board.finished ? 3 : 4) + esc(board.title) + '</h2><p>' + (board.finished ? '已结算 · ' : '') +
      esc(board.progress) + (board.first ? ' · 先手 ' + esc(board.first) : '') + '</p>' +
      '<div class="room-table"><table><thead><tr><th>玩家</th>' +
      board.players.map(name => '<th>' + esc(name) + '</th>').join('') +
      '</tr></thead><tbody><tr><th>累计</th>' + cells(board.totals) + '</tr>' +
      board.rounds.map((row, i) => '<tr><th>第 ' + (i + 1) + ' ' + esc(board.unit || '次') + '</th>' + cells(row) + '</tr>').reverse().join('') +
      '</tbody></table></div>';
    if (previous) {
      const current = scores.querySelector('.room-table');
      current.scrollTo(previous.scrollLeft, previous.scrollTop);
      const totals = previous.querySelectorAll('tbody tr:first-child td');
      current.querySelectorAll('tbody tr:first-child td').forEach((cell, index) => {
        if (cell.textContent !== totals[index]?.textContent) cell.classList.add('room-changed');
      });
    }
  }
  async function sync() {
    if (!room || running || exiting) return;
    running = true;
    const session = room;
    const {code, token} = session;
    let delay = 0;
    try {
      const outgoing = version >= 0 && pending;
      controller = new AbortController();
      const timeout = setTimeout(() => controller.abort('timeout'), 30000);
      let result;
      try {
        result = await request({code, token, version, action:outgoing ? 'publish' : 'watch',
          board:outgoing || undefined}, controller.signal);
      } finally {
        clearTimeout(timeout);
      }
      if (room !== session) return;
      if (outgoing) {
        if (pending === outgoing) pending = null;
        board = outgoing;
      } else {
        names = result.names;
        identity = session.mode ? result[session.mode] : undefined;
        if ('board' in result) board = result.board;
      }
      version = result.version;
      status = pending ? '同步中' : '已连接';
      display();
    } catch (error) {
      if (session !== room || exiting) return;
      if (error.status === 410) {
        notify(error.message);
        reset();
        return;
      }
      if (error.status === 409) version = -1;
      else if (controller.signal.reason !== 'change') {
        status = error.status === 413 ? '记录过长，暂停同步' : '正在重连';
        delay = error.status === 413 ? 60000 : 3000;
        display();
      }
    } finally {
      running = false;
      clearTimeout(retry);
      if (room) retry = setTimeout(sync, delay);
    }
  }
  function publish() {
    if (!room?.host || !game()) return;
    const next = scoreboard(game(), room.name);
    if (JSON.stringify(next) === JSON.stringify(pending || board)) return;
    pending = next;
    status = '同步中';
    updateBar();
    controller?.abort('change');
    clearTimeout(retry);
    retry = setTimeout(sync, 120);
  }
  async function connect(form, host, token, mode) {
    const name = form.elements.nickname.value.trim();
    localStorage.setItem(key + '.test', '1');
    localStorage.removeItem(key + '.test');
    const result = await request({action:host ? 'create' : 'join', name, token, mode,
      capacity:host && mode ? Number(form.elements.capacity.value) : undefined,
      code:host ? undefined : form.elements.code.value}, AbortSignal.timeout(12000));
    if (room || !form.isConnected) return;
    remember({code:result.code, token, name, host, mode:result.mode});
    sync();
    if (room.mode) {
      const path = identityModes[room.mode].path;
      if (identityPage) {
        // Remove the invitation code without leaving an extra history entry.
        history.replaceState({...history.state, scoreRoute:path}, '', '#' + path);
        showIdentity(room.mode);
      } else location.replace('#' + path);
    } else go('/room');
  }
  function entry(host) {
    root.innerHTML = `<form class="room-card">
      <header class="room-heading">${roomArt()}<h1>${host ? '创建房间' : '加入房间'}</h1></header>
      ${host ? '' : '<label>房间号<input name="code" placeholder="6 位数字" inputmode="numeric" pattern="[1-9][0-9]{5}" maxlength="6" required></label>'}
      <label>昵称<input name="nickname" autocomplete="nickname" maxlength="12" placeholder="输入你的昵称" required></label>
      <p>${host ? '你负责记分，持有房间号的玩家可以查看比分。' : '输入房间号，加入记分或身份抽取房间。'}</p>
      <button>${icon(host ? 'dice' : 'players')}${host ? '创建房间' : '加入房间'}</button>
      <p role="alert"></p></form>`;
    const form = root.querySelector('form');
    const token = newToken();
    form.onsubmit = async event => {
      event.preventDefault();
      const button = form.querySelector('button');
      button.disabled = true;
      try {
        await connect(form, host, token);
      } catch (error) {
        form.querySelector('[role=alert]').textContent = error.status ? error.message : '连接失败，请检查网络和浏览器存储后重试。';
      } finally { button.disabled = false; }
    };
  }
  function panel(action) {
    if (!room) return entry(action === 'create');
    if (room.mode) return location.replace('#' + identityModes[room.mode].path);
    const hostAction = room.gameId
      ? '<a class="room-primary" href="#/game/' + encodeURIComponent(room.gameId) + '">打开记分台</a>'
      : groups.map(({title, art, items}) => {
          const games = items.filter(mode => Object.hasOwn(modes, mode));
          if (!games.length) return '';
          return `<h2>${tableArt(art)}${title}</h2><div class="room-games">${games.map(mode =>
            `<a href="#/setup/${mode}/${room.code}"><img src="./art/${mode}.webp" alt="">${modes[mode][0]}</a>`
          ).join('')}</div>`;
        }).join('');
    root.innerHTML = `<section class="room-card" data-room-panel>
      <header class="room-heading">${roomArt()}<h1>房间号 <strong>${esc(room.code)}</strong></h1></header>
      <div class="room-meta"><b>${room.host ? '房主' : '观看中'} · ${esc(room.name)}</b><span data-status role="status"></span></div>
      <h2>房间成员</h2><ul data-members></ul>
      ${room.host ? hostAction : ''}
      <div data-board></div>
      <p>连续 24 小时无操作后房间自动关闭。</p>
      <button class="room-exit">${room.host ? '关闭房间' : '退出房间'}</button>
    </section>`;
    root.querySelector('.room-exit').onclick = () => {
      if (!room.host || confirm('关闭后所有成员将退出，记分记录保留在本机。')) exitRoom();
    };
    display();
  }
  async function exitRoom() {
    if (exiting) return;
    exiting = true;
    controller?.abort();
    try {
      await request({action:room.host ? 'close' : 'leave', code:room.code, token:room.token}, AbortSignal.timeout(10000));
      reset();
    } catch (error) {
      if (error.status === 410) reset();
      else notify('暂时无法连接，请稍后重试。');
    } finally {
      exiting = false;
      sync();
    }
  }
  function showIdentity(mode, code) {
    identityPage?.close();
    const token = room?.token || newToken();
    identityPage = renderIdentity(root, {
      room, mode, code, esc, icon, notify, exitRoom,
      connect:(form, host) => connect(form, host, token, mode),
      // The regular watch always supplies the authoritative private view.
      send:body => request({...body, token, code:room.code}, AbortSignal.timeout(12000))
    });
    display();
  }
  function identityPanel(mode, code) {
    showIdentity(mode, code);
    return () => {
      identityPage.close();
      identityPage = undefined;
    };
  }
  function home() {
    return `<section class="room-lobby">
      ${roomArt()}
      <div class="lobby-heading"><h2>联机房间</h2><p>${identityModes[room?.mode]?.title || '一人记分，全桌同步'}</p></div>
      <nav class="room-actions" aria-label="联机房间">${room
        ? '<a href="' + (room.mode ? '#' + identityModes[room.mode].path : '#/room') + '">' + icon('players') + '返回房间 ' + esc(room.code) + '</a>'
        : '<a href="#/room/create">' + icon('dice') + '创建房间</a><a href="#/room/join">' + icon('players') + '加入房间</a>'}
      </nav>
    </section>`;
  }
  function restoreRoom() {
    try { room = JSON.parse(localStorage.getItem(key)); } catch { room = null; }
    if (room) {
      publish();
      sync();
    }
  }
  restoreRoom();
  window.addEventListener('storage', event => {
    if (event.key !== key || event.newValue === JSON.stringify(room)) return;
    if (identityPage || !location.hash.startsWith('#/games/')) return location.reload();
    // Keep the current mini-game intact when a different tab changes rooms.
    stopSync();
    restoreRoom();
  });
  window.addEventListener('offline', () => {
    status = '正在重连';
    controller?.abort();
    display();
  });
  window.addEventListener('online', sync);
  return {
    home, panel, identityPanel, updateBar, publish,
    owns(id) { return room?.gameId === id; },
    canStart(code) { return room?.host && !room.mode && room.code === code && !room.gameId; },
    attach(id) {
      room.gameId = id;
      remember(room);
      publish();
    }
  };
}
