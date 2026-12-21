import { candyPiece, candyStamp } from './candy.js?v=1.10.5';
const MODES = {
  skull: { title: '骷髅王', note: '共九轮，选择本局记分方式。' },
  custom: { title: '通用积分', note: '自定计分项，每轮可加分或减分。' }
};

const SYMBOLS = {
  list: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h1m3 0h4m-8 6h1m3 0h4"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  edit: '<path d="m14 5 5 5M4 20l5-1L21 7l-5-5L4 14v6Z"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  bookmark: '<path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z"/>',
  play: '<path fill="currentColor" stroke-linejoin="round" d="m7 4 13 8-13 8Z"/>'
};

function symbol(name, size = 18) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${SYMBOLS[name]}</svg>`;
}

function escape(value) {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function clean(list) {
  return list.map(text => text.trim()).filter(Boolean);
}

function seatNames(slots) {
  const names = slots.map(name => name.trim());
  const used = new Set(names.filter(Boolean));
  let spare = slots.length + 1;
  return names.map((name, index) => {
    if (name) return name;
    let generated = '玩家' + (index + 1);
    while (used.has(generated)) generated = '玩家' + spare++;
    used.add(generated);
    return generated;
  });
}

// Local game and template IDs. LAN HTTP pages may only have getRandomValues.
export function makeId(source = globalThis.crypto) {
  if (typeof source?.randomUUID === 'function') return source.randomUUID();
  if (typeof source?.getRandomValues !== 'function') {
    return `t-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }
  const bytes = source.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-');
}

function errorMessage(view, message, input) {
  const alert = view.querySelector('[data-error]');
  alert.textContent = message;
  alert.hidden = !message;
  if (input) {
    input.setAttribute('aria-invalid', 'true');
    input.focus();
  }
}

function clearMessage(view) {
  view.querySelectorAll('[aria-invalid]').forEach(input => input.removeAttribute('aria-invalid'));
  const element = view.querySelector('[data-error]');
  element.hidden = true;
  element.textContent = '';
}

// Keep the illustration moving continuously while the form is refreshed.
function pageBody(root, mode, title, note) {
  const roster = mode === 'players';
  root.innerHTML = `<div class="ts-scope ${roster ? 'ts-roster' : 'ts-setup'}" data-mode="${mode}">
    <header class="ts-heading">
      <div><h1>${title}</h1><p>${note}</p></div>
      <div class="ts-picture" aria-hidden="true">
        <img src="./art/${roster ? 'hero' : mode}.webp" alt="">
        ${roster ? candyPiece(8) : candyStamp(mode)}
        ${candyPiece(mode === 'skull' ? 3 : 1)}
      </div>
    </header>
    <div class="ts-body"></div></div>`;
  return root.querySelector('.ts-body');
}

function pawns(group) {
  const pawn = (fill, position) => `<g transform="${position}">
    <ellipse cx="0" cy="26" rx="21" ry="5" fill="#593646" opacity=".14"/>
    <path d="M-7-3Q-7 5-17 19Q-22 29 0 29T17 19Q7 5 7-3" fill="${fill}" stroke="#60334b" stroke-width="2.4"/>
    <path d="M-16 20Q0 26 16 20Q19 27 0 27T-16 20" fill="#72345a" opacity=".25"/>
    <circle cy="-13" r="16" fill="${fill}" stroke="#60334b" stroke-width="2.4"/>
    <path d="M-10-19Q-8-23-3-24M-7 8l-4 8" fill="none" stroke="white" opacity=".72" stroke-width="3.5" stroke-linecap="round"/>
    <g fill="#52263d"><circle cx="-6" cy="-12" r="1.8"/><circle cx="6" cy="-12" r="1.8"/></g>
    <path d="M-3-9q3 3.5 6 0" stroke="#52263d" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  </g>`;
  return `<svg class="ts-pawns" viewBox="0 0 120 80" aria-hidden="true" focusable="false">
    ${group ? pawn('#ffb681', 'translate(29 38) rotate(-12) scale(.8)') + pawn('#6cd6c2', 'translate(91 38) rotate(12) scale(.8)') : ''}
    ${pawn(group ? '#f9a6cc' : '#c29afa', group ? 'translate(60 45)' : 'translate(60 40) rotate(-6) scale(1.14)')}
  </svg>`;
}

