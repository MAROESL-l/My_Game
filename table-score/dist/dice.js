import {minCount} from './dice-rules.js?v=1.15.0';

const faces = [1, 2, 3, 4, 5, 6];
const patterns = [[], [4], [0,8], [0,4,8], [0,2,6,8], [0,2,4,6,8], [0,2,3,5,6,8]];

export function die(face) {
  const pips = patterns[face].map(i =>
    `<circle cx="${6 + i % 3 * 8}" cy="${6 + Math.floor(i / 3) * 8}" r="${face === 1 ? 4.5 : 2.65}"/>`
  ).join('');
  return `<svg class="dice-cube" role="img" aria-label="${face} 点" data-face="${face}" viewBox="0 0 28 28">${pips}</svg>`;
}

export function diceCapacity() {
  return `<fieldset class="dice-capacity"><legend>游玩人数 <small>含房主</small></legend>
    <div><button type="button" aria-label="减少人数" data-step="-1">−</button>
      <select name="capacity" aria-label="游玩人数">${Array.from({length:9}, (_, i) =>
        `<option value="${i + 2}" ${i === 2 ? 'selected' : ''}>${i + 2} 人</option>`).join('')}</select>
      <button type="button" aria-label="增加人数" data-step="1">+</button></div>
  </fieldset>`;
}

export function diceRules(players) {
  const first = players ? `首叫至少 ${players + 1} 个，叫 1 点可从 ${players} 个起。`
    : '首叫至少比人数多 1 个，叫 1 点可从人数起叫。';
  return `<li><b>看骰</b>每人摇出 5 颗骰子，只有自己能看。首局房主先叫，之后输家先叫。</li>
    <li><b>叫骰</b>猜全桌至少有几个相同点数。${first}下家要加数量，或保持数量、加点数。</li>
    <li><b>万能点</b>1 点可以当任意点。一旦叫过 1 点，本局的 1 就只算 1。</li>
    <li><b>开骰</b>不信上家就开骰。数量够，开骰的人输。数量不够，上家输。</li>`;
}

function bidText(bid) {
  return `${bid.count} 个 ${bid.face} 点`;
}

function resultBoard(game, room, esc) {
  const last = game.bids.at(-1);
  const {challenger, actual, loser} = game.result;
  const rows = game.hands.map(({name, dice}) => {
    const match = value => value === last.face || game.wild && value === 1;
    return `<li><span>${esc(name)}${name === room.name ? '（我）' : ''}</span>
      <div>${dice.map(value => `<span class="${match(value) ? 'dice-hit' : ''}">${die(value)}</span>`).join('')}</div>
      <b>${dice.filter(match).length} 个</b></li>`;
  }).join('');
  return `<section class="dice-result">
    <div class="dice-verdict" role="status">
      <p>${esc(last.name)} 叫了 ${bidText(last)}，${esc(challenger)} 开骰</p>
      <h2>${esc(loser)} 输了</h2>
      <p>全桌有 <b>${actual} 个 ${last.face} 点</b>${game.wild ? '（含 1 点）' : ''}，${actual >= last.count ? '叫骰成立' : '数量不足'}。</p>
    </div>
    <ul class="dice-hands">${rows}</ul>
    ${room.host ? '<button class="k-primary" data-act="next">再来一局</button>' : '<p>等待房主开始下一局</p>'}
    <p>下一局由 ${esc(loser)} 先叫</p>
  </section>`;
}

function turnBoard(game, room, esc) {
  const last = game.bids.at(-1);
  const mine = room.name === game.turn;
  const full = last?.count === game.capacity * 5 && last.face === 6;
  const faceButtons = faces.map(n => `<button data-pick="${n}" aria-label="选择 ${n} 点"
    ${minCount(game.capacity,game.bids,n) > game.capacity * 5 ? 'disabled' : ''}>${die(n)}</button>`).join('');
  return `<section class="dice-play">
    <div class="dice-call" role="status">
      <h2>${mine ? '轮到你了' : '轮到 ' + esc(game.turn) + ' 叫骰'}</h2>
      ${last ? `<p>${esc(last.name)} 叫了 <b>${bidText(last)}</b>${die(last.face)}</p>`
        : '<p>本局还没有人叫骰</p>'}
    </div>
    <button type="button" class="dice-cup" aria-expanded="false">
      <span class="dice-row"></span><span class="dice-peek"></span>
    </button>
    ${mine ? `${full ? '<p>已叫到最大数量和点数，请开骰。</p>' : `
      <div class="dice-count"><b>数量</b>
        <button data-change="-1" aria-label="减少数量">−</button><output></output>
        <button data-change="1" aria-label="增加数量">+</button>
      </div>
      <div class="dice-faces" role="group" aria-label="叫骰点数">${faceButtons}</div>
      <p class="dice-hint"></p>`}
      <div class="dice-actions">
        ${last ? '<button class="dice-challenge" data-act="challenge">开骰</button>' : ''}
        ${full ? '' : '<button class="k-primary" data-act="bid"></button>'}
      </div>` : '<p class="dice-wait">等上家叫完，你可以加叫或开骰。</p>'}
  </section>`;
}

