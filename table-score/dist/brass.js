import { candyPiece } from './candy.js?v=1.10.5';
const colors = [
  { id: 'white', name: '白', piece: 1 },
  { id: 'red', name: '红', piece: 8 },
  { id: 'purple', name: '紫', piece: 2 },
  { id: 'yellow', name: '黄', piece: 3 }
];
const adjustments = [
  { amount: 1, label: '+1', name: '加 1 分' },
  { amount: -1, label: '−1', name: '减 1 分' },
  { amount: 5, label: '+5', name: '加 5 分' },
  { amount: 10, label: '+10', name: '加 10 分' }
];

export const brassPlayers = colors.map(color => color.name);

export function createBrassState() {
  return { round: 1, order: colors.map((_, index) => index), scores: colors.map(() => 0), rounds: [] };
}

function shuffledOrder(previousOrder) {
  const order = [...previousOrder];
  do {
    for (let index = order.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [order[index], order[other]] = [order[other], order[index]];
    }
  } while (order.every((color, index) => color === previousOrder[index]));
  return order;
}

// Each column is one card plus a gap, even when the board is turned sideways.
function slideCard(card, steps, delay) {
  const forward = steps < 0;
  const frames = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    const arc = Math.sin(t * Math.PI);
    const x = `calc((100% + var(--brass-gap)) * ${steps * t})`;
    const y = (forward ? -7 : 10) * arc;
    const tilt = Math.sign(steps) * 1.5 * Math.sin(t * 2 * Math.PI);
    const scale = 1 - (forward ? .15 : .23) * arc;
    return {
      transform: `translate(${x}, ${y}%) rotate(${tilt}deg) scale(${scale})`,
      zIndex: forward ? 2 : 1
    };
  });
  return card.animate(frames, {
    duration: 800, delay, fill: 'both', easing: 'cubic-bezier(.42,0,.32,1)'
  });
}

function heading(title, round, titleId = 'brass-title') {
  return `<header class="brass-heading">
    <svg class="brass-engine" aria-hidden="true" viewBox="0 0 80 58" stroke="#692f43" stroke-width="2.5" stroke-linejoin="round">
      <g class="brass-steam" fill="#f39a9f" stroke="none"><circle cx="51" cy="7" r="5"/><circle cx="39" cy="4" r="3"/></g>
      <path fill="#f4a443" d="M13 17h22v25H13zM52 29l-3-14h12l-3 14z"/>
      <rect x="19" y="21" width="10" height="11" rx="3" fill="#fff9d8"/>
      <path fill="#e65b77" d="M9 18q0-9 8-9h14q8 0 8 9zM35 41V24h25q8 0 8 8v9z"/>
      <path d="M42 27v12m11-12v12" stroke="#ffda82" stroke-width="4"/>
      <path d="M10 39h58l6 8H10z" fill="#ffce6d"/>
      <g fill="#733650"><circle cx="24" cy="45" r="10"/><circle cx="55" cy="46" r="8"/></g>
      <path d="M24 45h31" stroke="#ffdf98" stroke-width="5" stroke-linecap="round"/>
    </svg>
    <h1 id="${titleId}">${title}</h1>
    <p class="brass-round" role="status">第 ${round} 轮</p>
  </header>`;
}

