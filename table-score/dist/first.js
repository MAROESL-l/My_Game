import { candyPiece, candyOrbit, tableArt } from './candy.js?v=1.10.5';

const MIN_PLAYERS = 2;
const QUICK_PLAYERS = 10;
const MAX_PLAYERS = 100;
// Absolute beats keep the spotlight and the moving candies on the same clock.
const DRAW_BEATS = [150, 280, 385, 475, 555, 635, 725, 835, 970, 1140, 1360];
const REVEAL_AT = 1640;
const LANDING_TIME = 460;

function candyIcon(index) {
  return candyPiece(index, 'fp-candy');
}

function randomIndex(count) {
  const bound = Math.floor(0x100000000 / count) * count;
  const sample = new Uint32Array(1);
  do { crypto.getRandomValues(sample); } while (sample[0] >= bound);
  return sample[0] % count;
}

function makePlayers(count) {
  return Array.from({length:count}, (_, i) => '玩家' + (i + 1));
}

function savedCount(state) {
  const count = state.count || state.players?.length || 4;
  return Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, count));
}

function sugarBurst() {
  const colors = ['#ffe088', '#ff9ab5', '#fff7dc', '#75eadc', '#d3acff'];
  return Array.from({length:20}, (_, i) => {
    const angle = i * Math.PI / 10;
    const reach = 82 + Math.random() * 42;
    return `<i style="--x:${Math.cos(angle) * reach}%;--y:${Math.sin(angle) * reach}%;
      --spin:${120 + i * 27}deg;color:${colors[i % colors.length]}"></i>`;
  }).join('');
}

function centerStaticWinner(roster) {
  const winner = roster.querySelector('.is-winner');
  if (winner && roster.scrollHeight > roster.clientHeight) {
    roster.scrollTop = winner.offsetTop - (roster.clientHeight - winner.offsetHeight) / 2;
  }
}

