import { COLS, ROWS, createDrops, moveDrop, rotateDrop, dropDistance, lockDrop } from './drops-rules.js?v=1.10.5';
import { createPlayBar, directionKey, glyph, onSwipe } from './arcade.js?v=1.10.5';
import { tableArt } from './candy.js?v=1.10.5';

const labels = {ready:'开始游戏', playing:'暂停游戏', paused:'继续游戏', ended:'再来一局'};
const controls = [
  ['left', '左移', '←'], ['right', '右移', '→'], ['rotate', '旋转', '↑'],
  ['down', '下移', '↓'], ['drop', '直落', '空格']
];

function cube(x, y, color) {
  return `<i class="jelly" data-flavor="${color}" style="grid-area:${y + 1}/${x + 1}"></i>`;
}

function shape({cells, color}) {
  return cells.map(([x, y]) => cube(x, y, color)).join('');
}

export function renderDrops(root, pageTop, title) {
  const bar = createPlayBar(pageTop, 'drops', title);
  const {action, signal} = bar;
  action.classList.add('has-play');
  action.setAttribute('aria-keyshortcuts', 'P Escape');
  root.innerHTML = `<section class="puzzle-game drops-game" aria-label="软糖方块">
    <div class="drops-stage" style="--cols:${COLS};--rows:${ROWS}">
      <div class="sugar-frame drops-board">
        <div class="drops-mat" role="img" aria-label="填满横行即可消除。左右滑动移动，轻点旋转，下滑直落。">
          <div class="drops-grid drops-settled"></div>
          <div class="drops-grid drops-guide"></div>
          <div class="drops-grid drops-moving"></div>
          <div class="drops-grid drops-effects" aria-hidden="true"></div>
        </div>
        <div class="drops-message" role="status"></div>
      </div>
      <div class="drops-info">
        <div class="drops-next"><span>下一块</span><div class="preview-shape"></div></div>
        <div class="drops-counter">消行<strong data-lines>0</strong></div>
        <div class="drops-counter">等级<strong data-level>1</strong></div>
      </div>
      <div class="drops-controls">
        ${controls.map(([name, label, key]) =>
          `<button class="game-key" type="button" data-cmd="${name}" aria-label="${label}" title="${label}（${key}）">
            ${glyph(name)}<span>${label}</span><kbd>${key}</kbd></button>`).join('')}
      </div>
    </div>
  </section>`;
  const game = root.querySelector('.drops-game');
  const mat = game.querySelector('.drops-mat');
  const moving = game.querySelector('.drops-moving');
  const guide = game.querySelector('.drops-guide');
  const settled = game.querySelector('.drops-settled');
  const effects = game.querySelector('.drops-effects');
  const preview = game.querySelector('.preview-shape');
  const message = game.querySelector('.drops-message');
  const pad = game.querySelector('.drops-controls');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let state = createDrops();
  let phase, timer, hold;
  let drawn;

  function paintPiece() {
    const {active} = state;
    if (drawn !== active.cells) {
      drawn = active.cells;
      moving.innerHTML = guide.innerHTML = shape(active);
    }
    const distance = dropDistance(state);
    guide.hidden = !distance;
    const x = 100 * active.x / COLS;
    moving.style.translate = `${x}% ${100 * active.y / ROWS}%`;
    guide.style.translate = `${x}% ${100 * (active.y + distance) / ROWS}%`;
  }

  function updateCounter(counter, value) {
    const increased = Number(counter.textContent) < value;
    counter.textContent = value;
    if (increased && !reducedMotion.matches) {
      counter.animate([{transform:'scale(1.35)', color:'#d64b76'}, {transform:'none'}],
        {duration:360, easing:'ease-out'});
    }
  }

  function paintBoard() {
    bar.update(state.score);
    updateCounter(game.querySelector('[data-lines]'), state.lines);
    updateCounter(game.querySelector('[data-level]'), state.level);
    settled.innerHTML = state.board.map((row, y) =>
      row.map((color, x) => color ? cube(x, y, color) : '').join('')).join('');
    const {next} = state;
    const size = axis => 1 + Math.max(...next.cells.map(cell => cell[axis]));
    preview.style.setProperty('--w', size(0));
    preview.style.setProperty('--h', size(1));
    preview.innerHTML = shape(next);
    if (state.over) {
      moving.hidden = guide.hidden = true;
      setPhase('ended');
    } else {
      moving.hidden = false;
      // A new piece starts at the top without travelling back from the previous landing.
      moving.style.transition = 'none';
      paintPiece();
      requestAnimationFrame(() => { moving.style.transition = ''; });
    }
  }

  // The board has already advanced. Use the old row positions for the landing
  // and only animate cells that moved, so input never has to wait for effects.
  function animateLanding(piece, previous, cleared, distance) {
    const stride = distance || cleared.length ? mat.clientHeight / ROWS : 0;
    const fallTime = distance ? Math.min(145, 50 + 10 * distance) : 0;
    const survivors = previous.map((_, y) => y).filter(y => !cleared.includes(y));
    effects.innerHTML = cleared.map(y => previous[y].map((color, x) =>
      cube(x, y, color || piece.color)).join('')).join('');
    for (const layer of [settled, effects]) {
      for (const cell of layer.children) {
        const x = Number(cell.style.gridColumnStart) - 1;
        const y = Number(cell.style.gridRowStart) - 1;
        const before = layer === effects ? y : survivors[y - cleared.length];
        const landed = !previous[before][x];
        const offset = (before - y) * stride;
        if (landed) {
          if (distance) cell.animate([
            {transform:`translateY(${-stride * distance}px)`}, {transform:'none'}
          ], {duration:fallTime, easing:'ease-in'});
          cell.animate([
            {transform:'none'}, {transform:'scale(1.08,.84)'},
            {transform:'scale(.96,1.06)'}, {transform:'none'}
          ], {delay:fallTime, duration:160, easing:'ease-out'});
        }
        if (layer === effects) {
          cell.animate([
            {transform:'scale(1)', opacity:1},
            {transform:'scale(1.12)', filter:'brightness(1.5)', offset:.35},
            {transform:'translateY(-24%) scale(.1) rotate(25deg)', opacity:0}
          ], {delay:fallTime + 60 + x * 14, duration:205, fill:'forwards'}).onfinish = () => cell.remove();
        } else if (offset) {
          cell.animate([{translate:`0 ${offset}px`}, {translate:'0 5%'}, {translate:'none'}],
            {delay:fallTime + 220, duration:200, fill:'backwards', easing:'ease-out'});
        }
      }
    }
  }

  function land(distance = 0) {
    const {active, board} = state;
    const cleared = lockDrop(state);
    paintBoard();
    if (!reducedMotion.matches) animateLanding(active, board, cleared, distance);
    schedule();
  }

  function schedule() {
    clearTimeout(timer);
    if (phase !== 'playing') return;
    timer = setTimeout(() => {
      if (!moveDrop(state, 0, 1)) return land();
      paintPiece();
      schedule();
    }, Math.max(150, 830 - 65 * (state.level - 1)));
  }

  function setPhase(next) {
    phase = next;
    game.dataset.phase = phase;
    clearTimeout(hold);
    action.textContent = labels[phase];
    action.classList.toggle('is-playing', phase === 'playing');
    for (const button of pad.querySelectorAll('button')) button.disabled = phase === 'paused' || phase === 'ended';
    if (phase === 'playing') {
      message.replaceChildren();
    } else if (phase === 'ready') {
      message.innerHTML = `<button type="button" class="drops-start">
        <img src="./art/drops.webp" alt=""><strong>拼满一行就能消除</strong>
        <span>轻点旋转 · 下滑直落</span><b>开始游戏</b></button>`;
    } else {
      const paused = phase === 'paused';
      message.innerHTML = `${tableArt(paused ? 'gamepad' : 'star')}
        <strong>${paused ? '已暂停' : '游戏结束'}</strong>
        <span>本局 ${state.score} 分 · 消除 ${state.lines} 行</span>
        <button class="game-key primary" type="button">${labels[phase]}</button>
        ${paused ? '<button type="button" class="drops-reset">重新开始</button>' : ''}`;
    }
    schedule();
  }

  function start() {
    if (phase === 'ended' || phase === 'paused') {
      state = createDrops();
      paintBoard();
    }
    setPhase('playing');
  }
  function toggle() {
    if (phase === 'playing') setPhase('paused');
    else if (phase === 'paused') setPhase('playing');
    else start();
  }
  function pause() {
    if (phase === 'playing') setPhase('paused');
  }
  function command(cmd, steps = 1) {
    if (phase === 'ready') start();
    if (phase !== 'playing') return;
    if (!reducedMotion.matches) {
      const key = pad.querySelector(`[data-cmd="${cmd}"] svg`);
      key.animate([{transform:cmd === 'rotate' ? 'rotate(-55deg)' : 'scale(.76)'}, {transform:'none'}],
        {duration:160, easing:'ease-out'});
    }
    if (cmd === 'drop') {
      const distance = dropDistance(state);
      moveDrop(state, 0, distance);
      return land(distance);
    }
    if (cmd === 'rotate') rotateDrop(state);
    else if (cmd === 'down') {
      if (!moveDrop(state, 0, 1)) return land();
    } else {
      for (let i = 0; i < steps; i++) {
        if (!moveDrop(state, cmd === 'left' ? -1 : 1, 0)) break;
      }
    }
    paintPiece();
  }

  action.onclick = toggle;
  message.onclick = event => {
    if (event.target.closest('.drops-reset')) start();
    else if (event.target.closest('button')) toggle();
  };
  onSwipe(mat, (direction, pixels) => {
    if (phase === 'paused' || phase === 'ended') return;
    if (direction === 'up' || direction === 'tap') command('rotate');
    else if (direction === 'down') command('drop');
    else command(direction, Math.max(1, Math.round(pixels * COLS / mat.clientWidth)));
  });

  // Respond on press, and only repeat movement while the same button is held.
  pad.onpointerdown = event => {
    const button = event.target.closest('button');
    if (!button || button.disabled || !event.isPrimary || event.button !== 0) return;
    button.setPointerCapture(event.pointerId);
    const {cmd} = button.dataset;
    command(cmd);
    if (cmd === 'rotate' || cmd === 'drop') return;
    function repeat() {
      if (phase !== 'playing') return;
      command(cmd);
      hold = setTimeout(repeat, 85);
    }
    hold = setTimeout(repeat, 280);
  };
  pad.onlostpointercapture = () => clearTimeout(hold);
  pad.onclick = event => {
    const button = event.target.closest('button');
    if (button && !event.detail) command(button.dataset.cmd);
  };
  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    const direction = directionKey(event);
    const key = event.key.toLowerCase();
    if (key === 'escape' || key === 'p' || (key === ' ' && phase !== 'playing')) {
      event.preventDefault();
      if (!event.repeat && (key !== 'escape' || phase === 'playing' || phase === 'paused')) toggle();
    } else if (direction || key === ' ') {
      event.preventDefault();
      if (event.repeat && (!direction || direction === 'up')) return;
      command(key === ' ' ? 'drop' : direction === 'up' ? 'rotate' : direction);
    }
  }, {signal});
  window.addEventListener('blur', pause, {signal});
  window.addEventListener('pagehide', pause, {signal});
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }, {signal});

  paintBoard();
  setPhase('ready');
  return () => {
    clearTimeout(timer);
    clearTimeout(hold);
    bar.close();
  };
}
