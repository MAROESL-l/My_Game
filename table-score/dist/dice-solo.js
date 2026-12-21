import {die} from './dice.js?v=1.16.0';

const key = 'tongzhuo.dice.cup.v1';

function restoreHand() {
  try {
    const hand = JSON.parse(sessionStorage.getItem(key));
    if (Array.isArray(hand) && hand.length === 5 &&
      hand.every(value => Number.isInteger(value) && value >= 1 && value <= 6)) return hand;
  } catch { /* The cup also works without browser storage. */ }
}

export function renderSoloDice(root) {
  const phone = matchMedia('(max-width:720px), (orientation:landscape) and (max-height:535px) and (max-width:960px)');
  const theme = document.querySelector('meta[name="theme-color"]');
  const previousColor = theme.content;
  function updateTheme() {
    document.documentElement.classList.toggle('solo-mobile', phone.matches);
    theme.content = phone.matches ? '#173879' : previousColor;
  }
  updateTheme();
  phone.addEventListener('change', updateTheme);
  root.innerHTML = `<section class="identity dice dice-solo" aria-label="单人骰盅">
    <header><h1>大话骰</h1><span>单人骰盅</span></header>
    <button class="solo-tray" aria-expanded="false">
      <span class="solo-felt">
        <img src="./art/dice-cup.svg" alt="" draggable="false">
        <span class="solo-hand"></span>
      </span>
      <span class="solo-peek"></span>
    </button>
    <button class="k-primary solo-roll">摇骰子</button>
  </section>`;
  const tray = root.querySelector('.solo-tray');
  const hand = tray.querySelector('.solo-hand');
  const label = tray.querySelector('.solo-peek');
  const roll = root.querySelector('.solo-roll');
  let dice = restoreHand();
  let timer;

  function cover() {
    clearTimeout(timer);
    tray.classList.remove('shaking');
    tray.classList.toggle('empty', !dice);
    tray.setAttribute('aria-expanded', 'false');
    hand.replaceChildren();
    label.textContent = dice ? '点击骰盅查看' : '点击摇动 5 颗骰子';
    roll.textContent = dice ? '再摇一次' : '摇骰子';
    roll.disabled = tray.disabled = false;
  }
  function shake() {
    if (roll.disabled) return;
    dice = Array.from({length:5}, () => 1 + Math.floor(Math.random() * 6));
    try { sessionStorage.setItem(key, JSON.stringify(dice)); } catch { /* Keep the hand in memory. */ }
    cover();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    roll.disabled = tray.disabled = true;
    label.textContent = '摇骰中…';
    tray.classList.add('shaking');
    timer = setTimeout(cover, 620);
  }
  tray.onclick = () => {
    if (!dice) return shake();
    if (tray.getAttribute('aria-expanded') === 'true') return cover();
    hand.innerHTML = dice.map(die).join('');
    tray.setAttribute('aria-expanded', 'true');
    label.textContent = '点击收起骰子';
  };
  roll.onclick = shake;
  cover();
  document.addEventListener('visibilitychange', cover);
  window.addEventListener('pagehide', cover);
  return () => {
    cover();
    phone.removeEventListener('change', updateTheme);
    document.documentElement.classList.remove('solo-mobile');
    theme.content = previousColor;
    document.removeEventListener('visibilitychange', cover);
    window.removeEventListener('pagehide', cover);
  };
}
