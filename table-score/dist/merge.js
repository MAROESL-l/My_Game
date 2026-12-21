import { createMerge, moveMerge, canMove } from './merge-rules.js?v=1.10.5';
import { createPlayBar, directionKey, onSwipe } from './arcade.js?v=1.13.2';

const saveKey = 'tongzhuo.merge.round.v1';
const mergeDelay = 100;
const mergePitches = [330, 392, 440, 523, 587, 659, 784, 880, 1047, 1175];

// A short rising pop, with a softer second note for simultaneous merges.
function pop(context, time, frequency, volume) {
  const tone = context.createOscillator();
  const gain = context.createGain();
  tone.frequency.setValueAtTime(frequency * .6, time);
  tone.frequency.exponentialRampToValueAtTime(frequency, time + .03);
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(volume, time + .009);
  gain.gain.exponentialRampToValueAtTime(.0001, time + .19);
  tone.connect(gain);
  gain.connect(context.destination);
  tone.start(time);
  tone.stop(time + .2);
}

function createMergeSound(signal) {
  let context;
  signal.addEventListener('abort', () => context?.close().catch(() => {}));
  return async (move, delay) => {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    try {
      context ??= new AudioContext();
      if (context.state !== 'running') await context.resume();
      if (signal.aborted) return;
      const largest = Math.max(...move.merged.map(i => move.cells[i]));
      const frequency = mergePitches[Math.min(mergePitches.length - 1, Math.log2(largest) - 2)];
      const time = context.currentTime + delay / 1000;
      pop(context, time, frequency, .12);
      if (move.merged.length > 1) pop(context, time + .045, frequency * 1.5, .065);
    } catch { /* Audio can be blocked while the board remains playable. */ }
  };
}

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
  const pieces = cells.map((value, i) => {
    if (!value) return;
    const el = tile(i, value);
    layer.append(el);
    return el;
  });
  if (!move) return;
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
    ], { delay:mergeDelay, duration:230, easing:'ease-out', fill:'backwards' });
  }
  pieces[move.spawned].animate([
    { transform:'scale(.35) rotate(-12deg)', opacity:0 },
    { transform:'scale(1.04) rotate(2deg)', opacity:1, offset:.7 },
    { transform:'scale(1)' }
  ], { delay:85, duration:185, easing:'ease-out', fill:'backwards' });
}

export function renderMerge(root, pageTop, title) {
  const bar = createPlayBar(pageTop, 'merge', title);
  const playMerge = createMergeSound(bar.signal);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  root.innerHTML = `<section class="puzzle-game merge-game" aria-label="软糖 2048">
    <div class="sugar-frame merge-board" role="img">
      <div class="merge-mat">
        <div class="merge-sockets">${'<i></i>'.repeat(16)}</div>
        <div class="merge-pieces"></div>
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
  const dialog = root.querySelector('dialog');
  const [secondary, primary] = dialog.querySelectorAll('button');
  let state = restore();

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
    state = createMerge();
    refresh();
  }
  function finish() {
    prompt('没有可合并的数字了', '本局得分 ' + state.score, '再来一局', reset, '查看棋盘');
  }
  function refresh(move) {
    save();
    paint(layer, state.cells, reduced.matches ? undefined : move);
    if (move?.merged.length) playMerge(move, reduced.matches ? 0 : mergeDelay);
    bar.update(state.score);
    const peak = Math.max(...state.cells);
    board.setAttribute('aria-label', '数字棋盘，滑动或按方向键合并相同数字，' + state.cells.map(v => v || '空').join('，'));
    const playable = canMove(state.cells);
    if (!state.continued && peak >= 2048) {
      const resume = () => { state.continued = true; save(); };
      if (playable) prompt('合成 2048 啦！', '本局得分 ' + state.score, '继续挑战', resume, '再来一局', reset);
      else prompt('合成 2048 啦！', '已无可合并的数字 · 本局 ' + state.score + ' 分', '再来一局', reset, '查看棋盘', resume);
      dialog.oncancel = resume;
    } else if (!playable) finish();
  }
  function move(direction) {
    if (dialog.open) return;
    if (!canMove(state.cells)) return finish();
    if (direction === 'tap') return;
    const result = moveMerge(state, direction);
    if (!result.changed) return;
    state = {cells:result.cells, score:result.score, continued:state.continued};
    refresh(result);
  }

  onSwipe(board, move);
  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing || dialog.open) return;
    const direction = directionKey(event);
    if (!direction) return;
    event.preventDefault();
    move(direction);
  }, {signal:bar.signal});
  refresh();
  return () => { dialog.close(); bar.close(); };
}