function animateRoster(roster, announcement, reducedMotion, tick) {
  const balls = Array.from(roster.children, element => {
    const direction = Math.random() * 2 * Math.PI;
    const speed = 50 + Math.random() * 25;
    const phase = Math.random() * 2 * Math.PI;
    element.style.setProperty('--sway-delay', `${-phase}s`);
    element.style.setProperty('--sway-duration', `${2.5 + Math.random() * 2}s`);
    return {
      element, x:0, y:0, vx:Math.cos(direction) * speed, vy:Math.sin(direction) * speed, squash:0,
      cruiseSpeed:speed, phase, bend:direction, rhythm:1.05 + Math.random() * .65
    };
  });
  if (!balls.length) return;

  let width = 0;
  let height = 0;
  let radius = 0;
  let shrink = 0;
  let prize;
  let lastTime;
  let nextTwirl = 1.6;
  let lastTwirl;

  function fit(nextWidth, nextHeight) {
    width = nextWidth;
    height = nextHeight;
    const columns = Math.min(balls.length, Math.max(1, Math.round(Math.sqrt(balls.length * width / height))));
    const rows = Math.ceil(balls.length / columns);
    radius = Math.min(55, .42 * Math.min(width / columns, height / rows));
    const stepX = Math.min(width / columns, 4.2 * radius);
    const stepY = Math.min(height / rows, 4.2 * radius);
    roster.style.setProperty('--ball-size', `${2 * radius}px`);

    balls.forEach((ball, index) => {
      const row = Math.floor(index / columns);
      const rowSize = Math.min(columns, balls.length - row * columns);
      // Stagger the starting positions within each cell without overlapping.
      ball.x = width / 2 + (index % columns - (rowSize - 1) / 2) * stepX + Math.cos(ball.bend) * (stepX - 2 * radius) * .4;
      ball.y = height / 2 + (row - (rows - 1) / 2) * stepY + Math.sin(ball.bend) * (stepY - 2 * radius) * .4;
    });
  }

  function drift(ball, dt, recovery) {
    // Two slow waves steer the current velocity, including any bounce, without frame-by-frame noise.
    ball.phase += dt * ball.rhythm;
    const turn = 1.15 * Math.sin(.78 * ball.phase + ball.bend) + .8 * Math.sin(1.7 * ball.phase);
    const heading = Math.atan2(ball.vy, ball.vx) + turn * dt;
    const target = ball.cruiseSpeed * (1 + .46 * Math.sin(ball.phase));
    const speed = Math.min(120, target + (Math.hypot(ball.vx, ball.vy) - target) * recovery);
    ball.vx = Math.cos(heading) * speed;
    ball.vy = Math.sin(heading) * speed;
  }

  function twirl(dt) {
    nextTwirl -= dt;
    if (nextTwirl > 0) return;
    nextTwirl = 2.4 + Math.random() * 2.6;
    const candidates = balls.filter(ball => ball !== lastTwirl &&
      !ball.element.matches(':hover, :focus-visible, .is-inspected'));
    if (!candidates.length) return;
    lastTwirl = candidates[Math.floor(Math.random() * candidates.length)];
    lastTwirl.element.style.setProperty('--spin-direction', lastTwirl.vx < 0 ? -1 : 1);
    lastTwirl.element.classList.add('is-twirling');
  }

  function layoutPrize(winner) {
    const size = Math.min(196, width * .44, height * .5);
    const y = (height - announcement.offsetHeight) / 2;
    const ribbon = {
      y:height / 2 + size * .48,
      radius:announcement.offsetHeight / 2,
      halfWidth:Math.max(0, (announcement.offsetWidth - announcement.offsetHeight) / 2)
    };
    roster.parentElement.style.setProperty('--prize-size', `${size}px`);
    roster.parentElement.style.setProperty('--prize-y', `${y}px`);
    roster.style.setProperty('--prize-scale', size / (2 * radius));
    return {size, y, ribbon, fromX:winner.x, fromY:winner.y};
  }

  function bounceAtEdge(ball, radius) {
    if (ball.x <= radius || ball.x >= width - radius) {
      ball.x = Math.max(radius, Math.min(width - radius, ball.x));
      if ((ball.x === radius && ball.vx < 0) || (ball.x === width - radius && ball.vx > 0)) {
        ball.vx *= -1;
        ball.squash = -.14;
      }
    }
    if (ball.y <= radius || ball.y >= height - radius) {
      ball.y = Math.max(radius, Math.min(height - radius, ball.y));
      if ((ball.y === radius && ball.vy < 0) || (ball.y === height - radius && ball.vy > 0)) {
        ball.vy *= -1;
        ball.squash = .14;
      }
    }
  }

  function collide(ball, other, minDistance, fixed = false) {
    const dx = other.x - ball.x;
    const dy = other.y - ball.y;
    const distanceSquared = dx * dx + dy * dy;
    if (distanceSquared >= minDistance * minDistance) return;

    const distance = Math.sqrt(distanceSquared);
    const nx = distance ? dx / distance : 1;
    const ny = distance ? dy / distance : 0;
    const shift = (minDistance - distance) / (fixed ? 1 : 2);
    ball.x -= nx * shift;
    ball.y -= ny * shift;
    if (fixed) {
      const speed = ball.vx * nx + ball.vy * ny;
      if (speed > 0) {
        ball.vx -= 2 * speed * nx;
        ball.vy -= 2 * speed * ny;
      }
      return;
    }
    other.x += nx * shift;
    other.y += ny * shift;

    const approach = (ball.vx - other.vx) * nx + (ball.vy - other.vy) * ny;
    if (approach <= 0) return;
    ball.vx -= approach * nx;
    ball.vy -= approach * ny;
    other.vx += approach * nx;
    other.vy += approach * ny;
    ball.squash = other.squash = .1 * (ny * ny - nx * nx);
  }

  function frame(now) {
    if (!roster.isConnected) return;
    const dt = lastTime === undefined ? 0 : Math.max(0, Math.min((now - lastTime) / 1000, .025));
    lastTime = now;
    const moving = !reducedMotion.matches;
    if (moving !== roster.classList.contains('is-moving')) {
      roster.classList.toggle('is-moving', moving);
      roster.style.removeProperty('--ball-size');
      roster.scrollTop = 0;
      if (!moving) {
        roster.classList.remove('is-animated');
        lastTwirl?.element.classList.remove('is-twirling');
        balls.forEach(ball => ball.element.style.removeProperty('transform'));
        centerStaticWinner(roster);
      }
      width = 0;
    }
    const {pace, winnerIndex, focus} = tick(now);
    if (moving) {
      const nextWidth = roster.clientWidth;
      const nextHeight = roster.clientHeight;
      if (nextWidth > 0 && nextHeight > 0 && (nextWidth !== width || nextHeight !== height)) {
        fit(nextWidth, nextHeight);
        prize = null;
      }
      const winner = balls[winnerIndex];
      // Let the other candies grow back gradually when drawing again.
      shrink = winner ? focus : Math.max(0, shrink - dt * 5);
      const size = radius * (1 - .28 * shrink);
      if (winner) {
        prize ??= layoutPrize(winner);
        // A short arc and a small overshoot, settling exactly on the final frame.
        const t = 1 - focus;
        const offset = t * t * (1.9 * t - .9);
        winner.x = width / 2 + (prize.fromX - width / 2) * offset;
        const lift = prize.size * .34 * t * Math.sin(Math.PI * focus);
        winner.y = prize.y + (prize.fromY - prize.y) * offset - lift;
        winner.squash = 0;
      } else prize = null;
      const drawing = roster.classList.contains('is-drawing');
      if (!drawing && !winner) twirl(dt);
      // Slow the background when many small candies share the table.
      const driftTime = dt * Math.min(1, pace) * Math.min(1, Math.sqrt(radius / 44));
      const travelTime = driftTime + dt * Math.max(0, pace - 1);
      const speedRecovery = Math.exp(-driftTime * 3);
      const squashRecovery = Math.exp(-dt * 15);
      for (const ball of balls) {
        if (ball === winner) continue;
        if (!drawing) drift(ball, driftTime, speedRecovery);
        ball.squash *= squashRecovery;
        ball.x += ball.vx * travelTime;
        ball.y += ball.vy * travelTime;
        bounceAtEdge(ball, size);
      }
      for (let i = 0; i < balls.length; i++) {
        if (balls[i] === winner) continue;
        for (let j = i + 1; j < balls.length; j++) {
          if (balls[j] !== winner) collide(balls[i], balls[j], 2 * size);
        }
      }
      for (const ball of balls) {
        if (winner && ball !== winner) {
          collide(ball, winner, (prize.size * .6 + size) * focus, true);
          // Test against the nearest point along the ribbon's horizontal axis.
          const {ribbon} = prize;
          ribbon.x = Math.max(width / 2 - ribbon.halfWidth, Math.min(width / 2 + ribbon.halfWidth, ball.x));
          collide(ball, ribbon, (ribbon.radius + size) * focus, true);
        }
        if (ball !== winner) bounceAtEdge(ball, size);
        const squash = Math.abs(ball.squash) < .002 ? 0 : ball.squash;
        ball.element.style.transform = `translate3d(${ball.x - radius}px,${ball.y - radius}px,0) scale(${1 + squash},${1 - squash})`;
      }
    }
    requestAnimationFrame(frame);
  }

  roster.addEventListener('animationend', event => {
    if (event.animationName === 'fp-twirl') event.target.closest('li').classList.remove('is-twirling');
  });
  frame(performance.now());
}