function rowFields(values, field, label, minimum = 0) {
  return values.map((value, index) => `<div class="ts-entry">
    <label class="ts-field-label" for="ts-${field}-${index}">${label} ${index + 1}</label>
    <input id="ts-${field}-${index}" data-field="${field}" data-index="${index}" value="${escape(value)}" placeholder="${field === 'players' ? '输入姓名' : '输入计分项名称'}" autocomplete="off" enterkeyhint="next">
    <button type="button" class="ts-remove" ${values.length <= minimum ? 'disabled' : ''} aria-label="移除${label} ${index + 1}" data-action="remove-${field}" data-index="${index}">${symbol('close', 17)}</button></div>`).join('');
}

function editableSeats(players, minimum) {
  return players.map((name, index) => {
    const seat = '座位 ' + (index + 1);
    return `<div class="ts-seat-row">
      <button type="button" class="ts-quiet ts-seat" data-action="edit-seat" data-index="${index}">
        ${candyPiece(index)}<span>${escape(name.trim()) || seat}</span>${symbol('edit', 15)}
      </button>
      <input data-field="players" data-index="${index}" value="${escape(name)}" aria-label="${seat}的玩家名称" placeholder="${seat}" autocomplete="off" enterkeyhint="done" hidden>
      <button type="button" class="ts-remove" ${players.length <= minimum ? 'disabled' : ''} aria-label="移除${seat}" data-action="remove-players" data-index="${index}">${symbol('close', 17)}</button>
    </div>`;
  }).join('');
}

