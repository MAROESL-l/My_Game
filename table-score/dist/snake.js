import { SIZE, createSnake, turnSnake, stepSnake } from './snake-rules.js?v=1.10.5';
import { tableArt } from './candy.js?v=1.10.5';
import { createPlayBar } from './arcade.js?v=1.10.5';

const angles = {right:0, down:90, left:180, up:270};
const keys = {ArrowUp:'up', ArrowLeft:'left', ArrowDown:'down', ArrowRight:'right', w:'up', a:'left', s:'down', d:'right'};
const actions = {ready:'开始游戏', playing:'暂停游戏', paused:'继续游戏', ended:'再来一局'};
const results = {wall:'撞到墙了', self:'咬到自己了', won:'吃满棋盘啦'};

function place(element, {x, y}) {
  element.style.transform = `translate(${x * 100}%, ${y * 100}%)`;
}

function between(a, b, t) {
  return {x:a.x + (b.x - a.x) * t, y:a.y + (b.y - a.y) * t};
}

const tipLength = .23;
const taperLength = 1;
const point = ({x, y}) => `${x.toFixed(4)} ${y.toFixed(4)}`;
const tailTip = cells => between(cells.at(-2), cells.at(-1), 1 + tipLength);

// Keep the quadratic bends. Only sample the last few cells for the variable-width tail.
function bodyPaths(cells, head, motion, progress) {
  let tip = tailTip(cells);
  // The tip trails the tail cell. Retain the previous corner until it passes.
  if (motion?.result === 'move') {
    if (progress < tipLength) {
      cells = [...cells, motion.tail];
      tip = between(motion.tip, motion.tail, progress / tipLength);
    } else {
      tip = between(motion.tail, cells.at(-1), progress - tipLength);
    }
  }
  let start = between(head, cells[1], .5);
  let path = `M${point(head)} L${point(start)}`;
  const samples = [];
  function sample(p) {
    const prev = samples.at(-1);
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > .001) samples.push(p);
  }
  for (let i = 1; i < cells.length; i++) {
    const corner = cells[i];
    const next = cells[i + 1] ?? tip;
    const end = between(corner, next, .5);
    // The taper fits in the last cell. Include the preceding bend as it passes.
    if (i < cells.length - 2) {
      path += ` Q${point(corner)} ${point(end)}`;
    } else {
      for (let j = 0; j < 12; j++) {
        const t = j / 12;
        sample(between(between(start, corner, t), between(corner, end, t), t));
      }
    }
    start = end;
  }
  for (let j = 0; j <= 6; j++) sample(between(start, tip, j / 6));

  // Measure from the tip so the taper follows bends and stays put while eating.
  let distance = 0;
  let i = samples.length;
  while (i > 0 && distance < taperLength) {
    i--;
    const p = samples[i];
    const next = samples[i + 1] ?? p;
    distance += Math.hypot(next.x - p.x, next.y - p.y);
    const u = Math.min(1, distance / taperLength);
    // Ease away from full width and keep enough thickness for a rounded end.
    p.scale = 1 - .54 * (1 - u) ** 2;
    const prev = samples[i - 1] ?? p;
    const length = Math.hypot(next.x - prev.x, next.y - prev.y);
    p.nx = (next.y - prev.y) / length;
    p.ny = (prev.x - next.x) / length;
  }
  const trunk = path + ' L' + samples.slice(0, i + 1).map(point).join(' ');
  return {trunk, spine:trunk + ' L' + samples.slice(i + 1).map(point).join(' '), tail:samples.slice(i)};
}

// Width and lighting offsets shrink together, keeping the highlights inside each bend.
function tailOutline(samples, [, width, dx, dy]) {
  const side = sign => samples.map(({x, y, nx, ny, scale}) => point({
    x:x + scale * (dx + sign * nx * width / 2),
    y:y + scale * (dy + sign * ny * width / 2)
  }));
  const r = samples.at(-1).scale * width / 2;
  return `M${side(1).join(' ')} A${r} ${r} 0 0 1 ${side(-1).reverse().join(' L')}Z`;
}

// Scale the cross section and face together without moving the centerline off the grid.
const bodyScale = .68;
const layers = [
  ['#95b94b', .96], ['#ffe599', .933],
  ['#fffac8', .81, 0, .025], ['#d3efa2', .8, -.03, -.047],
  ['#96dd60', .748, -.04, -.076], ['#67bf42', .62, -.05, -.101],
  ['#7cd356', .52, -.08, -.13], ['#96e578', .415, -.117, -.17],
  ['#aded9c', .26, -.167, -.22], ['#ebffe3', .068, -.23, -.298]
].map(([color, width, x = 0, y = 0]) => [color, width * bodyScale, x * bodyScale, y * bodyScale]);

