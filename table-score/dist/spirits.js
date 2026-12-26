import { SPECIES, createGame, validGame, play } from './spirits-engine.js?v=1.23.0';
import { chooseMove } from './spirits-ai.js?v=1.23.0';
import * as ui from './spirits-views.js?v=1.23.0';
import { bestScore } from './arcade.js?v=1.13.2';

const gameKey = 'tongzhuo.spirits.game.v1';
const bookKey = 'tongzhuo.spirits.book.v1';

export function renderSpirits(root,pageTop,title) {
  const toolbar = document.createElement('div');
  toolbar.className = 'si-toolbar';
  toolbar.innerHTML = ui.toolbar(title);
  pageTop.append(toolbar);
  root.innerHTML = `<section class="si" aria-label="精灵岛">
    <section class="si-panel si-score" aria-label="对局进度"></section>
    <section class="si-panel si-bag" aria-label="背包和伙伴"></section>
    <section class="si-panel si-bank" aria-label="灵珠池"></section>
    <section class="si-field" aria-label="精灵栖息地"></section>
    <dialog aria-labelledby="si-title"></dialog>
  </section>`;
  const view = root.querySelector('.si');
  const find = selector=>view.querySelector(selector);
  const dialog = find('dialog');
  let game, snapshot, timer, canSave=true, picked=[], amounts, source;
  let filter=0, teamSeat=null, parentTop=0;
  const owned = new Set();
  const bot = ()=>game.count===1 && game.turn===1 && !game.finished;
  const seat = ()=>game.count===1 ? 0 : game.turn;
  const current = ()=>game.players[seat()];
  const locked = ()=>bot() || game.phase!=='action';

  function read(key) {
    try { return localStorage.getItem(key); }
    catch { canSave=false; return null; }
  }
  function parse(raw) {
    try { return JSON.parse(raw); }
    catch { return null; }
  }
  function updateBook() {
    toolbar.querySelector('[data-book] small').textContent=ui.bookCount(owned.size);
  }
  function loadBook() {
    const saved=parse(read(bookKey));
    if (Array.isArray(saved)) {
      for (const id of saved) if (Number.isInteger(id) && SPECIES[id]) owned.add(id);
    }
    updateBook();
  }
  function record(id) {
    if (owned.has(id)) return;
    loadBook();
    owned.add(id);
    updateBook();
    try { localStorage.setItem(bookKey,JSON.stringify([...owned])); }
    catch { canSave=false; }
  }
  function save() {
    if (!canSave) return;
    try {
      snapshot=JSON.stringify(game);
      localStorage.setItem(gameKey,snapshot);
      if (game.finished) {
        const best=Math.max(...game.players.slice(0,game.count).map(p=>p.score));
        if (best>bestScore('spirits')) localStorage.setItem('tongzhuo.spirits.best.v1',String(best));
      }
    } catch { canSave=false; }
  }
  function restore(raw) {
    snapshot=raw;
    const saved=parse(raw);
    if (validGame(saved)) game=saved;
    else { game=createGame(); save(); }
  }
  function refresh() {
    const raw=read(gameKey);
    if (!canSave || raw===snapshot) return false;
    restore(raw);
    paint('已同步其他页面的进度');
    return true;
  }
  function onStorage(event) {
    if (!event.key || event.key===bookKey) { owned.clear(); loadBook(); }
    if (!event.key || event.key===gameKey) refresh();
  }
  function schedule() {
    clearTimeout(timer);
    if (bot() && !dialog.open && !document.hidden) {
      timer=setTimeout(()=>move(chooseMove(game)),game.phase==='action'?1000:700);
    }
  }
  function show(html,page='',scroll=0) {
    clearTimeout(timer);
    dialog.dataset.page=page;
    dialog.innerHTML=`<button data-close class="si-x" aria-label="关闭">${ui.icon('close')}</button>${html}`;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop=scroll;
  }
  function resume() {
    if (bot()) return;
    if (game.phase==='return') show(ui.giveBack(current(),amounts));
    if (game.phase==='evolve') show(ui.evolve(current()));
    if (game.finished) show(ui.results(game));
  }
  function supply() {
    find('.si-bank').innerHTML=ui.pool(game,picked,locked());
  }
  function paint(message) {
    dialog.close();
    picked=[];
    source=null;
    amounts=game.bank.map(()=>0);
    const prompt = game.turn===game.first && game.round===1 ? '先选灵珠，或点精灵预留' : '已继续上次对局';
    find('.si-score').innerHTML=ui.scores(game,canSave?message||prompt:'仅在当前页面保留',bot());
    find('.si-field').innerHTML=ui.field(game,current(),locked());
    find('.si-bag').innerHTML=ui.bag(game,seat(),locked());
    supply();
    resume();
    schedule();
  }
  function move(action) {
    if (refresh()) return;
    const before=game;
    const next=play(game,action);
    if (next===game) return;
    const partner=next.players[before.turn].team;
    const discovered=action.type==='catch' ? partner.at(-1) : action.type==='evolve' ? partner[action.index] : null;
    if (!bot() && discovered!==null) record(discovered);
    game=next;
    save();
    paint(ui.describe(before,action));
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (action.slot!==undefined) {
        find(`[data-slot="${action.slot}"]`)?.animate([{opacity:.45,scale:.9},{opacity:1,scale:1}],{duration:320});
      }
      if (discovered!==null) {
        find(`[data-seat="${before.turn}"] .si-points`)?.animate([{scale:1},{scale:1.3},{scale:1}],{duration:410});
      }
    }
  }
  function start(count,first) {
    if (refresh()) return;
    game=createGame(count,Math.random,first<0?Math.floor(Math.random()*Math.max(count,2)):first);
    save();
    paint();
    window.scrollTo(0,0);
  }
  function select(i) {
    if (picked.length===1 && picked[0]===i && game.bank[i]>=4) picked.push(i);
    else if (picked.includes(i)) picked=picked.filter(c=>c!==i);
    else picked.push(i);
    supply();
    find(`[data-orb="${i}"]`).focus({preventScroll:true});
  }
  function list(scroll=0) {
    if (teamSeat!==null) show(ui.team(game,teamSeat),'team',scroll);
    else show(ui.book(owned,filter),'book',scroll);
  }
  toolbar.onclick = e => {
    const d=e.target.closest('button')?.dataset;
    if (!d) return;
    if ('new' in d) show(ui.setup(game));
    if ('help' in d) show(ui.rules(),'rules');
    if ('book' in d) { teamSeat=null; filter=0; list(); }
  };
  dialog.onchange = e=>{
    if (e.target.name==='mode') find('[data-first]').innerHTML=ui.seats(+e.target.value,0);
  };
  view.onclick = e=>{
    if (e.target===dialog) {
      const rect=dialog.getBoundingClientRect();
      if (e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom) dialog.close();
      return;
    }
    const button=e.target.closest('button');
    if (!button || button.disabled) return;
    const d=button.dataset;
    if ('close' in d) return dialog.close();
    if ('filter' in d) { filter=+d.filter; return list(); }
    if ('seat' in d) { teamSeat=+d.seat; return list(); }
    if ('info' in d) {
      if (dialog.dataset.page!=='info') parentTop=dialog.scrollTop;
      return show(ui.info(+d.info,owned,teamSeat!==null),'info');
    }
    if ('parent' in d) return list(parentTop);
    if ('rainbow' in d) return show(ui.rainbow());
    if ('resume' in d) return resume();
    if ('replay' in d) return start(game.count,(game.first+1)%game.players.length);
    if ('start' in d) return start(+find('[name=mode]:checked').value,+find('[data-first]').value);
    if (bot() || game.finished) return;
    if ('plus' in d || 'minus' in d) {
      const i=+(d.plus??d.minus);
      amounts[i]+='plus' in d?1:-1;
      show(ui.giveBack(current(),amounts),'',dialog.scrollTop);
      find(`[data-${'plus' in d?'plus':'minus'}="${i}"]`)?.focus({preventScroll:true});
      return;
    }
    if ('return' in d) return move({type:'return',amounts});
    if ('skip' in d) return move({type:'skip'});
    if ('evolve' in d) return move({type:'evolve',index:+d.evolve});
    if (locked()) return;
    if ('orb' in d) return select(+d.orb);
    if ('clear' in d) { picked=[]; return supply(); }
    if ('take' in d) return move({type:'take',colors:picked});
    if ('pass' in d) return move({type:'pass'});
    if ('hand' in d) return show(ui.hand(current()));
    if ('slot' in d || 'reserved' in d) {
      const held='reserved' in d;
      source=held?{hand:+d.reserved}:{slot:+d.slot};
      const id=held?current().reserved[source.hand]:game.market[source.slot];
      return show(ui.detail(game,current(),id,held));
    }
    if ('reserve' in d) return move({type:'reserve',...source});
    if ('catch' in d) return move({type:'catch',...source});
  };
  dialog.onclose=schedule;
  document.addEventListener('visibilitychange',schedule);
  window.addEventListener('storage',onStorage);
  loadBook();
  restore(read(gameKey));
  paint();
  return ()=>{
    clearTimeout(timer);
    document.removeEventListener('visibilitychange',schedule);
    window.removeEventListener('storage',onStorage);
    dialog.onclose=null;
    dialog.close();
    toolbar.remove();
  };
}
