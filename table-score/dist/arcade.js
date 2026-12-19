import { candyPiece, tableArt } from './candy.js?v=1.10.5';

const paths = {
  left: 'M20 12H4m7-7-7 7 7 7',
  right: 'M4 12h16m-7-7 7 7-7 7',
  up: 'M12 20V4m-7 7 7-7 7 7',
  down: 'M12 4v16m-7-7 7 7 7-7',
  rotate: 'M20 4v6h-6M20 10a8 8 0 1 0-.6 6',
  restart: 'M4 4v6h6M4 10a8 8 0 1 1 .6 6',
  undo: 'M9 4 3 10l6 6M4 10h10a7 7 0 0 1 7 7v2',
  drop: 'M12 3v13m-6-6 6 6 6-6M4 21h16'
};

export function glyph(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none"
    stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round">
    <path d="${paths[name]}"/></svg>`;
}

const bestKey = id => 'tongzhuo.' + id + '.best.v1';

export function bestScore(id) {
  try {
    const value = Number(localStorage.getItem(bestKey(id)));
    return Number.isSafeInteger(value) && value > 0 ? value : 0;
  } catch { return 0; }
}

export function createPlayBar(pageTop, id, title) {
  const controller = new AbortController();
  const {signal} = controller;
  const key = bestKey(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const toolbar = document.createElement('div');
  toolbar.className = 'play-toolbar ' + id + '-toolbar';
  toolbar.innerHTML = `
    <h1>${tableArt('arcade-' + id)}${title}</h1>
    <div class="play-scores ${id}-scores">
      <div class="play-current">
        <span>${tableArt('sweet')}本局得分</span>
        <strong data-score aria-live="polite">0</strong>
        <i class="play-gain" aria-hidden="true"></i>
      </div>
      <div class="play-record"><span>${tableArt('star')}最高分</span><strong data-best></strong></div>
    </div>
    <button type="button" class="play-action ${id}-action"></button>
    ${id === 'snake' ? '' : `<div class="play-sprinkles" aria-hidden="true">
      ${candyPiece(id === 'merge' ? 0 : 1)}${candyPiece(4)}${candyPiece(3)}${candyPiece(id === 'merge' ? 8 : 6)}
    </div>`}`;
  pageTop.append(toolbar);
  const score = toolbar.querySelector('[data-score]');
  const best = toolbar.querySelector('[data-best]');
  const star = toolbar.querySelector('.play-record svg');
  const gain = toolbar.querySelector('.play-gain');
  const action = toolbar.querySelector('.play-action');
  let record = bestScore(id);
  let previous;
  best.textContent = record;

  function celebrate(points, newBest) {
    gain.textContent = '+' + points;
    gain.animate([
      { opacity:0, transform:'translateY(35%) scale(.75)' },
      { opacity:1, transform:'translateY(0) scale(1.08)', offset:.22 },
      { opacity:1, transform:'translateY(-12%) scale(1)', offset:.66 },
      { opacity:0, transform:'translateY(-62%) scale(.95)' }
    ], {duration:760, easing:'ease-out'});
    score.animate([{scale:1}, {scale:1.16}, {scale:.97}, {scale:1}], {duration:310, easing:'ease-out'});
    if (newBest) star.animate([
      {transform:'rotate(0)'}, {transform:'rotate(-23deg) scale(1.45)'},
      {transform:'rotate(15deg) scale(1.16)'}, {transform:'rotate(0)'}
    ], {duration:510, easing:'ease-out'});
  }
  function update(value) {
    // The first paint may be a saved game. Only celebrate points earned here.
    const points = value - (previous ?? value);
    previous = value;
    score.textContent = value;
    record = Math.max(record, bestScore(id));
    const newBest = value > record;
    if (newBest) {
      record = value;
      try { localStorage.setItem(key, String(record)); } catch { /* Session-only record. */ }
    }
    best.textContent = record;
    toolbar.classList.toggle('wide-score', record >= 100000);
    if (points) {
      for (const element of [gain, score, star]) element.getAnimations().forEach(a => a.cancel());
      if (points > 0 && !reduced.matches) celebrate(points, newBest);
    }
  }
  window.addEventListener('storage', event => {
    if (event.key === key) update(Number(score.textContent));
  }, {signal});
  return {action, signal, update, close() {
    controller.abort();
    toolbar.remove();
  }};
}

export function directionKey(event) {
  const keys = {arrowup:'up', arrowdown:'down', arrowleft:'left', arrowright:'right',
    w:'up', s:'down', a:'left', d:'right'};
  return keys[event.key.toLowerCase()];
}

// One gesture per press, including mouse drags on the desktop.
export function onSwipe(board, handle) {
  let start;
  board.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('button')) return;
    board.setPointerCapture(event.pointerId);
    start = event;
  };
  board.onpointerup = event => {
    if (event.pointerId !== start?.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    start = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 14) handle('tap');
    else if (Math.abs(dx) > Math.abs(dy)) handle(dx > 0 ? 'right' : 'left', Math.abs(dx));
    else handle(dy > 0 ? 'down' : 'up', Math.abs(dy));
  };
  board.onlostpointercapture = event => {
    if (event.pointerId === start?.pointerId) start = null;
  };
}
