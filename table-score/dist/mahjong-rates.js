import { tileHand } from './mahjong-tiles.js?v=1.10.5';

// Guangdong chicken-hand scoring (鸡平胡), using the three-fan cap variant.
// The guide is separate from the scorebook. m 万, p 筒, s 条, z 东南西北中发白.
const patterns = [
  ['基础', '鸡胡', 0, '凑够四组牌和一对将，没其他番也能胡。', ['234m', '777p', '345s', '789s', '22p']],
  ['基础', '平胡', 1, '除了将牌，其余四组全是顺子。', ['123m', '456p', '234s', '789m', '55p']],
  ['基础', '碰碰胡', 2, '四副刻子或杠，加一对将牌。', ['222s', '555m', '777p', '999s', '44m']],
  ['基础', '混一色', 2, '用一种花色的数牌，搭配风牌或箭牌。', ['123s', '456s', '888s', '999s', '55z']],
  ['花色', '清一色', 4, '整手只用万、筒、条中的一种，不含字牌。', ['123m', '345m', '666m', '789m', '22m']],
  ['花色', '混碰', 4, '混一色加碰碰胡，数牌只有一种花色，还带字牌。', ['222m', '444m', '888m', '333z', '66z']],
  ['花色', '清碰', 5, '清一色加碰碰胡，四组刻子或杠和将牌都同花色。', ['111p', '333p', '666p', '999p', '55p']],
  ['特殊', '混幺九', 5, '只用一、九和字牌，凑出四副刻子或杠和一对将。', ['111m', '999p', '111s', '444z', '55z']],
  ['字牌', '小三元', 5, '中、发、白中两种成刻或杠，另一种作将。', ['234m', '678s', '555z', '666z', '77z']],
  ['字牌', '小四喜', 5, '东、南、西、北中三种成刻或杠，另一种作将。', ['111z', '222z', '333z', '678m', '44z']],
  ['字牌', '字一色', 6, '整手只用风牌和箭牌，凑成四副刻子或杠和一对将。', ['111z', '333z', '555z', '666z', '22z']],
  ['特殊', '清幺九', 6, '刻子、杠和将牌全部由数牌中的一和九组成。', ['111m', '999m', '111s', '999p', '11p']],
  ['字牌', '大三元', 6, '中、发、白各有一副刻子或杠。', ['555z', '666z', '777z', '456p', '22s']],
  ['字牌', '大四喜', 6, '东、南、西、北各有一副刻子或杠。', ['111z', '222z', '333z', '444z', '88p']],
  ['特殊', '九莲宝灯', 6, '门清同花色，手持 1112345678999，再来同花色任意一张。', ['111m', '2345678m', '999m', '5m']],
  ['特殊', '十三幺', 6, '万、筒、条各有一和九，七种字牌齐全，其中一种成对。', ['19m', '19p', '19s', '1234567z', '5z']]
].map(([group, name, fan, description, tiles]) => ({group, name, fan, rate: 2 ** fan, description, tiles}));

const key = 'tongzhuo.mahjong.jipinghu.rates.v1';
const groups = ['全部', '基础', '花色', '字牌', '特殊'];
const defaults = Object.fromEntries(patterns.map(p => [p.name, p.rate]));

function readRates() {
  const rates = {...defaults};
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    for (const {name} of patterns) {
      if (Number.isFinite(saved?.[name]) && saved[name] > 0) rates[name] = saved[name];
    }
  } catch { /* The guide is still usable without local storage. */ }
  return rates;
}

const emblem = `<svg class="mj-rate-emblem" viewBox="0 0 58 54" aria-hidden="true">
  <g transform="rotate(-16 18 29)">
    <rect x="5" y="11" width="27" height="37" rx="5" fill="#56ae90" stroke="#1a735d" stroke-width="1.5"/>
    <rect x="5" y="8" width="27" height="35" rx="5" fill="#fff9db" stroke="#1a735d" stroke-width="1.5"/>
    <g stroke="#298768" stroke-width="3.2" fill="none"><circle cx="15" cy="18" r="4"/><circle cx="15" cy="32" r="4"/></g>
  </g>
  <g transform="rotate(10 34 28)">
    <rect x="20" y="10" width="29" height="39" rx="6" fill="#77d1a5" stroke="#17644f" stroke-width="1.6"/>
    <rect x="20" y="6" width="29" height="38" rx="6" fill="#fffef4" stroke="#17644f" stroke-width="1.6"/>
    <path d="M26 18h17v12H26zM34.5 12v25" stroke="#cc3e60" fill="none" stroke-width="3.3" stroke-linejoin="round" stroke-linecap="round"/>
  </g>
  <path class="mj-rate-spark" fill="#ffba3c" stroke="#fff7d7" d="M51 0q1 7 7 8-6 1-7 8-1-7-7-8 6-1 7-8Z"/>
</svg>`;

