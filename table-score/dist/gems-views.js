import { COLORS, GOLD, KINDS, TARGET, LIMIT, MAX_ROUNDS, MAX_RESERVED, modes, playerName,
  payment, canCraft, canTake, canPass, availableKinds, canShow, standings } from './gems-engine.js?v=1.26.0';

const labels = [...COLORS, '黄金'];
const tiers = ['一阶','二阶','三阶'];
const sum = numbers => numbers.reduce((a,b) => a+b, 0);
const paths = {
  rules:'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5Q16 3 12 6v15',
  new:'M12 5v14M5 12h14',
  close:'M6 6l12 12M6 18 18 6',
  mine:'M3 5h18l-4-3H7ZM3 5v4l9 12 9-12V5M3 9h18M9 9l3 12 3-12M9 9l3-4 3 4',
  prestige:'M12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9Z',
  bookmark:'M5 21V5q0-2 2-2h10q2 0 2 2v16l-7-5Z',
  exhibit:'M3 19h18v3H3ZM5 19v-7Q5 4 12 4t7 8v7M12 2v2m0 4 4 5-4 4-4-4 4-5Z',
  target:'M20 10a8 8 0 1 1-6-6m2 8a4 4 0 1 1-4-4m0 4 5-5V4l3-3v3h3l-3 3h-3',
  next:'m9 6 6 6-6 6',
  check:'m5 12 4 4L20 5'
};
function icon(id) {
  return `<svg class="jg-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
    stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6"><path d="${paths[id]}"/></svg>`;
}
function gem(i) {
  return `<svg class="jg-stone" viewBox="0 0 64 64" role="img" aria-label="${labels[i]}">
    <use href="./art/gems.svg?v=1.27.0#gem-${i}"/></svg>`;
}
function jewel(card) {
  return `<svg class="jg-jewel jg-c${card.color}" viewBox="0 0 112 88" aria-hidden="true">
    <use href="./art/gems.svg?v=1.27.0#jewel-${card.kind}"/></svg>`;
}
function cardArt(card) {
  // 只有旧局未记录插画，才沿用旧的声望分图方式。
  const alt = card.alt ?? ((card.tier === 1 && card.points === 2) || (card.tier === 2 && card.points === 5));
  return `<img class="jg-art" src="./art/gems-card-${card.tier}-${card.color}${alt ? '-alt' : ''}.webp?v=1.25.0" alt="" draggable="false">`;
}
function patron(show) {
  // 联展 101–112 依次对应四列三行的肖像图。
  const i = show.id - 101;
  return `<span class="jg-patron" aria-hidden="true" style="background-position:${i%4*100/3}% ${Math.floor(i/4)*50}%"></span>`;
}
const priceText = amounts => amounts.map((n,i) => n ? `${labels[i]} ${n} 颗` : '').filter(Boolean).join('、');
function price(amounts) {
  return amounts.map((n,i) => n ? `<span>${gem(i)}${n}</span>` : '').join('') || '免费';
}
function rulesButton(label) {
  return `<button type="button" data-rules aria-haspopup="dialog" aria-controls="jg-rules">${icon('rules')}${label}</button>`;
}
function toolbar(title) {
  return `<h1>${icon('mine')}${title}</h1>
    ${rulesButton('规则')}
    <button class="jg-primary" data-new aria-haspopup="dialog">${icon('new')}新对局</button>`;
}
function inventory(player, withGems = true) {
  return `<div class="jg-stock">
    ${withGems ? '<span></span>' + labels.map((_,i) => gem(i)).join('') : ''}
    <span>持有</span>${player.gems.map((n,i) => `<b aria-label="${labels[i]}持有 ${n} 颗">${n}</b>`).join('')}
    <span>折扣</span>${player.gems.map((_,i) => {
      const n = player.bonus[i] || 0;
      return `<small class="${n ? 'has-bonus' : ''}" aria-label="${labels[i]}折扣 ${n} 颗">${n ? '−' + n : '—'}</small>`;
    }).join('')}
  </div>`;
}
function scores(game, thinking = false) {
  const {players,turn,finished,round,first} = game;
  const final = round === MAX_ROUNDS || players.some(p => p.score >= TARGET);
  const caption = {finished:'查看结算', return:'继续归还宝石', show:'选择是否参展'};
  const speaker = thinking ? '电脑思考中' : '轮到' + playerName(game.count,turn);
  return `<header class="jg-round" aria-live="polite" aria-atomic="true">
    <h2>第 ${round} 轮${!finished && final ? ' · 最后一轮' : ''}</h2>
    ${!thinking && caption[game.phase] ? `<button data-continue>${caption[game.phase]}${icon('next')}</button>` : `<b>${speaker}</b>`}
    <span>目标 ${TARGET} 声望</span>
    </header>
    <div class="jg-seats" data-size="${players.length}">
    ${players.map((p,i) => `<button class="jg-seat" aria-current="${i===turn && !finished}" data-seat="${i}"
      aria-label="查看${playerName(game.count,i)}的工坊，${i===first ? '先手，' : ''}${p.score} 声望" aria-haspopup="dialog">
      <span class="jg-who">${playerName(game.count,i)}${i===first ? '<em>先手</em>' : ''}</span>
      <span class="jg-total">${icon('prestige')}${p.score}</span>
    </button>`).join('')}
    </div>`;
}
function bank(game, selected, locked, seat = game.turn) {
  const player = game.players[seat];
  const valid = canTake(game,selected);
  const remaining = game.bank.slice(0,GOLD).filter(Boolean).length;
  const needed = Math.min(remaining,3);
  const first = selected[0];
  const info = !remaining ? '宝石暂缺，可预留或打造' :
    !selected.length ? (needed === 3 ? '取 3 色，或库存 ≥ 4 时取同色 2 颗' : `取剩余 ${needed} 色，或点同色两次`) :
    valid ? `已选 ${selected.length} 颗` :
    (selected.length === 1 && game.bank[first] >= 4 ? `再选 ${needed-1} 色或再点同色` : `再选 ${needed-selected.length} 种不同颜色`);
  return `<header><h2>宝石库</h2><span aria-live="polite">${info}</span></header>
    <div class="jg-bank"><span>库存</span>${game.bank.map((n,i) => {
      const picked = selected.filter(c => c === i).length;
      const gold = i === GOLD;
      const full = selected.length === needed || (selected.length === 2 && selected[0] === selected[1]);
      return `<button class="jg-c${i}" ${gold ? 'data-gold' : `data-gem="${i}" aria-pressed="${!!picked}"`}
        aria-label="${labels[i]}剩余 ${n} 颗${picked ? '，已选 '+picked+' 颗' : ''}${gold ? '，预留时获得' : ''}"
        ${!gold && (locked || !n || (full && !picked)) ? 'disabled' : ''}>
        ${gem(i)}<b>${n}</b>${picked ? `<em>×${picked}</em>` : ''}
      </button>`;
    }).join('')}</div>
    ${inventory(player,false)}
    <div class="jg-confirm">
      <button data-hand aria-haspopup="dialog" ${!player.reserved.length || locked ? 'disabled' : ''}>
        ${icon('bookmark')}预留 ${player.reserved.length} / ${MAX_RESERVED}${player.reserved.length ? icon('next') : ''}</button>
      ${selected.length ? '<button data-reset>重选</button>' :
        `<span>${playerName(game.count,seat)} · ${sum(player.gems)} / ${LIMIT}</span>`}
      ${!locked && canPass(game) ? '<button data-pass>跳过回合</button>' :
        `<button data-take ${valid && !locked ? '' : 'disabled'}>确认拿取</button>`}
    </div>`;
}
function cardButton(player, card, locked) {
  if (!card) return '<div class="jg-empty">已售罄</div>';
  const cost = payment(player, card);
  const ready = canCraft(player,card);
  return `<button type="button" data-card="${card.id}" class="jg-card jg-c${card.color}${card.tier === 1 ? ' jg-artisan' : ''}${ready ? ' is-ready' : ''}"
    aria-label="${card.name}，${card.points} 声望，${COLORS[card.color]}折扣加一，${priceText(cost) || '免费'}${ready ? '，可打造' : ''}"
    aria-haspopup="dialog" ${locked ? 'disabled' : ''}>
    ${cardArt(card)}
    ${card.points ? `<span class="jg-points">${card.points}</span>` : ''}
    <span class="jg-reward">${gem(card.color)}</span>
    <span class="jg-price">${ready ? icon('check') : ''}${price(cost)}</span>
  </button>`;
}
function market(game,player,locked) {
  const ready = game.market.some(c => c && canCraft(player,c));
  return `<header><h2>首饰图纸</h2><span>${ready ? '绿框可打造 · 已计折扣' : '折后价 · 点牌堆盲留'}</span></header>
    <div class="jg-market">${game.decks.map((deck,tier) => `
      <button class="jg-deck" data-tier="${tier}" aria-label="盲留${tiers[tier]}图纸，余 ${deck.length} 张"
        aria-haspopup="dialog" ${locked || !deck.length ? 'disabled' : ''}>
        <span>${['Ⅰ','Ⅱ','Ⅲ'][tier]}</span><b>${deck.length ? `余 ${deck.length}` : '空'}</b>
      </button>
      ${game.market.slice(3*tier,3*tier+3).map(c => cardButton(player,c,locked)).join('')}`).join('')}
    </div>`;
}
function exhibitionRow(player, show, choosing = false) {
  const unshown = availableKinds(player);
  const ready = canShow(player,show);
  return `<button class="jg-show ${ready ? 'complete' : ''}" ${choosing ? 'data-exhibit' : 'data-show'}="${show.id}">
    ${patron(show)}<b>${show.name}</b><span class="jg-kinds">${show.kinds.map(kind => `<i class="${unshown[kind] ? 'filled' : ''}">${unshown[kind] ? '✓' : ''}${KINDS[kind]}</i>`).join('')}</span>
    <strong>${icon('prestige')}+${show.points}</strong></button>`;
}
function exhibitions(game, player) {
  return `<header><h2>首饰联展</h2><span>每件作品可参展一次</span></header>
    ${game.shows.map(s => exhibitionRow(player,s)).join('') || '<p>本局联展已全部完成。</p>'}`;
}
function showDetail(player,show) {
  const unshown = availableKinds(player);
  return `${patron(show)}<h2 id="jg-title">${show.name}</h2>
    <p>凑齐下列款式即可在回合末参展，获得 ${show.points} 声望。</p>
    <div class="jg-collection">${show.kinds.map(kind => `<div>${jewel({kind,color:4})}
      <b>${KINDS[kind]}</b><small>${unshown[kind] ? `可用 ${unshown[kind]} 件` : '还缺 1 件'}</small></div>`).join('')}</div>
    <p>每件作品只能参展一次，参展后仍保留原有声望和折扣。每回合最多参加一场联展。</p>
    <footer><button data-close class="jg-primary">知道了</button></footer>`;
}
function playerDetail(game,seat) {
  const p = game.players[seat], unshown = availableKinds(p);
  return `<h2 id="jg-title">${playerName(game.count,seat)} · ${p.score} 声望</h2>
    <p>${seat === game.first ? '先手 · ' : ''}已打造 ${p.built.length} 件 · 已参展 ${p.shows.length} 场 · 预留 ${p.reserved.length} 张</p>
    <div class="jg-bag">${inventory(p)}</div>
    <p>未参展的作品</p>
    <div class="jg-collection">${unshown.map((n,i) => `<div>${jewel({kind:i,color:i%5})}<b>${KINDS[i]} × ${n}</b></div>`).join('')}</div>
    <p>${p.shows.map(s => `${s.name} +${s.points}`).join(' · ')}</p>
    <footer><button class="jg-primary" data-close>返回棋盘</button></footer>`;
}
function adjustRow(i,label,value,minus,plus) {
  return `<div class="jg-adjust"><span>${gem(i)}${label}</span>
    <button data-minus="${i}" aria-label="减少${labels[i]}数量" ${minus?'':'disabled'}>−</button><b>${value}</b>
    <button data-plus="${i}" aria-label="增加${labels[i]}数量" ${plus?'':'disabled'}>＋</button></div>`;
}
function returnDetail(player,amounts) {
  const left = sum(player.gems) - LIMIT - sum(amounts);
  return `<h2 id="jg-title">归还多余宝石</h2><p>黄金也计入 ${LIMIT} 颗上限。${left ? `请再选 ${left} 颗。` : '已选好要归还的宝石。'}</p>
    ${player.gems.map((n,i) => n ? adjustRow(i,`${labels[i]} × ${n}`,amounts[i],amounts[i],left && amounts[i]<n) : '').join('')}
    <footer><button data-return class="jg-primary" ${left ? 'disabled' : ''}>确认归还 ${sum(amounts)} 颗</button></footer>`;
}
function showChoice(game,player) {
  return `<h2 id="jg-title">参加联展</h2><p>本回合可选一场。参展作品保留折扣，不能重复参展。</p>
    <div class="jg-options">${game.shows.filter(s => canShow(player,s)).map(s => exhibitionRow(player,s,true)).join('')}</div>
    <footer><button data-skip>本回合不参展</button></footer>`;
}
function reservation(game,player,card) {
  const full = player.reserved.length >= MAX_RESERVED;
  const gold = !!game.bank[GOLD];
  return `<p>${full ? '预留已满，请先打造已预留的首饰。' : gold ?
    '预留可得 1 枚黄金，抵任意 1 颗宝石。' : '黄金已领完，仍可预留。'}</p>
    <footer><button data-reserve ${full?'disabled':''}>${card?'预留':'确认盲留'}${gold?` +1 ${gem(GOLD)}`:''}</button>`;
}
function blind(game,player,tier) {
  return `<h2 id="jg-title">盲留${tiers[tier]}图纸</h2>
    <p>从这一阶剩余的 ${game.decks[tier].length} 张中抽取顶牌。只有你能看到并打造它，预留后不能丢弃。</p>
    ${reservation(game,player,false)}</footer>`;
}
function handDetail(game) {
  const player = game.players[game.turn];
  return `<h2 id="jg-title">${playerName(game.count,game.turn)}的预留</h2><p>点击图纸查看费用和打造选项。</p>
    <div class="jg-hand">${player.reserved.map(c=>cardButton(player,c,false)).join('')}</div>
    <footer><button data-close>收起预留</button></footer>`;
}
function cardDetail(game,player,card,pay) {
  const cost = payment(player,card);
  const overLimit = sum(cost) - LIMIT;
  const missing = cost.map((n,i) => Math.max(n-player.gems[i],0));
  const held = player.reserved.includes(card), ready = canCraft(player,card);
  const gold = player.gems[GOLD];
  const useGold = gold > sum(missing) && cost.some((n,i) => n && player.gems[i]);
  const discounted = cost.some((n,i) => n !== card.cost[i]);
  const showPayment = ready && (pay[GOLD] > 0 || useGold);
  const showMissing = !ready && missing.some((n,i) => n !== cost[i]);
  const billRow = (label, amounts) => `<div>${label}<span class="jg-price">${price(amounts)}</span></div>`;
  return `<div class="jg-preview jg-c${card.color}">${cardArt(card)}${jewel(card)}</div>
    <h2 id="jg-title">${card.name}</h2>
    <p class="jg-yield">${card.points ? `${icon('prestige')}+${card.points} 声望` : ''} ${gem(card.color)}永久少付 1 颗</p>
    <div class="jg-bill">
      ${billRow('原价',card.cost)}
      ${discounted ? billRow('折后价',cost) : ''}
      ${showPayment ? billRow('实际支付',pay) : ''}
      ${showMissing ? billRow('还缺',missing) : ''}
    </div>
    ${overLimit > 0 ? `<p>持有上限为 ${LIMIT} 颗，还需至少 ${overLimit} 颗对应颜色的折扣。</p>`
      : !ready && gold ? `<p>用完 ${gold} 枚黄金后，还差 ${sum(missing)-gold} 颗。</p>` : ''}
    ${useGold ? `<p>调整各色宝石支付量，差额用黄金补足（${pay[GOLD]} / ${gold}）。</p>` +
      cost.map((n,i) => n && player.gems[i] ? adjustRow(i,COLORS[i],pay[i],pay[i] && pay[GOLD]<gold,
        pay[i]<Math.min(n,player.gems[i])) : '').join('') : ''}
    ${held ? '<footer><button data-hand>返回预留</button>' : reservation(game,player,true)}
    <button class="jg-primary" data-craft ${ready ? '' : 'disabled'}>打造首饰</button></footer>`;
}
function instructions() {
  return `<dialog id="jg-rules" aria-labelledby="jg-rules-title">
    <h2 id="jg-rules-title">${icon('rules')}游戏规则</h2>
    <button class="jg-close" data-close aria-label="关闭游戏规则">${icon('close')}</button>
    <div class="jg-guide" tabindex="0" role="region" aria-label="规则正文">
      <div class="jg-goal">${icon('prestige')}<span>打造首饰、参展，争取 <b>${TARGET} 声望</b>。<br>从先手起，每人行动一次为一轮。</span></div>
      <h3>每回合三选一</h3>
      <ul>
        <li>${gem(0)}<div><b>拿宝石</b>选 3 种颜色各拿 1 颗。若不足三色，剩余各色各拿 1 颗。某色库存至少有 4 颗时，也可以连点该色拿 2 颗。黄金不能直接拿。</div></li>
        <li>${gem(GOLD)}<div><b>预留图纸</b>选一张明牌，或点任一阶牌堆盲抽一张。库中有黄金时再得 1 枚。最多预留 ${MAX_RESERVED} 张，不能丢弃，只有自己能打造。</div></li>
        <li>${jewel({kind:0,color:1})}<div><b>打造首饰</b>选明牌或自己的预留牌，按折后价付款到宝石库。每枚黄金可抵任意 1 颗宝石。获得左上角的声望和右上角的永久折扣，折扣可叠加。</div></li>
      </ul>
      <p>原价超过 ${LIMIT} 颗的图纸，需要先积累对应颜色的折扣。拿走明牌后从同阶补牌，抽完就留空。三项都不能做时才能跳过。</p>
      <h3>${icon('exhibit')}回合结束</h3>
      <p>宝石和黄金合计最多留 ${LIMIT} 颗，超出时自选归还。凑齐款式后可选一场联展赚取声望。每件首饰只能参展一次，折扣保留。新联展自动补位。</p>
      <h3>${icon('target')}如何获胜</h3>
      <p>有人达到 ${TARGET} 声望，或进入第 ${MAX_ROUNDS} 轮，打完当轮结算。声望最高者获胜。同分时先比谁参加的联展多，再比谁打造的首饰少，仍相同则并列。</p>
    </div>
    <footer><button class="jg-primary" data-close>知道了</button></footer>
  </dialog>`;
}
function results(game) {
  const ranking = standings(game);
  const winners = ranking.filter(entry => entry.rank === 1);
  return `<h2 id="jg-title">${winners.length > 1 ? '并列第一' : playerName(game.count,winners[0].seat)+'获胜'}</h2>
    <p>第 ${game.round} 轮结束 · ${modes[game.count-1]}</p>
    <div class="jg-bill">${ranking.map(({seat,rank}) => {
      const player = game.players[seat];
      return `<div><b>${rank}. ${playerName(game.count,seat)}</b>
        <small>${player.shows.length} 场展 · ${player.built.length} 件</small>
        <span class="jg-total">${icon('prestige')}${player.score}</span></div>`;
    }).join('')}</div>
    <p>同分先比联展多，再比作品少。</p>
    <footer><button data-close>查看棋盘</button><button class="jg-primary" data-replay>再来一局</button></footer>`;
}
function seats(count, first) {
  return Array.from({length:Math.max(count,2)},(_,i) =>
    `<option value="${i}" ${first===i?'selected':''}>${playerName(count,i)}</option>`).join('') +
    '<option value="-1">随机</option>';
}
function setup(game) {
  return `<h2 id="jg-title">新对局</h2><p>与电脑对战，或在同一台设备上轮流玩。</p>
    ${rulesButton('查看规则')}
    <div class="jg-modes">${modes.map((mode,i) => `<label>
      <input type="radio" name="mode" value="${i+1}" ${game.count===i+1?'checked':''}>
      <b>${mode}</b></label>`).join('')}</div>
    <label class="jg-first">先手<select data-first>${seats(game.count,game.first)}</select></label>
    ${!game.finished && (game.round>1 || game.turn!==game.first || game.phase !== 'action') ? '<p>开始后会替换本机当前对局。</p>' : ''}
    <footer><button data-close>取消</button><button class="jg-primary" data-start>开始游戏</button></footer>`;
}
function describe(game,action,next) {
  const {count,turn,market} = game;
  const actor = playerName(count,turn);
  const player = next.players[turn];
  switch (action.type) {
    case 'take': return actor+'拿了'+action.colors.map(i=>labels[i]).join('、');
    case 'pass': return actor+'无可用行动，跳过回合';
    case 'return': return actor+'归还了'+priceText(action.amounts);
    case 'reserve': {
      const text = action.tier !== undefined ? '盲留了'+tiers[action.tier]+'图纸' :
        '预留了'+market.find(c=>c?.id===action.id).name;
      return actor+text+(game.bank[GOLD]?'，黄金 +1':'');
    }
    case 'craft': {
      const item = player.built.at(-1);
      return `${actor}打造了${item.name}，声望 +${item.points}`;
    }
    case 'show': {
      const item = player.shows.at(-1);
      return `${actor}参加了${item.name}，声望 +${item.points}`;
    }
    case 'skip': return actor+'本回合未参展';
  }
}

export {icon, toolbar, inventory, scores, bank, market, exhibitions, playerDetail,
  showDetail, returnDetail, showChoice, handDetail, cardDetail, blind, instructions, results, setup, seats, describe};