export function renderFirstSettings(root, ctx) {
  const count = savedCount(ctx.data.firstPlayer || {});
  const view = document.createElement('section');
  view.className = 'fp-page';
  view.innerHTML = `
    <section class="fp-card">
      <header class="fp-count-heading">
        <div><h1 id="fp-count-title">选择人数</h1><p>抽到谁，谁先手</p></div>
        <div class="fp-machine">${tableArt('machine')}${candyOrbit(1, 3)}</div>
      </header>
      <div class="fp-counts" role="group" aria-labelledby="fp-count-title">
        ${Array.from({length:QUICK_PLAYERS - MIN_PLAYERS + 1}, (_, i) => {
          const n = MIN_PLAYERS + i;
          return `<button type="button" data-count="${n}" aria-label="${n} 人" style="--slot:${i}">${candyIcon(i)}${n}</button>`;
        }).join('')}
        <form class="fp-custom-count">
          <input id="fp-custom-count" type="number" inputmode="numeric" enterkeyhint="go"
            min="${MIN_PLAYERS}" max="${MAX_PLAYERS}" step="1" required
            aria-label="自定义人数，${MIN_PLAYERS} 到 ${MAX_PLAYERS} 人，输入后按回车"
            placeholder="自定义">
        </form>
      </div>
    </section>
`;
  root.replaceChildren(view);
  const custom = view.querySelector('#fp-custom-count');
  if (count > QUICK_PLAYERS) custom.value = count;
  view.querySelector(`[data-count="${count}"]`)?.classList.add('is-last-count');

  function openDraw(playerCount) {
    ctx.data.firstPlayer = {count:playerCount, players:makePlayers(playerCount), winner:''};
    ctx.persist();
    ctx.openFirstDraw();
  }

  custom.form.addEventListener('submit', event => {
    event.preventDefault();
    if (custom.validity.valid) openDraw(custom.valueAsNumber);
  });
  view.querySelector('.fp-counts').addEventListener('click', event => {
    const button = event.target.closest('[data-count]');
    if (button) openDraw(Number(button.dataset.count));
  });
}

