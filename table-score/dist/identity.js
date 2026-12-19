import {candyPiece, tableArt} from './candy.js?v=1.10.5';
import {qrSvg} from './qr.js?v=1.11.0';

import {identityModes, roleCounts} from './identity-rules.js?v=1.12.0';

const sweets = {老板:3, 杀手:2, 好人:1};
const suits = {主公:'lord', 忠臣:'loyal', 反贼:'rebel', 内奸:'spy'};

function rosterPreview(mode, capacity) {
  const counts = roleCounts(mode, capacity || 8);
  return Object.entries(counts).map(([role, n]) => {
    const mark = mode === 'sgs' ? '<i aria-hidden="true"></i>' : candyPiece(sweets[role]);
    return `<div data-suit="${suits[role] || ''}">${mark}<b>${role}</b><span>${capacity ? n + ' 人' : ''}</span></div>`;
  }).join('');
}

function entry(panel, {connect, room, mode, code, icon, esc}) {
  if (room) {
    panel.innerHTML = `<h2>已在房间 ${esc(room.code)}</h2>
      <p>请先回到当前房间，退出或关闭后再加入新房间。</p>
      <a class="k-primary" href="${room.mode ? '#' + identityModes[room.mode].path : '#/room'}">返回当前房间</a>`;
    return;
  }
  panel.innerHTML = `<form>
    <div class="k-tabs"><button type="button">${icon('dice')}创建房间</button><button type="button">${icon('players')}加入房间</button></div>
    <label>你的昵称<input name="nickname" required maxlength="12" autocomplete="nickname" placeholder="让同桌认出你"></label>
    <fieldset class="k-capacity">
      <legend>游玩人数 <small>含房主</small></legend>
      <div>${[5,6,7,8,9,10].map(n => `<label><input type="radio" name="capacity" value="${n}" ${n === 8 ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
    </fieldset>
    <label>房间号<input name="code" required maxlength="6" pattern="[1-9][0-9]{5}" inputmode="numeric" placeholder="输入 6 位房间号" value="${code}"></label>
    <p role="alert"></p>
    <button class="k-primary"></button>
  </form>`;
  const form = panel.querySelector('form');
  const tabs = form.querySelectorAll('[type=button]');
  const button = form.querySelector('.k-primary');
  const error = form.querySelector('[role=alert]');
  const picker = form.querySelector('fieldset');
  const counts = panel.parentElement.querySelector('.k-distribution');
  let host;
  function updateCount() {
    counts.innerHTML = rosterPreview(mode, host ? Number(form.elements.capacity.value) : null);
  }
  picker.onchange = updateCount;
  function switchMode(create) {
    host = create;
    tabs[0].setAttribute('aria-pressed', host);
    tabs[1].setAttribute('aria-pressed', !host);
    form.elements.code.disabled = form.elements.code.parentNode.hidden = host;
    picker.disabled = picker.hidden = !host;
    updateCount();
    error.textContent = '';
    button.innerHTML = (host ? '创建房间' : '加入房间') + icon('arrow');
  }
  switchMode(!code);
  tabs[0].onclick = () => switchMode(true);
  tabs[1].onclick = () => switchMode(false);
  form.onsubmit = async event => {
    event.preventDefault();
    error.textContent = '';
    for (const item of [button, ...tabs]) item.disabled = true;
    try {
      await connect(form, host);
    } catch (e) {
      error.textContent = e.status ? e.message : '连接失败，请检查网络、房间服务和浏览器存储。';
    } finally {
      for (const item of [button, ...tabs]) item.disabled = false;
    }
  };
}

function invite(code, url) {
  const local = ['127.0.0.1', 'localhost', '[::1]', '0.0.0.0'].includes(location.hostname);
  const qr = local ? '' : qrSvg(url);
  return `<div class="k-invite"><h2>房间号</h2><strong>${code}</strong>${qr}
    <p>${local ? '本机预览地址仅限这台电脑。用同桌也能访问的网址打开游戏，即可扫码加入。'
      : qr ? '扫码或输入房间号加入' : '请让同桌输入房间号加入'}</p>
    ${local ? '' : '<button data-act="copy">复制邀请链接</button>'}
  </div>`;
}

export function renderIdentity(root, options) {
  const {room, mode, esc, icon, notify, send, exitRoom} = options;
  const {title, path, image} = identityModes[mode];
  const code = /^[1-9]\d{5}$/.test(options.code) ? options.code : '';
  const joined = room?.mode === mode && (!code || room.code === code);
  root.innerHTML = `<section class="identity ${mode}${joined ? ' k-joined' : ''}">
    <header class="k-banner">
      <img src="./art/${image}" alt="">
      <div><h1>${title}</h1><p>${joined ? '房间 ' + esc(room.code) : mode === 'sgs' ? '5–10 人 · 标准身份局' : '5–10 人 · 面对面推理'}</p></div>
      ${joined ? '' : '<span>随机发牌，私密查看</span>'}
    </header>
    ${joined ? `<div class="room-meta"><b>${room.host ? '房主' : '玩家'} · ${esc(room.name)}</b><span role="status"></span></div>
      <div class="k-body"><p>正在同步房间…</p></div>`
      : `<div class="k-body"><div class="k-entry"></div><div class="k-roles">
        <h2>${tableArt('cards')}身份一览</h2>
        <section class="k-distribution" aria-live="polite">${rosterPreview(mode)}</section>
        <p>全员准备后，房主开始游戏。每个人只能看自己的身份。</p>
      </div></div>`}
    ${joined ? `<footer><span>房间闲置 24 小时后自动关闭</span>
      <button data-act="exit">${room.host ? '关闭房间' : '退出房间'}</button></footer>
      <dialog aria-label="我的身份卡"></dialog>` : ''}
  </section>`;
  const page = root.querySelector('.identity');
  if (!joined) {
    entry(page.querySelector('.k-entry'), {...options, code});
    return {update() {}, close() {}};
  }

  const body = page.querySelector('.k-body');
  const inviteUrl = new URL('./#' + path + '/' + room.code, location.href).href;
  const status = page.querySelector('[role=status]');
  const card = page.querySelector('dialog');
  let game, names, revision, busy = false;
  const action = (id, text, disabled = false) =>
    `<button class="k-primary" data-act="${id}" ${disabled ? 'disabled' : ''}>${text}</button>`;

  function lobby() {
    const missing = game.capacity - names.length;
    const waiting = names.length - game.ready.length;
    const ready = game.ready.includes(room.name);
    const seats = names.map((name, i) => {
      const done = game.ready.includes(name);
      return `<li class="${done ? 'k-ready' : ''}">${candyPiece(i)}<b>${esc(name)}${i && name === room.name ? '（我）' : ''}</b>
        <small>${!i ? '房主' : done ? '已准备' : '未准备'}</small>
        ${room.host && i ? `<button data-act="remove" data-index="${i}" aria-label="移除${esc(name)}">×</button>` : ''}
      </li>`;
    }).join('');
    const start = missing ? '还差 ' + missing + ' 人入座' : waiting ? '等待 ' + waiting + ' 人准备' : '开始游戏';
    return `<div><h2>${icon('players',22)}已入座 ${names.length} / ${game.capacity}</h2>
      <ul class="k-seats">${seats}</ul>
      ${room.host ? action('start', start, missing || waiting)
        : action('ready', ready ? '取消准备' : '准备') + (ready ? '<p>已准备，等待房主开始游戏。</p>' : '')}
      </div>` + invite(esc(room.code), inviteUrl);
  }
  function dealt() {
    return `<div class="k-dealt"><h2>${tableArt('cards')}第 ${game.round} 局 · 身份已分配</h2>
      <p>请遮挡屏幕，查看后记得收起身份。</p>
      ${action('card', icon('search') + '查看我的身份')}
      ${room.host ? '<button data-act="reset">返回大厅再来一局</button>' : ''}
    </div>`;
  }
  function update(next, people, connection, version) {
    status.textContent = connection;
    status.classList.toggle('connected', connection === '已连接');
    if (!next || revision === version) return;
    if (game?.phase !== next.phase || game?.round !== next.round) {
      card.close();
      window.scrollTo(0, 0);
    }
    game = next;
    names = people;
    revision = version;
    body.innerHTML = game.phase === 'lobby' ? lobby() : dealt();
  }
  function showCard() {
    const face = mode === 'sgs'
      ? `<div class="sgs-card" data-suit="${suits[game.role]}"><h2>${esc(game.role)}</h2></div>`
      : `<h2>${candyPiece(sweets[game.role])}${esc(game.role)}</h2>`;
    card.innerHTML = `<p>你的身份是</p>${face}${action('hide','收起身份')}`;
    card.showModal();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      notify('邀请链接已复制');
    } catch {
      prompt('请复制邀请链接', inviteUrl);
    }
  }
  page.onclick = async event => {
    const button = event.target.closest('[data-act]');
    if (!button) return;
    const act = button.dataset.act;
    if (act === 'hide') return card.close();
    if (act === 'card') return showCard();
    if (act === 'copy') return copy();
    if (busy) return;
    if (act === 'exit') {
      const message = room.host ? '关闭房间后所有人都会退出，无法恢复本局。确定关闭？'
        : game?.phase === 'dealt' ? '退出会清除本局身份，所有人将返回大厅。确定退出？' : '';
      if (!message || confirm(message)) exitRoom();
      return;
    }
    const target = names[button.dataset.index];
    const questions = {
      remove:'将「' + target + '」移出房间？',
      reset:'清除本局身份，返回大厅重新准备？'
    };
    if (questions[act] && !confirm(questions[act])) return;
    const ready = act === 'ready' ? !game.ready.includes(room.name) : undefined;
    busy = true;
    try {
      await send({action:act, round:game.round, version:revision, target, ready});
      card.close();
    } catch (error) {
      card.close();
      notify(error.status ? error.message : '连接异常，请核对进度后再试。');
    } finally {
      busy = false;
    }
  };
  card.onclose = () => card.replaceChildren();
  function hide() { card.close(); }
  document.addEventListener('visibilitychange', hide);
  window.addEventListener('pagehide', hide);
  return {update, close() {
    hide();
    document.removeEventListener('visibilitychange', hide);
    window.removeEventListener('pagehide', hide);
  }};
}
