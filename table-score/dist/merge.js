import { createMerge, moveMerge, canMove } from './merge-rules.js?v=1.10.5';
import { createPlayBar, glyph, directionKey, onSwipe } from './arcade.js?v=1.10.5';

const saveKey = 'tongzhuo.merge.round.v1';

function restore() {
  try {
    const {cells, score, continued} = JSON.parse(localStorage.getItem(saveKey)) || {};
    if (Array.isArray(cells) && cells.length === 16 && cells.some(Boolean)
      && cells.every(v => v === 0 || (Number.isSafeInteger(v) && v >= 2 && Number.isInteger(Math.log2(v))))
      && Number.isSafeInteger(score) && score >= 0) return {cells, score, continued:!!continued};
  } catch { /* A fresh board is playable even if storage is unavailable. */ }
  return createMerge();
}

function setCandy(sugar, value) {
  sugar.dataset.flavor = Math.min(11, Math.log2(value));
  sugar.dataset.digits = String(value).length;
  sugar.textContent = value;
}

function tile(index, value) {
  const el = document.createElement('div');
  el.className = 'merge-tile';
  el.style.gridArea = (1 + Math.floor(index / 4)) + ' / ' + (1 + index % 4);
  const sugar = document.createElement('span');
  sugar.className = 'jelly';
  setCandy(sugar, value);
  el.append(sugar);
  return el;
}

// Animate from the previous squares to the committed result. Fast input can cut
// a transition short without dropping a move or leaving a tile behind.
function paint(layer, cells, move) {
  layer.replaceChildren();
  const animate = move && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pieces = cells.map((value, i) => {
    if (!value) return;
    const el = tile(i, value);
    layer.append(el);
    return el;
  });
  if (!animate) return;
  for (const {from, to, value} of move.slides) {
    const merging = move.merged.includes(to);
    const el = merging ? tile(to, value) : pieces[to];
    if (merging) layer.append(el);
    if (!merging && from === to) continue;
    const x = from % 4 - to % 4;
    const y = Math.floor(from / 4) - Math.floor(to / 4);
    const slide = el.animate([
      {transform:`translate(${x * 100}%,${y * 100}%)`}, {transform:'translate(0,0)'}
    ], {duration:105, easing:'ease-out'});
    if (merging) slide.onfinish = () => el.remove();
  }
  for (const i of move.merged) {
    const candy = pieces[i];
    candy.classList.add('is-merged');
    candy.animate([
      { transform:'scale(.84,.75)', opacity:0 },
      { transform:'scale(1.08,1.04)', opacity:1, offset:.32 },
      { transform:'scale(.97,1.02)', offset:.66 },
      { transform:'scale(1)' }
    ], { delay:100, duration:230, easing:'ease-out', fill:'backwards' });
  }
  pieces[move.spawned].animate([
    { transform:'scale(.35) rotate(-12deg)', opacity:0 },
    { transform:'scale(1.04) rotate(2deg)', opacity:1, offset:.7 },
    { transform:'scale(1)' }
  ], { delay:85, duration:185, easing:'ease-out', fill:'backwards' });
}