export function renderDice(body, game, room, names, esc) {
  const {round, capacity, wild, bids, turn} = game;
  const ended = game.phase === 'result';
  const last = bids.at(-1);
  const history = bids.slice().reverse().map(bid =>
    `<li><span>${esc(bid.name)}</span><b>${bidText(bid)}</b>${die(bid.face)}</li>`).join('');
  body.innerHTML = `<section class="dice-table">
    <header><strong>第 ${round} 局 · 共 ${capacity * 5} 颗</strong>
      <span class="${wild ? 'dice-wild' : ''}">${wild ? '1 点万能' : '1 点只算 1'}</span>
    </header>
    ${ended ? resultBoard(game, room, esc) : turnBoard(game, room, esc)}
    <aside>
      ${ended ? '' : `<h2>叫骰顺序</h2>
        <ol class="dice-order">${names.map(name =>
          `<li ${name === turn ? 'aria-current="step"' : ''}>${esc(name)}${name === room.name ? '（我）' : ''}</li>`).join('')}</ol>`}
      <h2>叫骰记录</h2>
      ${history ? `<ol class="dice-history">${history}</ol>` : '<p>首局房主先叫，之后输家先叫。</p>'}
      <details><summary>玩法说明</summary><ol class="dice-rules">${diceRules(capacity)}</ol></details>
      ${room.host ? '<button data-act="reset">返回大厅</button>' : ''}
    </aside>
  </section>`;
  const cup = body.querySelector('.dice-cup');
  function showHand(visible) {
    if (!cup) return;
    cup.setAttribute('aria-expanded', visible);
    cup.querySelector('.dice-row').innerHTML = visible ? game.hand.map(die).join('')
      : '<i aria-hidden="true"></i>'.repeat(5);
    cup.querySelector('.dice-peek').textContent = visible ? '收起骰子' : '查看我的骰子';
  }
  if (cup) {
    showHand(false);
    cup.onclick = () => showHand(cup.getAttribute('aria-expanded') !== 'true');
  }

  const controls = body.querySelector('.dice-count');
  let face = last && last.face < 6 ? last.face + 1 : 2;
  const minimum = () => minCount(capacity, bids, face);
  let count = minimum();
  function updateBid() {
    controls.querySelector('output').textContent = count + ' 个';
    controls.querySelector('[data-change="-1"]').disabled = count <= minimum();
    controls.querySelector('[data-change="1"]').disabled = count >= capacity * 5;
    for (const button of body.querySelectorAll('[data-pick]')) {
      button.setAttribute('aria-pressed', Number(button.dataset.pick) === face);
    }
    body.querySelector('.dice-hint').textContent = face === 1 && wild
      ? '叫 1 点后，本局的 1 不再万能。' : `${face} 点至少叫 ${minimum()} 个`;
    body.querySelector('[data-act="bid"]').textContent = '叫 ' + bidText({count,face});
  }
  if (controls) {
    controls.onclick = event => {
      const step = event.target.closest('[data-change]');
      if (!step) return;
      count += Number(step.dataset.change);
      updateBid();
    };
    body.querySelector('.dice-faces').onclick = event => {
      const button = event.target.closest('[data-pick]');
      if (!button) return;
      const atMin = count === minimum();
      face = Number(button.dataset.pick);
      count = atMin ? minimum() : Math.max(count, minimum());
      updateBid();
    };
    updateBid();
  }
  return {hide:() => showHand(false), bid:() => ({count,face})};
}