export function renderSetup(root, mode, ctx) {
  const config = MODES[mode];
  if (!config) return;
  const { data } = ctx;
  data.setupDrafts ??= {};
  data.favorites ??= [];
  data.templates ??= [];
  const draft = data.setupDrafts[mode] ??= { title: '', players: ['', ''], items: ['得分'], templateId: '' };
  const skull = mode === 'skull';
  const minimum = skull ? 2 : 1;
  if (!Array.isArray(draft.players)) draft.players = ['', ''];
  while (draft.players.length < minimum) draft.players.push('');
  if (!draft.items?.length) draft.items = ['得分'];
  const body = pageBody(root, mode, config.title + '开局', config.note);

  function templatePanel() {
    const options = data.templates.map(t => `<option value="${escape(t.id)}"${t.id === draft.templateId ? ' selected' : ''}>${escape(t.title)}</option>`).join('');
    return `<section class="ts-card">
      <div class="ts-card-title"><h2>${symbol('list', 21)}游戏设置</h2></div>
      ${options ? `<label class="ts-stack">使用模板<select data-field="template"><option value="">自定义游戏</option>${options}</select></label>` : ''}
      <label class="ts-stack">游戏名称<input data-field="title" type="text" placeholder="例如：卡卡颂" autocomplete="off" value="${escape(draft.title)}"></label>
      <div class="ts-subhead">计分项</div>
      <div class="ts-rows">${rowFields(draft.items, 'items', '项目')}</div>
      <div class="ts-tools"><button type="button" class="ts-quiet" data-action="add-items">${symbol('plus')} 添加计分项</button>
      <button type="button" class="ts-quiet" data-action="save-template">${symbol('bookmark')} <span data-template-label></span></button></div>
    </section>`;
  }

  function display(focusField, focusIndex) {
    const solo = skull && draft.skullScoring === 'solo';
    const showPlayers = !skull || draft.skullScoring === 'multi';
    const favoriteList = data.favorites.map((name, index) => `<button type="button" class="ts-chip" data-action="toggle-favorite" data-index="${index}" aria-pressed="false"><span class="ts-chip-icon"></span>${escape(name)}</button>`).join('');
    body.innerHTML = `<form class="ts-form" novalidate>
        ${skull ? `<section class="ts-scoring" aria-label="记分方式">
          <button type="button" data-action="choose-scoring" data-scoring="solo" aria-pressed="${solo}">${pawns(false)}单人记分${symbol('check')}</button>
          <button type="button" data-action="choose-scoring" data-scoring="multi" aria-pressed="${showPlayers}">${pawns(true)}多人记分${symbol('check')}</button>
        </section>` : ''}
        ${mode === 'custom' ? templatePanel() : ''}
        ${showPlayers ? `<section class="ts-card"><div class="ts-card-title"><h2>${symbol('people', 21)}参与玩家</h2><span class="ts-count" data-count></span></div>
          ${favoriteList ? `<div class="ts-subhead ts-first">从常用玩家中选择</div><div class="ts-chips">${favoriteList}</div>` : ''}
          <div class="ts-rows">${skull ? editableSeats(draft.players, minimum) : rowFields(draft.players, 'players', '座位', minimum)}</div>
          <div class="ts-tools"><button type="button" class="ts-quiet" data-action="add-players">${symbol('plus')} 添加玩家</button></div>
        </section>` : ''}
        <div class="ts-error" role="alert" data-error hidden></div>
        ${solo || showPlayers ? `<div class="ts-start">
          <p>${solo ? '每次加减 10 或 20 分，零分可直接保存。' : skull ? '点击座位即可编辑玩家名称。' : '姓名可留空。开局后，点玩家名字即可修改。'}</p>
          <button type="submit" class="ts-primary">${symbol('play', 15)} ${solo ? '开始记分' : '开始对局'}</button></div>` : ''}
      </form>`;
    const view = body.firstElementChild;
    updateFeedback(view);
    view.addEventListener('input', onInput);
    if (skull) view.addEventListener('focusout', event => {
      const input = event.target;
      if (!input.matches('.ts-seat-row input')) return;
      input.hidden = true;
      input.previousElementSibling.hidden = false;
    });
    view.addEventListener('change', event => {
      if (event.target.dataset.field !== 'template') return;
      const template = data.templates.find(t => t.id === event.target.value);
      Object.assign(draft, { title: template?.title ?? '', items: template ? [...template.items] : ['得分'], templateId: template?.id ?? '' });
      ctx.persist();
      display();
    });
    view.addEventListener('keydown', event => {
      const { field, index } = event.target.dataset;
      if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229 || !['players', 'items', 'title'].includes(field)) return;
      event.preventDefault();
      if (skull && field === 'players') {
        const button = event.target.previousElementSibling;
        event.target.blur();
        button.focus();
        return;
      }
      if (field === 'title') return view.querySelector('[data-field="items"]').focus();
      const nextIndex = Number(index) + 1;
      if (field === 'players' && nextIndex === draft.players.length) {
        return view.querySelector('.ts-start button').focus();
      }
      if (field === 'items' && !draft.items[Number(index)].trim()) return;
      if (nextIndex === draft[field].length) {
        draft[field].push('');
        ctx.persist();
        display(field, nextIndex);
      } else view.querySelector(`[data-field="${field}"][data-index="${nextIndex}"]`).focus();
    });
    view.addEventListener('click', onClick);
    view.addEventListener('submit', event => {
      event.preventDefault();
      if (!solo && !showPlayers) return;
      if (mode === 'custom' && !validTemplate(view)) return;
      const players = solo ? ['我'] : seatNames(draft.players);
      const duplicate = duplicateInput(view, 'players');
      if (duplicate) {
        if (skull) editSeat(duplicate);
        return errorMessage(view, '本局有重名玩家。请用不同的称呼区分两人。', duplicate);
      }
      if (!solo) {
        for (const name of clean(draft.players)) if (!data.favorites.includes(name)) data.favorites.push(name);
      }
      delete data.setupDrafts[mode];
      ctx.persist();
      ctx.startGame({ mode, title: mode === 'custom' ? draft.title.trim() : config.title, players, items: mode === 'custom' ? clean(draft.items) : [], skullScoring: draft.skullScoring });
    });
    if (focusField) {
      const input = view.querySelector(`[data-field="${focusField}"][data-index="${focusIndex}"]`);
      input?.focus();
      input?.closest('.ts-entry')?.classList.add('ts-appear');
    }
  }

  function editSeat(input) {
    const button = input.previousElementSibling;
    input.hidden = false;
    if (document.activeElement !== input) {
      input.focus();
      input.select();
    }
    button.hidden = true;
  }

  function updateFeedback(view) {
    const selected = new Set(clean(draft.players));
    const count = view.querySelector('[data-count]');
    if (count) count.textContent = draft.players.length + ' 人';
    const names = skull ? draft.players : seatNames(draft.players);
    view.querySelectorAll('input[data-field="players"]').forEach((input, index) => {
      if (skull) {
        const button = input.previousElementSibling;
        const seat = '座位 ' + (index + 1);
        button.querySelector('span').textContent = names[index].trim() || seat;
        button.setAttribute('aria-label', '编辑' + seat + '的玩家名称' + (names[index].trim() ? '，' + names[index].trim() : ''));
      } else input.placeholder = names[index];
    });
    view.querySelectorAll('[data-action="toggle-favorite"]').forEach(chip => {
      const pressed = selected.has(data.favorites[Number(chip.dataset.index)]);
      chip.setAttribute('aria-pressed', String(pressed));
      chip.querySelector('.ts-chip-icon').innerHTML = symbol(pressed ? 'check' : 'plus', 14);
    });
    const label = view.querySelector('[data-template-label]');
    if (label) label.textContent = data.templates.some(t => t.title === draft.title.trim()) ? '更新同名模板' : '存为模板';
  }

  function duplicateInput(view, field) {
    const seen = new Set();
    return [...view.querySelectorAll(`input[data-field="${field}"]`)].find(input => {
      const value = input.value.trim();
      if (!value) return false;
      if (seen.has(value)) return true;
      seen.add(value);
      return false;
    });
  }

  function validTemplate(view) {
    if (!draft.title.trim()) {
      errorMessage(view, '请填写游戏名称。', view.querySelector('[data-field="title"]'));
      return false;
    }
    if (!clean(draft.items).length) {
      errorMessage(view, '请填写至少一个计分项。', view.querySelector('[data-field="items"]'));
      return false;
    }
    const duplicate = duplicateInput(view, 'items');
    if (duplicate) {
      errorMessage(view, '计分项名称重复，请为各项使用不同名称。', duplicate);
      return false;
    }
    return true;
  }

  function onInput(event) {
    const { field, index } = event.target.dataset;
    if (field === 'title') draft.title = event.target.value;
    else if (field === 'items' || field === 'players') draft[field][Number(index)] = event.target.value;
    else return;
    const view = event.currentTarget;
    clearMessage(view);
    updateFeedback(view);
    ctx.persist();
  }

  function onClick(event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const view = event.currentTarget;
    const { action } = button.dataset;
    const index = Number(button.dataset.index);
    if (action === 'choose-scoring') {
      const scoring = button.dataset.scoring;
      if (scoring === draft.skullScoring) return;
      draft.skullScoring = scoring;
      ctx.persist();
      display();
      const choice = body.querySelector(`[data-scoring="${scoring}"]`);
      choice.focus({ preventScroll: true });
      choice.classList.add('ts-picked');
      body.querySelector('.ts-card, .ts-start').classList.add('ts-appear');
      return;
    }
    if (action === 'edit-seat') {
      editSeat(button.nextElementSibling);
      return;
    }
    if (action === 'save-template') {
      if (!validTemplate(view)) return;
      const title = draft.title.trim();
      const items = clean(draft.items);
      const existing = data.templates.find(t => t.title === title);
      if (existing) existing.items = items;
      else data.templates.push({ id: makeId(), title, items });
      draft.templateId = existing?.id ?? data.templates.at(-1).id;
      ctx.persist();
      display();
      ctx.notify(existing ? '模板已更新' : '模板已保存');
      return;
    }
    if (action === 'toggle-favorite') {
      const name = data.favorites[index];
      if (clean(draft.players).includes(name)) draft.players = draft.players.map(p => p.trim() === name ? '' : p);
      else {
        const empty = draft.players.findIndex(p => !p.trim());
        if (empty >= 0) draft.players[empty] = name;
        else draft.players.push(name);
      }
      ctx.persist();
      display();
      const chip = body.querySelector(`[data-action="toggle-favorite"][data-index="${index}"]`);
      chip.focus({ preventScroll: true });
      chip.classList.add('ts-picked');
      return;
    }
    const [operation, field] = action.split('-');
    if (!['players', 'items'].includes(field)) return;
    if (operation === 'add') {
      draft[field].push('');
      ctx.persist();
      if (field === 'players') {
        display();
        body.querySelector(`[data-field="players"][data-index="${draft.players.length - 1}"]`).parentElement.classList.add('ts-appear');
        root.querySelector('[data-action="add-players"]').focus({ preventScroll: true });
      } else display(field, draft[field].length - 1);
    } else if (operation === 'remove') {
      if (field === 'players' && draft.players.length <= minimum) return;
      draft[field].splice(index, 1);
      if (!draft[field].length) draft[field].push('');
      ctx.persist();
      if (field === 'players') {
        display();
        root.querySelector('[data-action="add-players"]').focus({ preventScroll: true });
      } else display(field, Math.min(index, draft[field].length - 1));
    }
  }

  display();
}

