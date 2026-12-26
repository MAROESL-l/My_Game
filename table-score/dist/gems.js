import { GOLD, createGame, readGame, playerName, defaultPay, play } from './gems-engine.js?v=1.22.0';
import { chooseMove } from './gems-ai.js?v=1.22.0';
import * as ui from './gems-views.js?v=1.22.0';
import { bestScore } from './arcade.js?v=1.13.2';

const key = 'tongzhuo.gems.game.v3';
const previousKey = 'tongzhuo.gems.game.v2';

export function renderGems(root,pageTop,title) {
  let game, snapshot, timer, canSave = true;
  let selected = [], amounts, card, tier, pay;
  const toolbar = document.createElement('div');
  toolbar.className = 'jg-toolbar';
  toolbar.innerHTML = ui.toolbar(title);
  pageTop.append(toolbar);
  root.innerHTML = `<section class="jg" aria-label="星辉工坊">
    <section class="jg-scorebox">
      <div class="jg-scores"></div>
      <div class="jg-status" role="status"></div>
    </section>
    <section class="jg-board" aria-label="公共宝石库和首饰图纸">
      <div class="jg-supply"></div><div class="jg-designs"></div>
    </section>
    <section class="jg-bag"></section>
    <section class="jg-exhibitions"></section>
    <dialog aria-labelledby="jg-title"></dialog>
    ${ui.instructions()}
  </section>`;
  const view = root.querySelector('.jg');
  const find = selector => view.querySelector(selector);
  const dialog = find('dialog');
  const rules = find('#jg-rules');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const thinking = () => game.count === 1 && game.turn === 1 && !game.finished;
  const seat = () => game.count === 1 ? 0 : game.turn;
  const hand = () => game.players[seat()];
  const locked = () => game.phase !== 'action' || thinking();

  function read(storageKey = key) {
    try { return localStorage.getItem(storageKey); }
    catch { canSave = false; return null; }
  }
  function restore(raw) {
    snapshot = raw;
    const saved = raw === null ? readGame(read(previousKey),true) : readGame(raw);
    game = saved || createGame();
    if (raw === null || !saved) save();
  }
  function save() {
    if (!canSave) return;
    try {
      snapshot = JSON.stringify(game);
      localStorage.setItem(key, snapshot);
      if (game.finished) {
        const high = Math.max(...game.players.slice(0,game.count).map(p => p.score));
        if (high > bestScore('gems.workshop')) localStorage.setItem('tongzhuo.gems.workshop.best.v1',String(high));
      }
    } catch { canSave = false; }
  }
  // 不让旧标签页的延迟行动覆盖其他页面上的进度。
  function refresh() {
    if (!canSave) return false;
    const raw = read();
    if (!canSave || raw === snapshot) return false;
    restore(raw);
    paint('已同步其他页面的进度');
    return true;
  }
  function onStorage(event) {
    if (event.key === key || event.key === null) refresh();
  }
  function schedule() {
    clearTimeout(timer);
    if (thinking() && !dialog.open && !rules.open && !document.hidden) {
      timer = setTimeout(() => move(chooseMove(game)), game.phase==='action' ? 900 : 620);
    }
  }
  function showRules() {
    clearTimeout(timer);
    rules.showModal();
    rules.querySelector('.jg-guide').scrollTop = 0;
  }
  function show(html, keepPosition = false) {
    clearTimeout(timer);
    const scroll = keepPosition ? dialog.scrollTop : 0;
    dialog.innerHTML = `<button class="jg-close" data-close aria-label="关闭">${ui.icon('close')}</button>${html}`;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = scroll;
  }
  function phaseDialog() {
    if (thinking()) return;
    if (game.phase === 'return') show(ui.returnDetail(hand(),amounts));
    if (game.phase === 'show') show(ui.showChoice(game,hand()));
    if (game.finished) show(ui.results(game));
  }
  function updateBank() {
    find('.jg-supply').innerHTML = ui.bank(game,selected,locked());
  }
  function paint(last) {
    rules.close();
    dialog.close();
    selected = [];
    card = tier = pay = null;
    amounts = game.bank.map(()=>0);
    find('.jg-scores').innerHTML = ui.scores(game);
    updateBank();
    find('.jg-designs').innerHTML = ui.market(game,hand(),locked());
    find('.jg-bag').innerHTML = ui.workshop(game,seat(),locked());
    find('.jg-exhibitions').innerHTML = ui.exhibitions(game,hand());
    const status = find('.jg-status');
    const caption = {finished:'查看结算', return:'继续归还宝石', show:'选择是否参展'};
    const speaker = thinking() ? '电脑思考中' : `轮到${playerName(game.count,game.turn)}`;
    status.innerHTML = !thinking() && caption[game.phase]
      ? `<button data-continue>${caption[game.phase]}${ui.icon('next')}</button>` : `<b>${speaker}</b><span></span>`;
    if (status.querySelector('span')) {
      const prompt = game.round === 1 && game.turn === game.first ? '先选宝石，或点图纸预留' : '已继续上次对局';
      status.querySelector('span').textContent = canSave ? last || prompt : '本局仅在当前页面保留';
    }
    phaseDialog();
    schedule();
  }
  function move(action) {
    if (refresh()) return;
    const before = game;
    const next = play(before,action);
    if (next === before) return;
    game = next;
    save();
    paint(ui.describe(before,action,next));
    if (reduced.matches || game.finished) return;
    const slot = before.market.findIndex(c => c && c.id === action.id);
    const fresh = game.market[slot];
    if (fresh) {
      find(`[data-card="${fresh.id}"]`)?.animate(
        [{scale:'.86',opacity:.45},{scale:'1.03',offset:.7},{scale:'1',opacity:1}],{duration:300});
    }
    if (game.players[before.turn].score !== before.players[before.turn].score) {
      find(`[data-seat="${before.turn}"] .jg-total`).animate([{scale:1},{scale:1.28},{scale:1}],{duration:430});
    }
  }
  function selectGem(i) {
    if (selected.length === 1 && selected[0] === i && game.bank[i] >= 4) selected.push(i);
    else if (selected.includes(i)) selected = selected.filter(c=>c !== i);
    else selected.push(i);
    updateBank();
    find(`[data-gem="${i}"]`).focus({preventScroll:true});
  }
  function start(count,first) {
    if (refresh()) return;
    if (first === -1) first = Math.floor(Math.random()*Math.max(2,count));
    game = createGame(count,Math.random,first);
    save();
    paint();
    window.scrollTo(0,0);
  }
  toolbar.onclick = event => {
    if (event.target.closest('[data-rules]')) showRules();
    if (event.target.closest('[data-new]')) show(ui.setup(game));
  };
  dialog.onchange = event => {
    if (event.target.name === 'mode') find('[data-first]').innerHTML = ui.seats(+event.target.value,0);
  };
  function adjust(data) {
    const i = Number(data.plus ?? data.minus);
    const delta = 'plus' in data ? 1 : -1;
    if (game.phase === 'return') {
      amounts[i] += delta;
      show(ui.returnDetail(hand(),amounts),true);
    } else {
      pay[i] += delta;
      pay[GOLD] -= delta;
      show(ui.cardDetail(game,hand(),card,pay),true);
    }
    find(`[data-${delta>0?'plus':'minus'}="${i}"]`)?.focus({preventScroll:true});
  }
  view.onclick = event => {
    if (event.target === dialog || event.target === rules) {
      const {left,right,top,bottom} = event.target.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) event.target.close();
      return;
    }
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const d = button.dataset;
    if ('close' in d) return button.closest('dialog').close();
    if ('rules' in d) return showRules();
    if ('start' in d) return start(+find('input:checked').value,+find('[data-first]').value);
    if ('replay' in d) return start(game.count,(game.first+1)%game.players.length);
    if ('seat' in d) return show(ui.playerDetail(game,+d.seat));
    if ('show' in d) return show(ui.showDetail(hand(),game.shows.find(s=>s.id===+d.show)));
    if ('gold' in d) return show(`<h2 id="jg-title">黄金</h2><p>预留图纸时，若宝石库还有黄金，就会拿到 1 枚。每枚黄金可以代付任意一颗宝石，也计入持有上限。</p><footer><button class="jg-primary" data-close>知道了</button></footer>`);
    if ('continue' in d) return phaseDialog();
    if (thinking() || game.finished) return;
    if ('plus' in d || 'minus' in d) return adjust(d);
    if ('return' in d) return move({type:'return',amounts});
    if ('exhibit' in d) return move({type:'show',id:+d.exhibit});
    if ('skip' in d) return move({type:'skip'});
    if (locked()) return;
    if ('gem' in d) return selectGem(+d.gem);
    if ('reset' in d) { selected = []; return updateBank(); }
    if ('take' in d) return move({type:'take',colors:selected});
    if ('pass' in d) return move({type:'pass'});
    if ('hand' in d) return show(ui.handDetail(game));
    if ('card' in d) {
      card = [...game.market,...hand().reserved].find(c => c?.id === +d.card);
      pay = defaultPay(hand(),card);
      return show(ui.cardDetail(game,hand(),card,pay));
    }
    if ('tier' in d) {
      tier = +d.tier;
      card = null;
      return show(ui.blind(game,hand(),tier));
    }
    if ('reserve' in d) return move(card ? {type:'reserve',id:card.id} : {type:'reserve',tier});
    if ('craft' in d) return move({type:'craft',id:card.id,pay});
  };
  dialog.onclose = schedule;
  rules.onclose = schedule;
  document.addEventListener('visibilitychange',schedule);
  window.addEventListener('storage',onStorage);
  restore(read());
  paint();
  return () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange',schedule);
    window.removeEventListener('storage',onStorage);
    dialog.onclose = null;
    rules.onclose = null;
    rules.close();
    dialog.close();
    toolbar.remove();
  };
}
