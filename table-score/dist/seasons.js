import { crystalColors, crystalHundreds, crystalSteps, crystalTrack, maxCrystals, createPool, stealInfo, updatePool } from './seasons-rules.js?v=1.19.0';

const storageKey = 'tongzhuo.seasons.pool.v1';

function icon(path) {
  return `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor"
    stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
}

function crystal() {
  return `<svg class="pool-gem" viewBox="0 0 56 66" aria-hidden="true" stroke-linejoin="round">
    <path d="M28 3 46 21 42 50 28 61 11 50 9 21Z" fill="var(--gem)" stroke="var(--shade)" stroke-width="2"/>
    <path d="M28 3 21 24 9 21Z M21 24 23 47 36 24Z" fill="#fff" opacity=".64"/>
    <path d="M9 21 21 24 23 47 11 50Z M21 24 28 3 36 24Z" fill="#fff" opacity=".3"/>
    <path d="M28 3 36 24 46 21Z M36 24 46 21 42 50 34 47Z M11 50 23 47 34 47 42 50 28 61Z" fill="var(--shade)" opacity=".5"/>
    <path d="M10 21 21 24H36L46 21 M21 24 28 4 M23 47 28 60" stroke="#fff" stroke-opacity=".7" stroke-width="1.3" fill="none"/>
    <path d="M16 29 17 38 M16 18 23 11" stroke="#fff" stroke-linecap="round" stroke-width="3"/>
    <path d="M44 3Q45 10 51 11Q45 12 44 19Q43 12 37 11Q43 10 44 3Z M7 40Q8 45 12 46Q8 47 7 52Q6 47 2 46Q6 45 7 40Z" fill="white"/>
  </svg>`;
}

function spot(action, value) {
  return `<button type="button" class="pool-${action}" data-action="${action}" data-value="${value}"
    aria-pressed="false" ${action === 'cell' ? 'tabindex="-1"' : ''}>
    <span>${value}</span></button>`;
}

function renderBoard() {
  return `<section class="pool-board" aria-labelledby="pool-title">
    <div class="pool-hundreds" role="group" aria-label="百位">
      <span>百位</span>${crystalHundreds.map(n => spot('hundred', n)).join('')}
    </div>
    <div class="pool-grid" role="group" aria-label="数字格，方向键移动，回车选定">
      <h2 id="pool-title">水晶池</h2>
      ${crystalTrack.map(n => n === null ? '<i aria-hidden="true"></i>' : spot('cell', n)).join('')}
      <button type="button" class="pool-steal" data-action="steal"></button>
    </div>
  </section>`;
}

export function renderSeasons(root, ctx) {
  let pool;
  let canSave = true;
  try { pool = createPool(JSON.parse(localStorage.getItem(storageKey))); }
  catch {
    pool = createPool();
    canSave = false;
    ctx.notify('读取失败，本次水晶数仅在当前页面保留。');
  }
  root.innerHTML = `<section class="seasons" aria-labelledby="seasons-title">
    <header class="pool-heading">
      <img src="./art/catalog-seasons.svg" alt="" draggable="false">
      <div><h1 id="seasons-title">四季物语</h1>
      <p>先选颜色，再点数字格设置后两位</p></div>
    </header>
    <div class="pool-players" role="group" aria-label="选择玩家颜色">
      ${crystalColors.map(({id,name}, i) => `
        <button type="button" data-action="select" data-value="${i}" class="pool-player pool-${id}">
          ${crystal()}<span>${name}色</span><strong></strong>${icon('m5 12 4 4L19 6')}
        </button>`).join('')}
    </div>
    ${renderBoard()}
    <div class="pool-steps" role="group" aria-label="调整水晶数">
      ${crystalSteps.map(n => `<button type="button" data-action="step" data-value="${n}"
        class="${n > 0 ? 'gain' : 'spend'}">${n > 0 ? '+' : '−'}${Math.abs(n)}</button>`).join('')}
    </div>
    <div class="pool-tools">
      <button type="button" data-action="undo">${icon('M9 4 3 10l6 6 M4 10h10a7 7 0 0 1 7 7v2')}撤销</button>
      <button type="button" data-action="clear">${icon('M4 4v5h5 M4 9a8.5 8.5 0 1 1 .3 7')}清空</button>
    </div>
    <span class="pool-status" role="status"></span>
    <dialog class="pool-confirm" aria-labelledby="pool-question">
      <form method="dialog">
        <h2 id="pool-question">清空水晶池？</h2><p>四色水晶数都会归零，清空后无法撤销。</p>
        <div><button value="cancel" autofocus>取消</button><button value="reset">确认清空</button></div>
      </form>
    </dialog>
  </section>`;

  const panel = root.querySelector('.seasons');
  const players = [...panel.querySelectorAll('.pool-player')];
  const steps = panel.querySelectorAll('[data-action="step"]');
  const cells = [];
  for (const cell of panel.querySelectorAll('.pool-cell')) cells[Number(cell.dataset.value)] = cell;
  const hundreds = panel.querySelectorAll('.pool-hundred');
  const steal = panel.querySelector('.pool-steal');
  const undo = panel.querySelector('[data-action="undo"]');
  const clear = panel.querySelector('[data-action="clear"]');
  const dialog = panel.querySelector('dialog');
  const status = panel.querySelector('.pool-status');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // 每色各有两枚标记，移动原有节点，让重叠的颜色和格子数字同时可见。
  function pins() {
    return crystalColors.map(({id}) => {
      const pin = document.createElement('i');
      pin.className = 'pool-pin pool-' + id;
      pin.setAttribute('aria-hidden', 'true');
      return pin;
    });
  }
  const lowPins = pins(), highPins = pins();

  function paint(previous) {
    const {scores, selected} = pool;
    const score = scores[selected];
    const color = crystalColors[selected];
    const base = score - score % 100;
    const {amount, canSteal, label} = stealInfo(pool);
    steal.disabled = !canSteal;
    steal.textContent = label;
    steal.title = canSteal ? `${color.name}色从其他有水晶的玩家各偷取 1 颗，共 ${amount} 颗`
      : amount ? `偷取后将超过 ${maxCrystals} 颗，无法偷取` : '其他玩家都没有水晶';
    steal.setAttribute('aria-label', label + '，' + steal.title);
    panel.dataset.color = color.id;
    players.forEach((button, i) => {
      button.setAttribute('aria-pressed', i === selected);
      button.setAttribute('aria-label', `${crystalColors[i].name}色，${scores[i]} 颗水晶`);
      const amount = button.querySelector('strong');
      amount.textContent = scores[i];
      if (previous && scores[i] !== previous.scores[i] && !reduced.matches) {
        amount.animate([{scale:1}, {scale:1.17}, {scale:1}], {duration:260});
      }
    });
    for (const button of steps) {
      const n = Number(button.dataset.value);
      button.disabled = n < 0 ? score === 0 : score === maxCrystals;
      button.setAttribute('aria-label', `${color.name}色${n > 0 ? '增加' : '减少'} ${Math.abs(n)} 颗水晶`);
    }
    for (const button of hundreds) {
      const n = Number(button.dataset.value);
      button.setAttribute('aria-pressed', n === base);
      button.setAttribute('aria-label', `百位 ${n}，${color.name}色设为 ${n + score % 100} 颗水晶`);
    }
    const oldScore = previous && previous.scores[previous.selected];
    if (!previous || previous.selected !== selected || Math.floor(oldScore / 100) !== base / 100) {
      cells.forEach((cell, n) => cell.setAttribute('aria-label', `${color.name}色设为 ${base + n} 颗水晶`));
    }
    const current = panel.querySelector('.pool-cell[aria-pressed="true"]');
    if (current) {
      current.tabIndex = -1;
      current.setAttribute('aria-pressed', 'false');
    }
    cells[score % 100].tabIndex = 0;
    cells[score % 100].setAttribute('aria-pressed', 'true');
    scores.forEach((value, i) => {
      const low = cells[value % 100];
      const high = hundreds[Math.floor(value / 100)];
      if (lowPins[i].parentNode !== low) low.append(lowPins[i]);
      if (highPins[i].parentNode !== high) high.append(highPins[i]);
    });
    undo.disabled = !pool.history.length;
    clear.disabled = !pool.history.length && !scores.some(Boolean);
    status.textContent = `${color.name}色，${score} 颗水晶`;
  }

  function change(action, value) {
    const previous = pool;
    pool = updatePool(pool, action, value);
    if (previous === pool) return;
    paint(previous);
    if (!canSave) return;
    try { localStorage.setItem(storageKey, JSON.stringify(pool)); }
    catch { ctx.notify('水晶数暂时无法保存，请保留本页。'); }
  }
  panel.addEventListener('click', e => {
    const button = e.target.closest('[data-action]');
    if (!button) return;
    const {action, value} = button.dataset;
    if (action === 'clear') dialog.showModal();
    else change(action, Number(value));
  });
  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'reset') change('reset');
    dialog.returnValue = '';
  });
  panel.addEventListener('keydown', e => {
    if (!e.target.matches('.pool-cell')) return;
    const offset = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-10, ArrowDown:10}[e.key];
    if (!offset) return;
    e.preventDefault();
    const index = crystalTrack.indexOf(Number(e.target.dataset.value));
    const next = crystalTrack[index + offset];
    if (next != null && (Math.abs(offset) === 10 || Math.floor(index / 10) === Math.floor((index + offset) / 10))) {
      cells[next].focus();
    }
  });
  function sync(event) {
    if (event.key !== storageKey && event.key !== null) return;
    try {
      pool = createPool(JSON.parse(event.newValue));
      if (dialog.open) dialog.close('cancel');
      paint();
    } catch { ctx.notify('读取本机水晶数失败。'); }
  }
  paint();
  window.addEventListener('storage', sync);
  return () => window.removeEventListener('storage', sync);
}