export function showMahjongRates() {
  if (document.querySelector('#mahjong-rates[open]')) return;
  const dialog = document.createElement('dialog');
  dialog.id = 'mahjong-rates';
  dialog.setAttribute('aria-labelledby', 'mj-rate-title');
  let rates = readRates();
  let filter = '全部';
  let lastScroll = 0;
  dialog.innerHTML = `
    <header>
      ${emblem}
      <h2 id="mj-rate-title">和牌倍率</h2>
      <button type="button" class="mj-rate-edit">改倍率</button>
      <button type="button" class="mj-rate-close" aria-label="关闭倍率表" autofocus>
        <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
      </button>
    </header>
    <details class="mj-rate-rules">
      <summary><span>广东麻将 · 鸡平胡</span><b>加番规则</b></summary>
      <div>
        <p>默认每加 1 番，倍率翻一倍。基础牌型最高 3 番（8 倍），4 至 6 番的牌型单独算，不再加番。</p>
        <p>自摸加 1 番。门风、圈风凑成刻子各加 1 番。中、发、白每有一副刻子也加 1 番。</p>
        <p>例如，碰碰胡是 2 番，自摸再加 1 番。底分为 2 时，每家付 2 × 8 = 16 分。</p>
        <p>杠上开花、抢杠胡、海底捞月和一炮三响至少按 8 倍算。天和、地和、人和按 64 倍算。</p>
      </div>
    </details>
    <div class="mj-rate-groups" role="group" aria-label="筛选牌型">
      ${groups.map(group => `<button type="button" data-group="${group}">${group}</button>`).join('')}
    </div>
    <div class="mj-rate-list" tabindex="0" role="region" aria-label="和牌牌型及示例"></div>
    <form hidden>
      <p class="mj-rate-note">仅保存在本机，不会变更对局得分。</p>
      <div class="mj-rate-fields"></div>
      <p class="mj-rate-error" role="alert" hidden></p>
      <footer>
        <button type="button" class="mj-rate-reset">恢复默认</button>
        <button type="button" class="mj-rate-cancel">取消</button>
        <button type="submit">保存倍率</button>
      </footer>
    </form>`;

  const rules = dialog.querySelector('.mj-rate-rules');
  const title = dialog.querySelector('h2');
  const edit = dialog.querySelector('.mj-rate-edit');
  const tabs = dialog.querySelector('.mj-rate-groups');
  const list = dialog.querySelector('.mj-rate-list');
  const form = dialog.querySelector('form');
  const fields = form.querySelector('.mj-rate-fields');
  const error = form.querySelector('[role="alert"]');

  function renderList() {
    const custom = patterns.some(p => rates[p.name] !== p.rate);
    rules.querySelector('span').textContent = custom ? '广东麻将 · 自定倍率' : '广东麻将 · 鸡平胡';
    rules.querySelector('b').textContent = custom ? '默认规则' : '加番规则';
    for (const button of tabs.children) button.setAttribute('aria-pressed', String(button.dataset.group === filter));
    list.innerHTML = patterns.filter(p => filter === '全部' || p.group === filter).map((p, i) => `
      <article style="--slot:${Math.min(i, 4)}">
        <h3>${p.name}<small>${rates[p.name] === p.rate ? p.fan + ' 番' : '自定'}</small></h3>
        <strong data-tier="${rates[p.name] < 4 ? 1 : rates[p.name] < 16 ? 2 : rates[p.name] < 64 ? 3 : 4}">${rates[p.name]} 倍</strong>
        <p>${p.description}</p>
        ${tileHand(p.tiles)}
      </article>`).join('');
    list.scrollTop = lastScroll;
  }

  function changeMode(editing) {
    title.textContent = editing ? '修改倍率' : '和牌倍率';
    edit.hidden = rules.hidden = tabs.hidden = list.hidden = editing;
    form.hidden = !editing;
    error.hidden = true;
    if (editing) {
      fields.innerHTML = patterns.map(({name}) => `
        <label>${name}<input name="${name}" type="number" required inputmode="decimal" step="any" min="0" value="${rates[name]}">倍</label>`).join('');
      fields.scrollTop = 0;
      form.querySelector('.mj-rate-cancel').focus({preventScroll:true});
    } else {
      renderList();
      edit.focus({preventScroll:true});
    }
  }

  tabs.onclick = event => {
    const button = event.target.closest('button');
    if (!button || filter === button.dataset.group) return;
    filter = button.dataset.group;
    lastScroll = 0;
    renderList();
  };
  edit.onclick = () => {
    lastScroll = list.scrollTop;
    changeMode(true);
  };
  form.querySelector('.mj-rate-reset').onclick = () => {
    for (const {name, rate} of patterns) form.elements.namedItem(name).value = rate;
    error.hidden = true;
  };
  form.querySelector('.mj-rate-cancel').onclick = () => changeMode(false);
  form.oninput = () => { error.hidden = true; };
  form.onsubmit = event => {
    event.preventDefault();
    const next = {};
    for (const {name} of patterns) {
      const input = form.elements.namedItem(name);
      if (!Number.isFinite(input.valueAsNumber) || input.valueAsNumber <= 0) {
        error.textContent = name + '的倍率需要大于 0。';
        error.hidden = false;
        input.focus();
        return;
      }
      next[name] = input.valueAsNumber;
    }
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      error.textContent = '本机暂时无法保存，请检查浏览器的存储设置。';
      error.hidden = false;
      return;
    }
    rates = next;
    changeMode(false);
  };
  dialog.querySelector('.mj-rate-close').onclick = () => dialog.close();
  dialog.onclick = event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  };
  dialog.onclose = () => dialog.remove();
  renderList();
  document.body.append(dialog);
  dialog.showModal();
}