export function renderPlayers(root, ctx) {
  const { data } = ctx;
  data.favorites ??= [];
  const body = pageBody(root, 'players', '常用玩家', '保存常用姓名，开局时直接点选。');
  let removed;
  function display(added) {
    const rows = data.favorites.map((name, index) => `<li${index === added ? ' class="ts-appear"' : ''}><span class="ts-avatar ts-avatar-${index % 4}" aria-hidden="true">${escape(Array.from(name)[0] ?? '')}${candyPiece(index)}</span><span class="ts-name">${escape(name)}</span><button type="button" data-action="remove" data-index="${index}" aria-label="将${escape(name)}移出常用玩家" class="ts-quiet">移除</button></li>`).join('');
    body.innerHTML = `<section class="ts-card"><div class="ts-card-title"><h2>${symbol('people', 21)}玩家名单</h2><span class="ts-count">${data.favorites.length} 人</span></div>
        <form class="ts-new-player"><label for="ts-add-player">玩家姓名</label><div><input id="ts-add-player" type="text" placeholder="输入玩家姓名" autocomplete="off" enterkeyhint="done"><button class="ts-primary" type="submit">${symbol('plus')} 添加</button></div></form>
        <p class="ts-error" data-error role="alert" hidden></p>
        ${removed ? `<div class="ts-undo" role="status"><span>已移除「${escape(removed.name)}」</span><button type="button" class="ts-quiet" data-action="undo">撤销</button></div>` : ''}
        ${rows ? `<ul class="ts-roster-list">${rows}</ul>` : `<div class="ts-empty">${pawns(true)}<p>还没有常用玩家</p><small>可以在这里添加，或在开局时输入姓名。</small></div>`}
      </section>`;
    const view = body.firstElementChild;
    const input = view.querySelector('input');
    input.addEventListener('input', () => clearMessage(view));
    view.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      const name = input.value.trim();
      if (!name) return errorMessage(view, '请先输入玩家姓名。', input);
      if (data.favorites.includes(name)) return errorMessage(view, '这位玩家已经在名单中。', input);
      data.favorites.push(name);
      removed = undefined;
      ctx.persist();
      display(data.favorites.length - 1);
      root.querySelector('input').focus();
      ctx.notify('已添加常用玩家');
    });
    view.addEventListener('click', event => {
      const button = event.target.closest('button[data-action]');
      if (!button) return;
      const { action } = button.dataset;
      let restored;
      if (action === 'remove') {
        const index = Number(button.dataset.index);
        removed = { index, name: data.favorites.splice(index, 1)[0] };
      } else if (action === 'undo' && removed) {
        restored = removed.index;
        data.favorites.splice(removed.index, 0, removed.name);
        removed = undefined;
      } else return;
      ctx.persist();
      display(restored);
    });
  }
  display();
}