function skinLayer([color, width, x, y]) {
  return `<g fill="${color}">
    <use href="#snake-trunk" fill="none" stroke="${color}" stroke-width="${width}" x="${x}" y="${y}"/>
    <path class="snake-tail"/>
  </g>`;
}

// Scatter the grains around a tube. Offsetting each strand of dots from the same
// head-to-tail curve keeps them attached to the skin even as the snake turns.
function sugarCoating() {
  const count = 36;
  let seed = 31;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  return Array.from({length:count}, (_, i) => {
    const angle = i * 2.4;
    const r = .44 * bodyScale * Math.sqrt(1 - (i / count) ** 2);
    const x = (r * Math.cos(angle)).toFixed(3);
    const y = (r * Math.sin(angle)).toFixed(3);
    const size = ((.012 + random() * .024) * bodyScale).toFixed(3);
    const gaps = Array.from({length:21}, () => '.006 ' + (.05 + random() * .33).toFixed(3));
    return `<use href="#snake-spine" x="${x}" y="${y}" stroke-width="${size}"
      stroke-dashoffset="${(random() * 3).toFixed(2)}" stroke-dasharray="${gaps.join(' ')}"/>`;
  }).join('');
}

export function renderSnake(root, pageTop, title = '贪吃蛇') {
  const bar = createPlayBar(pageTop, 'snake', title);
  const {action, signal} = bar;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  action.classList.add('has-play');
  action.setAttribute('aria-keyshortcuts', 'Space');

  root.innerHTML = `<section class="snake-game" aria-label="贪吃蛇">
      <div class="snake-board" role="img" aria-label="用方向键、WASD 或滑动棋盘转向，空格键暂停或继续">
        <svg class="snake-grid" preserveAspectRatio="none" aria-hidden="true">
          <pattern id="snake-checks" width="2" height="2" patternUnits="userSpaceOnUse">
            <path d="M0 0h1v1H0z M1 1h1v1H1z" fill="#f5d98d" fill-opacity=".2"/>
            <path d="M1 .91v.18M.91 1h.18" stroke="#ebc96d" stroke-opacity=".55" stroke-width=".035" stroke-linecap="round"/>
          </pattern>
          <rect width="100%" height="100%" fill="url(#snake-checks)"/>
        </svg>
        <div class="snake-body">
          <svg preserveAspectRatio="none" fill="none" stroke-linecap="round" stroke-linejoin="round">
            <defs>
              <path id="snake-spine"/>
              <path id="snake-trunk"/>
              <g id="snake-sugar">${sugarCoating()}</g>
              <mask id="snake-skin" mask-type="alpha">
                <use href="#snake-outline"/>
              </mask>
            </defs>
            <g id="snake-outline">${skinLayer(layers[0])}</g>
            ${skinLayer(layers[1])}
            <g class="snake-gummy">${layers.slice(2).map(skinLayer).join('')}</g>
            <g mask="url(#snake-skin)">
              <use href="#snake-sugar" stroke="#517528" stroke-opacity=".19" y="${.015 * bodyScale}"/>
              <use href="#snake-sugar" stroke="#fff" stroke-opacity=".59"/>
              <use href="#snake-spine" stroke="#fff" stroke-opacity=".72" stroke-width="${.042 * bodyScale}"
                x="${-.22 * bodyScale}" y="${-.29 * bodyScale}"
                stroke-dasharray=".14 .13 .025 1.63 .05 .16 .38 2.57"/>
            </g>
          </svg>
          <svg class="snake-face" viewBox="0 0 100 100" aria-hidden="true">
            <g fill="#ff9391" opacity=".9">
              <ellipse cx="39" cy="21" rx="12" ry="8"/>
              <ellipse cx="39" cy="79" rx="12" ry="8"/>
            </g>
            <g class="snake-eyes">
              <g fill="#43291c" stroke="#faffe5" stroke-width="2">
                <circle cx="61" cy="28" r="12"/><circle cx="61" cy="72" r="12"/>
              </g>
              <g fill="#fff">
                <circle cx="63" cy="24" r="4"/><circle cx="63" cy="68" r="4"/>
              </g>
            </g>
            <ellipse class="snake-mouth" cx="84" cy="50" rx="6" ry="13" fill="#9e472c"/>
            <path class="snake-tongue" d="M84 46Q104 44 123 37L115 50 123 63Q105 56 84 54Z" fill="#f85477"/>
          </svg>
        </div>
        <div class="snake-food" hidden>${tableArt('sweet')}</div>
        <svg class="snake-sprinkles" viewBox="0 0 64 64" aria-hidden="true">
          <g>
            <circle cx="32" cy="32" r="22" fill="none" stroke="#ffcc66" stroke-width="1.5"/>
            <path d="M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2ZM52 43l2 7 7 2-7 2-2 7-2-7-7-2 7-2Z" fill="#ffb230"/>
            <path d="M43 9l2-5M9 43l-5 2M58 24l4-2M21 57l-2 4" stroke="#fb6187" stroke-width="3.5" stroke-linecap="round"/>
          </g>
        </svg>
      </div>
      <div class="snake-message" role="status"></div>
      <div class="snake-hint" aria-hidden="true">
        <span class="snake-keys"><kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> 转向　<kbd>空格</kbd> 暂停</span>
        <span class="snake-swipe">滑动棋盘转向 · 小心墙壁和尾巴</span>
      </div>
  </section>`;

  const game = root.querySelector('.snake-game');
  const board = game.querySelector('.snake-board');
  const body = game.querySelector('.snake-body');
  const face = body.querySelector('.snake-face');
  const spine = body.querySelector('#snake-spine');
  const trunk = body.querySelector('#snake-trunk');
  const tails = body.querySelectorAll('.snake-tail');
  const food = game.querySelector('.snake-food');
  const sprinkles = game.querySelector('.snake-sprinkles');
  const message = game.querySelector('.snake-message');
  let state;
  let phase, frame, lastTime, motion;
  let elapsed = 0;

  function layout() {
    const {cols, rows} = state;
    body.dataset.direction = state.direction;
    board.style.setProperty('--cols', cols);
    board.style.setProperty('--rows', rows);
    board.querySelector('.snake-grid').setAttribute('viewBox', `0 0 ${cols} ${rows}`);
    body.querySelector('svg').setAttribute('viewBox', `-.5 -.5 ${cols} ${rows}`);
    draw();
  }

  function newBoard() {
    const {clientWidth:w, clientHeight:h} = board;
    const cell = Math.max(22, Math.min(48, Math.min(w, h) / SIZE));
    state = createSnake(Math.max(9, Math.round(w / cell)), Math.max(9, Math.round(h / cell)));
    elapsed = 0;
    motion = null;
    bar.update(0);
    layout();
  }

  function resizeBoard() {
    if (phase === 'ready') return newBoard();
    const {cols, rows} = state;
    const wide = board.clientWidth > board.clientHeight;
    if (cols === rows || wide === (cols > rows)) return;

    // Rotate the whole round together, including the current step and buffered turns.
    pause();
    const rotate = ({x, y}) => wide ? {x:rows - 1 - y, y:x} : {x:y, y:cols - 1 - x};
    const directions = ['right', 'down', 'left', 'up'];
    const turn = dir => directions[(directions.indexOf(dir) + (wide ? 1 : 3)) % 4];
    state.body = state.body.map(rotate);
    if (state.food) state.food = rotate(state.food);
    if (motion) {
      motion.tail = rotate(motion.tail);
      motion.tip = rotate(motion.tip);
    }
    state.direction = turn(state.direction);
    state.turns = state.turns.map(turn);
    state.cols = rows;
    state.rows = cols;
    layout();
    drawFood();
  }

  function draw() {
    const cells = state.body;
    const t = motion ? elapsed / motion.duration : 1;
    const front = between(cells[1], cells[0], t);
    const paths = bodyPaths(cells, front, motion, t);
    spine.setAttribute('d', paths.spine);
    trunk.setAttribute('d', paths.trunk);
    tails.forEach((path, i) => path.setAttribute('d', tailOutline(paths.tail, layers[i])));
    const angle = angles[state.direction] - (motion?.turn || 0) * Math.max(0, 1 - 3 * t);
    face.style.transform = `translate(${front.x * 100}%, ${front.y * 100}%) rotate(${angle}deg) scale(${bodyScale})`;
  }

  function drawFood() {
    const candy = motion && motion.result !== 'move' ? state.body[0] : state.food;
    food.hidden = !candy;
    if (candy) place(food, candy);
    food.style.setProperty('--flavour', [0, -53, 26, -112][state.score % 4] + 'deg');
  }

  function bite() {
    if (reducedMotion.matches) return;
    place(sprinkles, state.body[0]);
    const burst = sprinkles.firstElementChild;
    burst.getAnimations().forEach(animation => animation.cancel());
    burst.animate([
      {scale:'.55', opacity:0}, {scale:'1.2', opacity:1, offset:.28},
      {scale:'2.35', opacity:0}
    ], {duration:360, easing:'ease-out'});
  }

  function setPhase(next, result) {
    cancelAnimationFrame(frame);
    phase = next;
    game.dataset.phase = next;
    action.textContent = actions[next];
    action.classList.toggle('is-playing', next === 'playing');
    message.replaceChildren();
    if (next === 'playing') {
      lastTime = performance.now();
      frame = requestAnimationFrame(animate);
      return;
    }
    const ready = next === 'ready';
    const label = ready ? '贪吃蛇' : next === 'paused' ? '已暂停' : results[result];
    const art = ready ? '<img src="./art/snake.webp" width="600" height="400" alt="">' :
      tableArt(next === 'paused' ? 'sweet' : 'star');
    // Score increments when the next move is planned, before the bite is visible.
    const pendingBite = motion && motion.result !== 'move';
    const points = ready ? '每吃一颗糖得 1 分' : `本局 ${state.score - (pendingBite ? 1 : 0)} 分`;
    message.innerHTML = `<div class="snake-card">
      ${art}<strong>${label}</strong><span>${points}</span>
      <button type="button" class="game-key primary">${actions[next]}</button>
    </div>`;
  }

  function animate(now) {
    // Carry the fractional cell time forward. A stalled frame must not skip a turn.
    elapsed += Math.min(64, Math.max(0, now - lastTime));
    lastTime = now;
    if (motion && elapsed >= motion.duration) {
      elapsed -= motion.duration;
      const {result} = motion;
      motion = null;
      if (result === 'eat' || result === 'won') {
        bite();
        face.classList.remove('is-biting');
        bar.update(state.score);
        drawFood();
      }
      if (result === 'won') {
        draw();
        return setPhase('ended', result);
      }
    }
    if (!motion) {
      // The next grid state is our destination. Only the two endpoints move between cells.
      const duration = Math.max(125, 240 - Math.floor(state.score / 4) * 10);
      const tail = state.body.at(-1);
      const tip = tailTip(state.body);
      const from = angles[state.direction];
      const result = stepSnake(state);
      if (result === 'wall' || result === 'self') {
        draw();
        return setPhase('ended', result);
      }
      const turn = (angles[state.direction] - from + 540) % 360 - 180;
      motion = {duration, tail, tip, turn, result};
      if (result === 'eat' || result === 'won') face.classList.add('is-biting');
      body.dataset.direction = state.direction;
    }
    draw();
    frame = requestAnimationFrame(animate);
  }

  function play(direction) {
    if (phase === 'ready' || phase === 'ended') {
      newBoard();
      drawFood();
    }
    if (direction) turnSnake(state, direction);
    setPhase('playing');
  }

  function toggle() {
    if (phase === 'playing') pause();
    else play();
  }

  function pause() {
    if (phase === 'playing') setPhase('paused');
  }

  function steer(direction) {
    if (phase === 'ended') return;
    if (phase === 'ready') {
      if (direction !== 'left') play(direction);
      return;
    }
    if (!turnSnake(state, direction) && direction !== state.direction) return;
    if (phase === 'paused') play();
  }

  action.onclick = toggle;
  message.onclick = event => {
    if (event.target.closest('button')) toggle();
  };

  let swipe;
  board.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    board.setPointerCapture(event.pointerId);
    swipe = {x:event.clientX, y:event.clientY};
  };
  board.onpointermove = event => {
    if (!swipe || !board.hasPointerCapture(event.pointerId)) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) return;
    steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    swipe = {x:event.clientX, y:event.clientY};
  };
  board.onlostpointercapture = () => { swipe = null; };

  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    const direction = keys[event.key] || keys[event.key.toLowerCase()];
    if (!direction && event.key !== ' ') return;
    event.preventDefault();
    if (event.repeat) return;
    if (direction) steer(direction);
    else toggle();
  }, {signal});
  window.addEventListener('blur', pause, {signal});
  window.addEventListener('pagehide', pause, {signal});
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }, {signal});

  setPhase('ready');
  const observer = new ResizeObserver(resizeBoard);
  observer.observe(board);
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    bar.close();
  };
}
