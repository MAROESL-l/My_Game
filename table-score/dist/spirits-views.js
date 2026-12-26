import { SPECIES, TARGET, LIMIT, GOLD, MAX_RESERVED, MAX_ROUNDS, defaultPay, payment, canCatch, canEvolve, canTake, canPass, standings } from './spirits-engine.js?v=1.23.0';
import { tableArt } from './candy.js?v=1.10.5';

const labels = ['叶珠','水珠','火珠','月珠','日珠','虹珠'];
const stages = ['幼灵','成长','终阶','稀有','传说'];
const modes = ['人机对战','双人同屏','三人同屏','四人同屏'];
const sum = a => a.reduce((n,i)=>n+i,0);
const paths = {
  leaf:'M3 21 16 8M4 16C0 4 14 5 21 2 21 19 13 22 6 18M11 13l6 1M8 16l-1-6',
  book:'M12 6Q7 3 2 5v15q6-2 10 1 4-3 10-1V5Q17 3 12 6v15M5 9l4 .5M5 13l4 .5',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM8.7 8.4Q9 6 12 6t3 2.7q0 1.5-1.9 2.8Q12 12 12 14m0 3v.2',
  plus:'M12 5v14M5 12h14',close:'M6 6l12 12M6 18 18 6',next:'m9 6 6 6-6 6',arrow:'M3 12h18m-6-6 6 6-6 6',
  bag:'M6 8V6C6 0 18 0 18 6v2M4 14l-1 6q0 2 2 2h14q2 0 2-2l-1-6M4 7h16v6l-8 3-8-3ZM12 14v4',
  flag:'M4 22V3q4-2 8 0t8 0v10q-4 2-8 0t-8 0',
  orbs:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM11 16a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0ZM22 16a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0Z',
  tag:'M6 3h12v18l-6-4-6 4Z',check:'m4 12 5 5L20 6',
  spark:'M11 3q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9ZM19 2v5m-2.5-2.5h5'
};
const icon = key => `<svg aria-hidden="true" class="si-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
const art = id => `<svg aria-hidden="true" class="si-animal" viewBox="0 0 120 100"><use href="./art/spirits.svg?v=1.23.0#sp-${id}"/></svg>`;
const orb = i => `<svg class="si-orb" viewBox="0 0 48 48" role="img" aria-label="${labels[i]}"><use href="./art/spirits.svg?v=1.23.0#orb-${i}"/></svg>`;
const price = cost => `<span class="si-price">${cost.map((n,i)=>n?`<span>${orb(i)}${n}</span>`:'').join('') || '免费'}</span>`;
const priceText = cost => cost.map((n,i)=>n ? labels[i]+n+'颗' : '').filter(Boolean).join('、') || '免费';
const points = n => `<span class="si-points">${tableArt('star')}${n}</span>`;
const player = (game,i) => game.count===1 ? (i===1 ? '电脑':'你') : `玩家 ${i+1}`;
const bookCount = n => `${n}/${SPECIES.length}`;

function toolbar(title) {
  return `<img src="./art/spirits-cover.svg" alt=""><h1 aria-label="${title}">精灵岛<small>璀璨宝石</small></h1>
    <button data-book aria-haspopup="dialog">${icon('book')}图鉴 <small></small></button>
    <button data-help aria-haspopup="dialog">${icon('help')}规则</button>
    <button class="si-primary" data-new aria-haspopup="dialog">${icon('plus')}新对局</button>`;
}
function scores(game,status,bot) {
  const {players,turn,first,round,phase,finished}=game;
  const final = round===MAX_ROUNDS || players.some(p=>p.score>=TARGET);
  const resume = {finished:'查看结算',return:'归还灵珠',evolve:'选择进化'};
  return `<header><h2>${icon('flag')}第 ${round} 轮${!finished && final ? ' · 最后一轮':''}</h2>
    <span>目标 ${points(TARGET)}</span></header>
    <div class="si-seats" data-count="${players.length}">${players.map((p,i)=>`
      <button data-seat="${i}" class="si-seat ${i===turn && !finished?'active':''}" aria-label="查看${player(game,i)}的队伍，${p.score} 分">
        <span class="si-avatar si-color${i}">${art(i)}</span>
        <b>${player(game,i)}${i===first?'<small>先</small>':''}</b>${points(p.score)}
        <i><i style="width:${Math.min(100,p.score/TARGET*100)}%"></i></i>
      </button>`).join('')}</div>
    <div class="si-status" role="status">${!bot && resume[phase]
      ? `<button data-resume>${resume[phase]}${icon('next')}</button>`
      : `<b>${bot?'电脑思考中':'轮到'+player(game,turn)}</b><span>${status}</span>`}</div>`;
}
function pool(game,picked,locked) {
  const bank = game.bank, valid = canTake(game,picked);
  const needed = Math.min(3,bank.slice(0,GOLD).filter(Boolean).length);
  const hint = !needed ? '暂无灵珠，可捕捉或预留' :
    !picked.length ? `取 ${needed} 种颜色，或连点同色两次` :
    valid ? `已选 ${picked.length} 颗` :
    picked.length===1 && bank[picked[0]]>=4 ? '再点同色，或选其他颜色' : `再选 ${needed-picked.length} 种不同颜色`;
  return `<header><h2>${icon('orbs')}灵珠池</h2><span>${hint}</span></header>
    <div class="si-pool">${bank.map((n,i)=>{
      const qty = picked.filter(c=>c===i).length;
      const lockedOut = locked || !n || (valid && !qty);
      return `<button class="si-color${i}" aria-label="${labels[i]}剩余${n}颗${qty?'，已选'+qty+'颗':''}"
        ${i===GOLD?'data-rainbow':`data-orb="${i}" aria-pressed="${!!qty}" ${lockedOut?'disabled':''}`}>
        ${orb(i)}<b>${n}</b>${qty?`<em>×${qty}</em>`:''}</button>`;
    }).join('')}</div>
    <div class="si-confirm">${picked.length ? `${price(bank.map((_,i)=>picked.filter(c=>c===i).length))}<button data-clear>重选</button>`:'<span>库存 ≥ 4 才能拿同色两颗</span>'}
    ${!locked && canPass(game)?'<button data-pass class="si-primary">跳过</button>':`<button data-take class="si-primary" ${locked || !valid?'disabled':''}>确认拿取</button>`}</div>`;
}
function stock(p) {
  return `<div class="si-stock"><div><b>持有</b><small>折扣</small></div>${p.gems.map((n,i)=>`
    <div class="si-color${i}"><b>${orb(i)}${n}</b><small>${p.bonus[i]?'−'+p.bonus[i]:'—'}</small></div>`).join('')}</div>`;
}
function bag(game,seat,locked) {
  const p = game.players[seat];
  return `<header><h2>${icon('bag')}${player(game,seat)}的背包 <small>${sum(p.gems)} / ${LIMIT}</small></h2>
    <button data-hand ${!p.reserved.length || locked?'disabled':''}>${icon('tag')}预留 ${p.reserved.length}/${MAX_RESERVED}</button></header>
    ${stock(p)}
    <button class="si-partners" data-seat="${seat}"><b>伙伴 ${p.team.length}</b>
      <span>${p.team.length?p.team.slice(-5).map(art).join(''):'捕捉精灵，获得永久折扣'}</span>${icon('next')}</button>`;
}
function card(p,id,attr,locked) {
  if (id===null) return '<div class="si-empty">已离岛</div>';
  const s = SPECIES[id], due=payment(p,id), ready=canCatch(p,id);
  return `<button class="si-card si-color${s.color} stage-${s.stage} ${ready?'ready':''}" ${attr}
    aria-label="${stages[s.stage]}${s.name}，${s.points} 分，${labels[s.color]}折扣${s.bonus}，${priceText(due)}${ready?'，可捕捉':''}" ${locked?'disabled':''}>
    <span class="si-card-top">${points(s.points)}<span>${orb(s.color)}−${s.bonus}</span></span>
    <span class="si-scene">${art(id)}</span>
    <b>${s.stage>=3?`<small>${stages[s.stage]}</small>`:''}${s.name}</b>
    ${price(due)}${ready?`<i>${icon('check')}</i>`:''}
  </button>`;
}
function field(game,p,locked) {
  const {decks,market}=game;
  const group = (label,start,end,index) => `<section class="si-row si-row${index}">
    <header><h3>${label}</h3><span>${index===2?`稀有余 ${decks[2].length} · 传说余 ${decks[3].length}`:`余 ${decks[index].length} 张`}</span></header>
    <div>${market.slice(start,end).map((id,i)=>card(p,id,`data-slot="${i+start}"`,locked)).join('')}</div></section>`;
  return `<header><h2>${icon('leaf')}精灵栖息地</h2><span>${market.some(id=>canCatch(p,id))?'绿框可捕捉 · 已扣除折扣':'点精灵查看费用或预留'}</span></header>
    ${group('幼灵草地',0,4,0)}${group('成长森林',4,7,1)}${group('秘境',7,9,2)}`;
}
function hand(p) {
  return `<h2 id="si-title">预留精灵</h2><p>只有你能捕捉这些精灵。费用已扣除永久折扣。</p>
    <div class="si-held">${p.reserved.map((id,i)=>card(p,id,`data-reserved="${i}"`,false)).join('')}</div>
    <footer><button data-close>收起预留</button></footer>`;
}
function evolution(s) {
  return s.evo ? `<div class="si-upgrade">${icon('spark')}进化消耗 ${price(s.evo)} ${icon('arrow')}<b>${SPECIES[s.id+10].name}</b></div>`:'';
}
function portrait(s) {
  return `<div class="si-portrait si-color${s.color}">${art(s.id)}</div>
    <h2 id="si-title"><small>${stages[s.stage]}</small>${s.name}</h2>
    <div class="si-effect">${points(s.points)} 分 ${orb(s.color)} 永久少付 ${s.bonus} 颗</div>`;
}
function detail(game,p,id,fromHand) {
  const s=SPECIES[id], due=payment(p,id), pay=defaultPay(p,due);
  const ready=canCatch(p,id), full=p.reserved.length>=MAX_RESERVED;
  const reserve = full?'预留已满':`预留${game.bank[GOLD]?` +1 ${orb(GOLD)}`:''}`;
  return `${portrait(s)}
    <div class="si-bill">
      <div>原价${price(s.cost)}</div><div>折后价${price(due)}</div>
      <div>${ready?`实际支付${price(pay)}`:`缺少的颜色${price(due.map((n,i)=>Math.max(0,n-p.gems[i])))}`}</div>
    </div>
    ${!ready && p.gems[GOLD]?`<p>用完 ${p.gems[GOLD]} 颗虹珠后，还差 ${pay[GOLD]-p.gems[GOLD]} 颗。</p>`:''}
    ${evolution(s)}
    <footer>${fromHand?'<button data-hand>返回预留</button>':`<button data-reserve ${full?'disabled':''}>${reserve}</button>`}
    <button class="si-primary" data-catch ${ready?'':'disabled'}>捕捉精灵</button></footer>`;
}
function giveBack(p,amounts) {
  const left=sum(p.gems)-LIMIT-sum(amounts);
  return `<h2 id="si-title">归还多余灵珠</h2><p>含虹珠最多留 ${LIMIT} 颗。${left?`请再选 ${left} 颗。`:'已选好要归还的灵珠。'}</p>
    ${amounts.map((n,i)=>p.gems[i]?`<div class="si-adjust">${orb(i)}${labels[i]} × ${p.gems[i]}
      <button data-minus="${i}" aria-label="少还一颗${labels[i]}" ${n?'':'disabled'}>−</button><b>${n}</b>
      <button data-plus="${i}" aria-label="多还一颗${labels[i]}" ${left && n<p.gems[i]?'':'disabled'}>＋</button></div>`:'').join('')}
    <footer><button data-return class="si-primary" ${left?'disabled':''}>确认归还 ${sum(amounts)} 颗</button></footer>`;
}
function evolve(p) {
  return `<h2 id="si-title">${icon('spark')}伙伴进化</h2>
    <p>本回合可进化一只伙伴。下方显示实际消耗，进化不享受捕捉折扣。</p>
    <div class="si-choices">${p.team.map((id,i)=>{
      if (!canEvolve(p,i) || p.team.indexOf(id)!==i) return '';
      const s = SPECIES[id], to=SPECIES[id+10];
      return `<button data-evolve="${i}" class="si-color${s.color}">
        <span>${art(id)}${s.name}</span><span>${price(defaultPay(p,s.evo))}${icon('arrow')}<b>+${to.points-s.points} 分</b></span>
        <span>${art(to.id)}${to.name}</span></button>`;
    }).join('')}</div>
    <footer><button data-skip>本回合不进化</button></footer>`;
}
function tile(id,dim=false) {
  const s=SPECIES[id];
  return `<button data-info="${id}" class="si-tile si-color${s.color} ${dim?'unknown':''}">
    <small>#${String(id+1).padStart(2,'0')}</small>${art(id)}<b>${s.name}</b></button>`;
}
function team(game,seat) {
  const p=game.players[seat];
  return `<h2 id="si-title">${player(game,seat)}的队伍 ${points(p.score)}</h2>
    <p>${game.first===seat?'先手 · ':''}${p.team.length} 只伙伴 · 进化 ${p.evolutions} 次 · 预留 ${p.reserved.length} 张</p>${stock(p)}
    ${p.team.length?`<p>点击伙伴查看进化条件</p><div class="si-grid">${p.team.map(id=>tile(id)).join('')}</div>`:'<p>还没有伙伴，捕捉后会在这里展示。</p>'}
    <footer><button data-close>返回棋盘</button></footer>`;
}
function book(owned,filter) {
  const shown=SPECIES.filter(s=>!filter || (filter===1)===owned.has(s.id));
  return `<h2 id="si-title">${icon('book')}精灵图鉴 <small>${bookCount(owned.size)}</small></h2>
    <p>本机玩家捕捉或进化后点亮，跨局保留。点击剪影查看获取方式。</p>
    <div class="si-tabs">${['全部','已收集','未收集'].map((t,i)=>`<button data-filter="${i}" aria-pressed="${filter===i}">${t}</button>`).join('')}</div>
    ${shown.length?`<div class="si-grid">${shown.map(s=>tile(s.id,!owned.has(s.id))).join('')}</div>`:
      `<p>${filter===1?'先去幼灵草地捕捉第一只伙伴吧！':'已收集全部精灵！'}</p>`}
    <footer><button class="si-primary" data-close>返回棋盘</button></footer>`;
}
function info(id,owned,fromTeam) {
  const s=SPECIES[id], base=id%10;
  const path = s.stage===2?`由${SPECIES[id-10].name}进化获得`:
    `${['幼灵草地','成长森林','','秘境','秘境'][s.stage]}捕捉${s.stage===1?`，或由${SPECIES[base].name}进化`:''}`;
  return `${portrait(s)}<p>${owned.has(id)?'已收集':'未收集'} · ${path}</p>
    ${s.stage!==2?`<div class="si-upgrade">捕捉原价 ${price(s.cost)}</div>`:''}
    ${s.stage<3?`<div class="si-chain">${[base,base+10,base+20].map(i=>tile(i,!owned.has(i))).join(icon('arrow'))}</div>
      ${evolution(SPECIES[base])}${evolution(SPECIES[base+10])}`:''}
    <footer><button class="si-primary" data-parent>${fromTeam?'返回队伍':'返回图鉴'}</button></footer>`;
}
function setup(game) {
  const prior=game.turn!==game.first || game.round>1 || game.phase!=='action';
  return `<h2 id="si-title">新对局</h2><p>与电脑对战，或在同一台设备上轮流玩。</p>
    <div class="si-modes">${modes.map((mode,i)=>`<label>
      <input type="radio" name="mode" value="${i+1}" ${game.count===i+1?'checked':''}><b>${mode}</b></label>`).join('')}</div>
    <label class="si-first">先手<select data-first>${seats(game.count,game.first)}</select></label>
    ${prior && !game.finished?'<p>开始后会替换当前对局，保留图鉴。</p>':''}
    <footer><button data-close>取消</button><button class="si-primary" data-start>开始游戏</button></footer>`;
}
function seats(count,first) {
  return Array.from({length:Math.max(2,count)},(_,i)=>`<option value="${i}" ${first===i?'selected':''}>${player({count},i)}</option>`).join('')+'<option value="-1">随机</option>';
}
function results(game) {
  const order=standings(game), tied=order[1].rank===1;
  return `<img class="si-cover" src="./art/spirits-cover.svg" alt="">
    <h2 id="si-title">${tied?'并列第一':player(game,order[0].seat)+'获胜'}！</h2>
    <p>${modes[game.count-1]} · 第 ${game.round} 轮结束</p>
    <div class="si-bill">${order.map(({seat,rank})=>`<div><b>${rank}. ${player(game,seat)}</b><small>进化 ${game.players[seat].evolutions} 次</small>${points(game.players[seat].score)}</div>`).join('')}</div>
    <p>同分时进化次数多者获胜，再同分则并列。</p>
    <footer><button data-close>查看棋盘</button><button class="si-primary" data-replay>再来一局</button></footer>`;
}
function rules() {
  return `<h2 id="si-title">${icon('help')}精灵岛规则</h2>
    <div class="si-guide" tabindex="0"><div class="si-welcome">${art(0)}<b>收集灵珠，捕捉并进化伙伴，争取 ${TARGET} 分。</b></div>
    <h3>每回合选一项行动</h3>
    <p><b>拿灵珠</b>选 3 种颜色各拿 1 颗，不足三色时剩余各色各拿 1 颗。某色库存至少有 4 颗，也可连点两次拿同色 2 颗。</p>
    <p><b>预留</b>点一只野生精灵将它留给自己。最多留 ${MAX_RESERVED} 只，不能丢弃。若有虹珠库存，额外获得 1 颗。</p>
    <p><b>捕捉</b>支付野生或预留精灵下方的折后价，得到左上角的分数和右上角的永久折扣。每颗虹珠可代任意一色，优先使用同色珠。已支付的灵珠回到池中。</p>
    <p>拿走野生精灵后从同类补充，抽完留空。三项都不能做时才可跳过。</p>
    <h3>回合末可进化一次</h3>
    <p>含虹珠最多保留 ${LIMIT} 颗，超出先归还。凑齐进化费用即可选择一只伙伴进化，也可以跳过。进化可用虹珠，不享受捕捉折扣。</p>
    <div class="si-chain">${art(0)}${icon('arrow')}${art(10)}${icon('arrow')}${art(20)}</div>
    <p>进化后以新形态的分数和折扣替换原形态。终阶只可由成长形态进化获得。秘境中的稀有和传说精灵可直接捕捉，不能进化。</p>
    <h3>胜负与图鉴</h3>
    <p>从先手起依次行动。有人达到 ${TARGET} 分或进入第 ${MAX_ROUNDS} 轮，打完当轮结算。总分最高者获胜，同分看进化次数，仍相同则并列。本机所有玩家共享图鉴，电脑不计入。</p></div>
    <footer><button class="si-primary" data-close>知道了</button></footer>`;
}
function describe(g,a) {
  const who=player(g,g.turn), p=g.players[g.turn];
  switch(a.type) {
    case 'take': return who+'拿了'+a.colors.map(i=>labels[i]).join('、');
    case 'reserve': return who+'预留了'+SPECIES[g.market[a.slot]].name+(g.bank[GOLD]?'，虹珠 +1':'');
    case 'catch': return who+'捕捉了'+SPECIES[a.hand!==undefined?p.reserved[a.hand]:g.market[a.slot]].name;
    case 'return': return who+'归还了'+sum(a.amounts)+'颗灵珠';
    case 'evolve': return who+'的'+SPECIES[p.team[a.index]].name+'进化为'+SPECIES[p.team[a.index]+10].name;
    case 'pass': return who+'无可用行动，跳过回合';
    case 'skip': return who+'本回合未进化';
  }
}
function rainbow() {
  return `<h2 id="si-title">${orb(GOLD)}虹珠</h2><p>虹珠不能直接拿。预留精灵时，池里还有虹珠就会得到 1 颗。捕捉和进化时，每颗虹珠自动代替一颗缺少的灵珠。</p><footer><button class="si-primary" data-close>知道了</button></footer>`;
}
export {icon,art,toolbar,bookCount,scores,pool,bag,field,hand,detail,giveBack,evolve,team,book,info,setup,seats,results,rules,describe,rainbow};