export function renderBrass(root, game, ctx) {
  const state = game.brass;
  root.innerHTML = `
    <section class="brass-board" aria-labelledby="brass-title">
      ${heading('伯明翰', state.round)}
      <div class="brass-console">
        <div class="brass-players" role="group" aria-label="出场顺序，从左到右">
          ${state.order.map(index => {
            const { id, name, piece } = colors[index];
            return `
              <section class="brass-player brass-${id}" data-color="${index}" aria-label="${name}色">
                <div class="brass-adjustments">
                  ${adjustments.map(({ amount, label, name: action }) => `
                    <button type="button" data-amount="${amount}" aria-label="${name}色${action}">${label}</button>
                  `).join('')}
                </div>
                <div class="brass-score">
                  <span class="brass-seat" aria-hidden="true">${candyPiece(piece)}</span>
                  <output aria-label="${name}色本轮得分"></output>
                  <span class="brass-delta" aria-hidden="true"></span>
                </div>
              </section>`;
          }).join('')}
        </div>
        <div class="brass-actions">
          <div class="brass-action-buttons">
            <a href="#/game/${encodeURIComponent(game.id)}/details">${ctx.icon('book')}详情</a>
            <button type="button" data-action="restart" aria-controls="brass-restart-confirmation">
              <svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4v6h6M5 9a8 8 0 1 1 .3 6.8"/></svg>重新开始
            </button>
            <button type="button" data-action="next">${ctx.icon('resume')}下一轮</button>
          </div>
          <div class="brass-action-buttons brass-restart-confirmation" id="brass-restart-confirmation"
            role="group" aria-labelledby="brass-restart-message" hidden>
            <p id="brass-restart-message">清空本局得分和明细？</p>
            <button type="button" data-action="cancel-restart">取消</button>
            <button type="button" data-action="confirm-restart">确认重开</button>
          </div>
        </div>
      </div>
    </section>`;

  const players = root.querySelector('.brass-players');
  const cards = colors.map((_, index) => players.querySelector(`[data-color="${index}"]`));
  const outputs = cards.map(card => card.querySelector('output'));
  const round = root.querySelector('.brass-round');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const actionButtons = root.querySelector('.brass-action-buttons');
  const confirmation = root.querySelector('.brass-restart-confirmation');
  const restart = actionButtons.querySelector('[data-action="restart"]');
  const cancel = confirmation.querySelector('[data-action="cancel-restart"]');
  const board = root.querySelector('.brass-console');
  let swapping = false;

  function showScore(index, label) {
    const output = outputs[index];
    output.value = state.scores[index];
    output.style.setProperty('--digits', output.value.length);
    if (!label || reducedMotion.matches) return;
    const delta = cards[index].querySelector('.brass-delta');
    delta.textContent = label;
    delta.animate([
      { opacity:0, transform:'translateY(30%) scale(.7)' },
      { opacity:1, transform:'translateY(0)', offset:.2 },
      { opacity:1, offset:.65 },
      { opacity:0, transform:'translateY(-35%)' }
    ], 620);
    output.animate([
      { transform:'scale(1)' }, { transform:'scale(1.16)' }, { transform:'scale(.96)' }, { transform:'scale(1)' }
    ], {duration:320, easing:'ease-out'});
  }

  async function showRound() {
    const current = [...players.children];
    const ordered = state.order.map(index => cards[index]);
    const steps = ordered.map((card, slot) => slot - current.indexOf(card));
    const farthest = Math.max(...steps.map(Math.abs));
    const slides = [];
    for (const card of cards) {
      card.querySelector('.brass-delta').getAnimations().forEach(a => a.cancel());
    }
    if (farthest && !reducedMotion.matches) {
      swapping = true;
      ordered.forEach((card, slot) => {
        const distance = steps[slot];
        if (!distance) return;
        // Stagger short moves so four cards never meet in the middle at once.
        slides.push(slideCard(card, distance, (farthest - Math.abs(distance)) * 75));
      });
      await Promise.allSettled(slides.map(slide => slide.finished));
      swapping = false;
    }

    // Keep the old scores on the travelling cards. Commit layout and clear the
    // transforms in one frame so visual order and keyboard order stay in sync.
    ordered.forEach((card, slot) => {
      const target = players.children[slot];
      if (card === target) return;
      if (players.moveBefore) players.moveBefore(card, target);
      else players.insertBefore(card, target);
    });
    slides.forEach(slide => slide.cancel());
    round.textContent = `第 ${state.round} 轮`;
    outputs.forEach((output, index) => {
      if (output.value === String(state.scores[index])) return;
      showScore(index);
      if (!reducedMotion.matches) output.animate([
        {transform:'scale(.8)'}, {transform:'scale(1.06)'}, {transform:'scale(1)'}
      ], {duration:280, easing:'ease-out'});
    });
    if (!reducedMotion.matches) round.animate([
      {transform:'scale(.8)'}, {transform:'scale(1.1)'}, {transform:'scale(1)'}
    ], 340);
  }

  cards.forEach((_, index) => showScore(index));

  function showConfirmation(open) {
    actionButtons.hidden = open;
    confirmation.hidden = !open;
    players.inert = open;
    (open ? cancel : restart).focus({preventScroll:true});
  }

  board.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !confirmation.hidden) {
      event.preventDefault();
      showConfirmation(false);
    }
  });

  board.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || swapping) return;
    const action = button.dataset.action;
    if (action === 'restart' || action === 'cancel-restart') {
      showConfirmation(action === 'restart');
      return;
    }
    if (button.hasAttribute('data-amount')) {
      const index = Number(button.closest('[data-color]').dataset.color);
      state.scores[index] += Number(button.dataset.amount);
      showScore(index, button.textContent);
    } else {
      if (action === 'next') {
        (state.rounds ??= []).push({ round: state.round, scores: [...state.scores] });
        state.order.sort((a, b) => state.scores[a] - state.scores[b]);
        state.round += 1;
        state.scores.fill(0);
      } else if (action === 'confirm-restart' && !confirmation.hidden) {
        const order = shuffledOrder(state.order);
        Object.assign(state, createBrassState(), {order});
        showConfirmation(false);
      } else {
        return;
      }
      showRound();
    }
    ctx.save(game);
  });
}

export function renderBrassDetails(root, game) {
  const { round, scores, rounds = [] } = game.brass;
  const totals = [...scores];
  for (const entry of rounds) {
    entry.scores.forEach((score, index) => { totals[index] += score; });
  }
  const missingEarlierRounds = (rounds[0]?.round ?? round) > 1;
  const cells = values => values.map(value => `<td>${value}</td>`).join('');

  root.innerHTML = `
    <section class="brass-board brass-details" aria-labelledby="brass-details-title">
      ${heading('得分详情', round, 'brass-details-title')}
      ${missingEarlierRounds ? '<p>第 ' + (rounds[0]?.round ?? round) + ' 轮起有得分记录。</p>' : ''}
      <div class="brass-ledger" role="region" aria-label="各轮得分与总分" tabindex="0">
        <table>
          <thead>
            <tr>
              <th scope="col">轮次</th>
              ${colors.map(({ id, name, piece }) => `
                <th scope="col"><span class="brass-swatch brass-${id}">${candyPiece(piece)}${name}色</span></th>
              `).join('')}
            </tr>
            <tr class="brass-total"><th scope="row">总分 <small>含本轮</small></th>${cells(totals)}</tr>
          </thead>
          <tbody>
            <tr><th scope="row">第 ${round} 轮 <small>进行中</small></th>${cells(scores)}</tr>
            ${rounds.slice().reverse().map(entry => `
              <tr><th scope="row">第 ${entry.round} 轮</th>${cells(entry.scores)}</tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </section>`;
}