export function renderMerge(root, pageTop, title) {
  const bar = createPlayBar(pageTop, 'merge', title);
  bar.action.innerHTML = glyph('restart') + '重新开始';
  root.innerHTML = `<section class="puzzle-game merge-game" aria-label="软糖 2048">
    <div class="merge-stage">
      <div class="merge-legend">
        <div><strong>软糖 2048</strong><p>滑动合并相同数字</p></div>
        <div class="merge-example" aria-hidden="true"><i class="jelly">2</i>+<i class="jelly">2</i>${glyph('right')}<i class="jelly" data-flavor="2">4</i></div>
      </div>
      <div class="merge-goal">
        <span>最大数字 <b></b></span>
        <div class="merge-track" aria-hidden="true">${'<i></i>'.repeat(11)}</div>
        <span>目标 <b>2048</b></span>
      </div>
      <div class="sugar-frame merge-board" role="img" aria-describedby="merge-hint">
        <div class="merge-mat">
          <div class="merge-sockets">${'<i></i>'.repeat(16)}</div>
          <div class="merge-pieces"></div>
        </div>
      </div>
      <div class="merge-foot">
        <div class="merge-arrows">${['left','up','down','right'].map((dir,i) =>
          `<button type="button" class="game-key" aria-label="向${'左上下右'[i]}移动" data-dir="${dir}">${glyph(dir)}</button>`).join('')}</div>
        <p id="merge-hint">滑动或按方向键<span>，合并相同数字</span></p>
        <button type="button" class="game-key merge-undo" aria-keyshortcuts="Z">${glyph('undo')}撤回</button>
      </div>
    </div>
    <dialog class="game-dialog" aria-labelledby="merge-question">
      <span class="merge-treat" aria-hidden="true"><i class="jelly"></i></span>
      <strong id="merge-question"></strong><p></p>
      <div><button class="game-key"></button><button class="game-key primary"></button></div>
    </dialog>
  </section>`;

  const board = root.querySelector('.merge-board');
  const layer = root.querySelector('.merge-pieces');
  const goal = root.querySelector('.merge-goal');
  const highest = goal.querySelector('b');
  const steps = goal.querySelectorAll('i');
  const undo = root.querySelector('.merge-undo');
  const dialog = root.querySelector('dialog');
  const [secondary, primary] = dialog.querySelectorAll('button');
  let state = restore();
  let previous;

  function prompt(title, text, choice, accept, other, cancel) {
    const peak = Math.max(...state.cells);
    setCandy(dialog.querySelector('.jelly'), peak);
    dialog.classList.toggle('merge-win', !state.continued && peak >= 2048);
    dialog.querySelector('strong').textContent = title;
    dialog.querySelector('p').textContent = text;
    primary.textContent = choice;
    secondary.textContent = other;
    primary.onclick = () => { dialog.close(); accept(); };
    secondary.onclick = () => { dialog.close(); cancel?.(); };
    dialog.oncancel = null;
    dialog.showModal();
  }
  function save() {
    try { localStorage.setItem(saveKey, JSON.stringify(state)); } catch { /* Session only. */ }
  }
  function reset() {
    previous = undefined;
    state = createMerge();
    refresh();
  }
  function revert() {
    if (!previous) return;
    state = previous;
    previous = undefined;
    refresh();
  }
  function finish() {
    prompt('没有可合并的数字了', '本局得分 ' + state.score, '再来一局', reset,
      previous ? '撤回一步' : '查看棋盘', previous ? revert : undefined);
  }
  function refresh(move) {
    save();
    paint(layer, state.cells, move);
    bar.update(state.score);
    const peak = Math.max(...state.cells);
    if (Number(highest.textContent) !== peak) {
      highest.textContent = peak;
      const level = Math.log2(peak);
      steps.forEach((step, i) => step.classList.toggle('filled', i < level));
      goal.classList.toggle('reached', peak >= 2048);
    }
    board.setAttribute('aria-label', '数字棋盘，' + state.cells.map(v => v || '空').join('，'));
    undo.disabled = !previous;
    const playable = canMove(state.cells);
    if (!state.continued && peak >= 2048) {
      const resume = () => { state.continued = true; save(); };
      if (playable) prompt('合成 2048 啦！', '本局得分 ' + state.score, '继续挑战', resume, '再来一局', reset);
      else prompt('合成 2048 啦！', '已无可合并的数字 · 本局 ' + state.score + ' 分', '再来一局', reset, '查看棋盘', resume);
      dialog.oncancel = resume;
    } else if (!playable) finish();
  }
  function move(direction) {
    if (dialog.open || direction === 'tap') return;
    const result = moveMerge(state, direction);
    if (!result.changed) {
      if (!canMove(state.cells)) finish();
      return;
    }
    previous = state;
    state = {cells:result.cells, score:result.score, continued:state.continued};
    refresh(result);
  }

  bar.action.onclick = () => {
    if (!canMove(state.cells) || (!state.score && !previous && state.cells.filter(Boolean).length === 2)) reset();
    else prompt('重新开始？', '当前棋盘会清空，最高分会保留。', '重新开始', reset, '继续玩');
  };
  undo.onclick = revert;
  root.querySelector('.merge-arrows').onclick = event => {
    const button = event.target.closest('button');
    if (button) move(button.dataset.dir);
  };
  onSwipe(board, move);
  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing || dialog.open) return;
    const direction = directionKey(event);
    if (!direction && event.key.toLowerCase() !== 'z') return;
    event.preventDefault();
    if (direction) move(direction);
    else if (!event.repeat) revert();
  }, {signal:bar.signal});
  refresh();
  return () => { dialog.close(); bar.close(); };
}