export function renderFirst(root, ctx, game) {
  const owner = game || ctx.data;
  const state = owner.firstPlayer ??= {};
  const count = savedCount(state);
  const players = game?.players || (state.players?.length === count ? state.players : makePlayers(count));
  let winnerIndex = players.indexOf(state.winner);
  let startedAt;
  let active;

  const view = document.createElement('section');
  view.className = 'fp-page';
  view.innerHTML = `
    <section class="fp-result" aria-label="抽签台">
      <output class="fp-inspected" hidden></output>
      <div class="fp-stage">
        <ol class="fp-roster" aria-label="参与抽签的玩家"></ol>
        <div class="fp-burst" aria-hidden="true">${sugarBurst()}</div>
        <div class="fp-announcement" role="status"></div>
      </div>
      <button type="button" class="fp-draw" data-action="draw"></button>
    </section>`;
  root.replaceChildren(view);

  const roster = view.querySelector('.fp-roster');
  const drawButton = view.querySelector('.fp-draw');
  const announcement = view.querySelector('.fp-announcement');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const balls = players.map((name, index) => {
    const ball = document.createElement('li');
    const label = document.createElement('span');
    const playerNumber = '玩家' + (index + 1);
    label.textContent = playerNumber;
    label.setAttribute('aria-hidden', 'true');
    ball.tabIndex = 0;
    ball.setAttribute('aria-label', name === playerNumber ? playerNumber : playerNumber + '，' + name);
    ball.innerHTML = candyIcon(index);
    ball.append(label);
    return ball;
  });
  roster.replaceChildren(...balls);

  const inspected = view.querySelector('.fp-inspected');
  let selectedCandy;
  function inspectCandy(candy) {
    selectedCandy?.classList.remove('is-inspected');
    selectedCandy = candy;
    selectedCandy?.classList.add('is-inspected');
    inspected.textContent = candy?.getAttribute('aria-label') || '';
    inspected.hidden = !candy;
  }

  view.addEventListener('pointerup', event => {
    if (startedAt !== undefined || !event.isPrimary || event.pointerType === 'mouse') return;
    const candy = event.target.closest('.fp-roster li');
    inspectCandy(candy === selectedCandy ? null : candy);
  });

  function updateResult(drawing = false) {
    const winner = drawing ? undefined : balls[winnerIndex];
    balls.forEach(ball => ball.classList.toggle('is-winner', ball === winner));
    roster.classList.toggle('is-drawing', drawing);
    roster.classList.toggle('has-result', Boolean(winner));
    drawButton.textContent = drawing ? '正在抽取' : winner ? '重新抽取' : '抽取先手';
    drawButton.disabled = startedAt !== undefined || !players.length;
    announcement.textContent = winner ? '先手 · ' + players[winnerIndex] : '';
    if (winner && reducedMotion.matches) centerStaticWinner(roster);
  }

  function draw() {
    if (drawButton.disabled) return;
    inspectCandy(null);
    winnerIndex = randomIndex(players.length);
    state.winner = players[winnerIndex];
    ctx.persist();
    if (!reducedMotion.matches) startedAt = performance.now();
    roster.classList.toggle('is-animated', startedAt !== undefined);
    updateResult(startedAt !== undefined);
  }

  function tick(now) {
    const elapsed = startedAt === undefined || reducedMotion.matches ? Infinity : Math.max(0, now - startedAt);
    if (elapsed < REVEAL_AT) {
      // Count backwards from the saved result so the last beat always lands on it.
      const beat = DRAW_BEATS.findLastIndex(time => time <= elapsed);
      const remaining = DRAW_BEATS.length - 1 - beat;
      const next = beat < 0 ? null : balls.at((winnerIndex - remaining) % balls.length);
      if (active !== next) {
        active?.classList.remove('is-active');
        active = next;
        active?.classList.add('is-active');
      }
      const pulse = Math.sin(Math.PI * elapsed / REVEAL_AT);
      return {pace:1 + 4 * pulse * pulse, winnerIndex:-1, focus:0};
    }
    if (startedAt !== undefined && !roster.classList.contains('has-result')) {
      active?.classList.remove('is-active');
      active = null;
      updateResult();
    }
    const focus = winnerIndex < 0 ? 0 : Math.min(1, (elapsed - REVEAL_AT) / LANDING_TIME);
    if (startedAt !== undefined && focus === 1) {
      startedAt = undefined;
      drawButton.disabled = false;
      if (document.activeElement === document.body) drawButton.focus({preventScroll:true});
    }
    return {pace:1 - .7 * focus, winnerIndex, focus};
  }

  drawButton.addEventListener('click', draw);
  updateResult();
  animateRoster(roster, announcement, reducedMotion, tick);
}
