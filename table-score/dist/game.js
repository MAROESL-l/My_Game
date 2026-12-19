import { candyOrbit, candyPiece, candyStamp, tableArt } from './candy.js?v=1.10.5';
import { renderBrass } from './brass.js?v=1.10.5';
import { everyonePays, hasMahjongWin, mahjongScores, otherSeats, parseMahjongRound, selectReceiver } from './mahjong-rules.js?v=1.10.5';
import { settlementTransfers } from './mahjong-settlement.js?v=1.10.5';
const MODE_NAMES = { mahjong: '麻将', skull: '骷髅王', brass: '伯明翰', custom: '通用积分' };
const paths = {
  arrow: '<path d="M3 12h18m-6-6 6 6-6 6"/>',
  pencil: '<path d="m14 5 5 5M4 20l5-1L21 7l-5-5L4 14v6Z"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M3 6h.01M3 12h.01M3 18h.01"/>',
  award: '<path d="M6 5H2q0 7 6 7M18 5h4q0 7-6 7M12 15v4M8 21h8" stroke="#ffce70" stroke-width="2.5"/><path d="M5 3h14q0 12-7 12T5 3Z" fill="#ffcf69" stroke="#fff0af"/><path d="m8 6 .5 3" stroke="white"/><path d="m10.5 20 1.5-2 1.5 2" stroke="#ffdf92"/>',
  die: '<rect x="3" y="3" width="18" height="18" rx="4"/><g fill="currentColor" stroke="none"><circle cx="8" cy="8" r="1.5"/><circle cx="16" cy="8" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="8" cy="16" r="1.5"/><circle cx="16" cy="16" r="1.5"/></g>',
  check: '<path d="m4 12 5 5L20 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  edit: '<path d="m14 5 5 5M4 20l5-1L21 7l-5-5L4 14v6Z"/>',
  play: '<path d="m8 4 12 8-12 8V4Z"/>'
};
function icon(name, size = 19) {
  return '<svg aria-hidden="true" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (paths[name] || '') + '</svg>';
}
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
function signed(n) { return n > 0 ? '+' + n : String(n).replace('-', '−'); }
function tone(n) { return n > 0 ? 'sco-positive' : n < 0 ? 'sco-negative' : ''; }
function blankTransfer() { return { from: [], to: null, amount: '' }; }
function blankDraft(game) {
  if (game.mode === 'mahjong') return { ...blankTransfer(), gangs: [] };
  if (game.mode === 'skull') return { scores: game.players.map(() => 0) };
  if (game.mode === 'custom') return { item: 0, amounts: game.players.map(() => ''), signs: game.players.map(() => 1) };
  return {};
}
function sheet(game) {
  if (!game.sheet) {
    game.sheet = { rounds: [], draft: blankDraft(game), panel: 'entry' };
  }
  return game.sheet;
}
export function gameTotals(game) {
  const state = game.sheet;
  if (game.mode === 'brass') return [...(game.brass?.scores ?? [0, 0, 0, 0])];
  return game.players.map((_, i) => (state?.rounds || []).reduce((sum, round) => sum + (round.scores[i] || 0), 0));
}
export function gameProgress(game) {
  const count = game.sheet?.rounds?.length || 0;
  if (game.mode === 'skull') return count >= 9 || game.status === 'finished' ? '已完成 ' + count + ' / 9 轮' : '第 ' + (count + 1) + ' / 9 轮';
  if (game.mode === 'brass') return '第 ' + (game.brass?.round ?? 1) + ' 轮';
  return '已记 ' + count + (game.mode === 'mahjong' ? ' 局' : ' 笔');
}
function scoreArt(mode) {
  return '<span class="sco-art" aria-hidden="true"><img alt="" src="./art/' + esc(mode) + '.webp">' + candyStamp(mode) + '</span>';
}
function roundTrack(completed) {
  return '<span class="sco-track" aria-hidden="true">' +
    Array.from({length:9}, (_, i) => '<i' + (i < completed ? ' class="is-done"' : i === completed ? ' class="is-current"' : '') + '></i>').join('') + '</span>';
}
function renameButton(game, i, variant = 'person') {
  const name = esc(game.players[i]);
  const pencil = icon('edit', 14);
  const label = (variant === 'person' ? '<span class="sco-face">' + candyPiece(i) + '</span>' : '') +
    '<span>' + name + '</span>' + pencil;
  return action(label, 'rename', 'data-i="' + i + '" aria-haspopup="dialog" aria-label="修改' + name + '的名字"', 'sco-rename sco-rename-' + variant);
}
function action(label, act, attrs = '', css = 'sco-button') {
  return '<button type="button" class="' + css + '" data-act="' + act + '" ' + attrs + '>' + label + '</button>';
}
function picker(label, act, i, selected, extra = '') {
  return action(label, act, 'data-i="' + i + '" aria-pressed="' + selected + '" ' + extra, 'sco-pick' + (selected ? ' is-selected' : ''));
}
function formTitle(title, detail = '') {
  return '<div class="sco-form-title"><h2>' + title + '</h2>' + (detail ? '<span>' + detail + '</span>' : '') + '</div>';
}
function transferAt(draft, index) {
  if (index === -1) return draft;
  return index >= 0 ? draft.gangs[index] : draft.extraWins[-index - 2];
}
function transferLabel(index) {
  if (index >= 0) return '杠分 ' + (index + 1);
  return index === -1 ? '胡牌分' : '胡牌分 ' + -index;
}
function blockedWinner(draft, index, seat) {
  if (index >= 0 || !draft.extraWins?.length) return false;
  return draft.from.includes(seat) || (index !== -1 && draft.to === seat) ||
    draft.extraWins.some((w, i) => i !== -index - 2 && w.to === seat);
}
function mahjongPreview(game, draft, index) {
  const transfer = transferAt(draft, index);
  const payment = index < -1 ? { ...transfer, from: draft.from } : transfer;
  const scores = mahjongScores(game, payment);
  if (!scores) return '';
  const names = esc(payment.from.map(i => game.players[i]).join('、'));
  const winner = esc(game.players[payment.to]);
  if (payment.from.length === 1) return names + ' 付给 ' + winner + ' <b>' + scores[payment.to] + '</b> 分';
  return names + ' 各付 <b>' + esc(payment.amount) + '</b> 分，' + winner + ' 共收 <b>' + scores[payment.to] + '</b> 分';
}
function mahjongSummary(game, draft) {
  let round;
  try { round = parseMahjongRound(game, draft); } catch { return ''; }
  return '<h3>本局净分</h3><div class="mj-net">' + round.scores.map((score, i) =>
    '<span><span>' + esc(game.players[i]) + '</span><b class="' + tone(score) + '">' + signed(score) + '</b></span>'
  ).join('') + '</div>';
}
function recentAmounts(game, gang) {
  const values = new Set();
  const rounds = game.sheet.rounds;
  for (let i = rounds.length - 1; i >= 0 && values.size < 2; i--) {
    const r = rounds[i];
    const entries = gang ? r.gangs || [] : [r, ...(r.extraWins || [])];
    for (const {amount} of entries) {
      if (Number.isInteger(amount) && amount > 0 && amount <= 9999) values.add(amount);
      if (values.size === 2) break;
    }
  }
  // Keep the four standard increments in the same places across rounds.
  return [...new Set([1, 2, 5, 10, ...values])];
}
function mahjongPayers(game, draft, index) {
  const transfer = transferAt(draft, index);
  const multi = index === -1 && draft.extraWins?.length;
  const waiting = transfer.allPay && transfer.to == null;
  const title = multi ? '谁点炮 <small>所有胡牌人共用</small>' : '谁付分 <small>' + (waiting ? '请先选收分人' : '可多选') + '</small>';
  return '<fieldset data-payers><legend>' + title + '</legend><div class="sco-picks">' +
    game.players.map((name, i) => {
      const disabled = waiting || transfer.to === i || (multi && draft.extraWins.some(w => w.to === i));
      return picker(esc(name), 'payer', i, transfer.from.includes(i), disabled ? 'disabled' : '');
    }).join('') + '</div></fieldset>';
}
function mahjongTransferForm(game, draft, index, amounts) {
  const label = transferLabel(index);
  const transfer = transferAt(draft, index);
  const extra = index < -1;
  const draw = index === -1 && draft.draw;
  let options = '';
  if (!extra && !draw && (index >= 0 || !draft.extraWins?.length)) {
    options += action(index === -1 ? '自摸' : '其余全付', 'all-payers', 'aria-pressed="' + everyonePays(game, transfer) + '"', 'mj-chip');
  }
  options += index === -1
    ? action('流局', 'draw', 'aria-pressed="' + !!draw + '"', 'mj-chip')
    : action('移除', extra ? 'remove-win' : 'remove-gang', 'data-i="' + (extra ? -index - 2 : index) + '" aria-label="移除' + label + '"', 'mj-chip');
  const header = '<section class="sco-transfer' + (extra ? ' mj-extra' : '') + '" data-transfer="' + index + '" aria-label="' + label + '">' +
    '<div class="sco-transfer-title"><h3>' + label + '</h3><div class="mj-options">' + options + '</div></div>';
  if (draw) return header + '<p class="mj-draw-note">流局只结算杠分，没有杠分则四家记 0 分。' +
    (hasMahjongWin(draft) ? '再点一次「流局」可恢复刚才的胡牌分。' : '') + '</p></section>';
  return header +
    '<fieldset><legend>谁收分 <small>单击选择，双击改名</small></legend><div class="sco-picks">' +
    game.players.map((name, i) => picker(esc(name), 'receiver', i, i === transfer.to,
      'aria-keyshortcuts="F2"' + (blockedWinner(draft, index, i) ? ' disabled' : ''))).join('') +
    '</div></fieldset>' + (extra ? '' : mahjongPayers(game, draft, index)) +
    '<div class="mj-amount"><label class="sco-field"><b>每人支付</b><span class="sco-amount">' +
    '<input data-field="amount" type="text" inputmode="numeric" placeholder="输入分数" autocomplete="off" value="' + esc(transfer.amount) + '"><span>分</span></span></label>' +
    '<div class="mj-values">' + amounts.map(n => action('+' + n, 'quick-amount', 'data-i="' + n + '" aria-label="每人增加 ' + n + ' 分"', 'mj-chip')).join('') +
    '</div></div><p class="sco-preview" data-preview>' + mahjongPreview(game, draft, index) + '</p></section>';
}
function addWinButton(game, draft) {
  const extras = draft.extraWins || [];
  if (draft.draw || draft.to == null || draft.from.length !== 1 || extras.length >= game.players.length - 2 || extras.some(w => w.to == null)) return '';
  return action(extras.length ? '＋ 再加一位胡牌人' : '＋ 一炮多响', 'add-win', '', 'sco-link');
}
function mahjongForm(game, draft) {
  const wins = recentAmounts(game, false);
  const gangs = recentAmounts(game, true);
  return mahjongTransferForm(game, draft, -1, wins) +
    (draft.draw ? '' : (draft.extraWins || []).map((_, i) => mahjongTransferForm(game, draft, -2 - i, wins)).join('')) +
    '<div class="mj-multi">' + addWinButton(game, draft) + '</div>' +
    (draft.gangs || []).map((_, i) => mahjongTransferForm(game, draft, i, gangs)).join('') +
    '<div class="mj-summary" aria-live="polite" aria-atomic="true">' + mahjongSummary(game, draft) + '</div>';
}
function skullStep(name, i, amount) {
  const label = esc(name) + (amount > 0 ? '加' : '减') + Math.abs(amount) + ' 分';
  return action(signed(amount), 'skull-step',
    `data-i="${i}" data-step="${amount}" aria-label="${label}"`, 'sco-skull-step ' + tone(amount));
}
function skullForm(game, draft) {
  return '<div class="sco-rows">' + game.players.map((name, i) => {
    const player = game.skullScoring === 'solo' ? '' : renameButton(game, i);
    const score = draft.scores[i] ?? 0;
    const value = signed(score);
    return '<div class="sco-player-row sco-skull-row">' + player +
      '<div class="sco-skull-fields" role="group" aria-label="' + esc(name) + '的本轮得分">' +
      skullStep(name, i, 10) + skullStep(name, i, 20) +
      `<output class="sco-skull-value ${tone(score)}" style="--digits:${value.length}" aria-label="${esc(name)}的本轮得分">${esc(value)}</output>` +
      skullStep(name, i, -10) + skullStep(name, i, -20) + '</div></div>';
  }).join('') + '</div>';
}
function customForm(game, draft) {
  const items = game.items?.length ? game.items : ['得分'];
  return '<fieldset><legend>计分项</legend><div class="sco-picks">' + items.map((s, i) => picker(esc(s), 'item', i, i === draft.item)).join('') +
    '</div></fieldset><h3 class="sco-field-title">本次得分</h3><p class="sco-hint">点正负号切换加减分，未参与的玩家可留空。</p><div class="sco-rows">' +
    game.players.map((name, i) => '<div class="sco-player-row">' + renameButton(game, i) +
      '<div class="sco-custom-input">' + action(draft.signs[i] < 0 ? '−' : '+', 'sign', 'aria-label="切换' + esc(name) + '的加减分，当前为' + (draft.signs[i] < 0 ? '减分' : '加分') + '" data-i="' + i + '"', 'sco-sign ' + (draft.signs[i] < 0 ? 'sco-negative' : 'sco-positive')) +
      '<input data-field="custom" data-i="' + i + '" aria-label="' + esc(name) + '的分数" inputmode="numeric" type="text" value="' + esc(draft.amounts[i]) + '" placeholder="分数" autocomplete="off"></div></div>').join('') + '</div>';
}
function roundName(game, index) {
  return game.mode === 'mahjong' ? '第 ' + (index + 1) + ' 局' : game.mode === 'skull' ? '第 ' + (index + 1) + ' 轮' : '第 ' + (index + 1) + ' 笔';
}
function scoreList(game) {
  const totals = gameTotals(game);
  const ranking = game.players.map((_, i) => i).sort((a, b) => totals[b] - totals[a]);
  let place = 0;
  return ranking.map((i, pos) => {
    if (!pos || totals[i] !== totals[ranking[pos - 1]]) place = pos + 1;
    const score = '<b>' + totals[i] + '<small>分</small></b>';
    const leading = place === 1 && totals[i] !== totals[ranking.at(-1)];
    return '<div class="sco-ranking-row' + (leading ? ' is-leading' : '') + '"><span class="sco-place">' +
      (game.sheet.rounds.length ? place : '') + '</span>' + renameButton(game, i) + score + '</div>';
  }).join('');
}
function skullHeaderScore(game, solo) {
  if (!solo && !game.sheet.rounds.length) return '';
  const totals = gameTotals(game);
  const highest = Math.max(...totals);
  const score = String(highest).replace('-', '−');
  if (solo) return '<output class="sco-total-number" aria-label="总分">' + score + '</output>';
  const leaders = game.players.filter((_, i) => totals[i] === highest);
  const names = esc(leaders.join('、'));
  const label = (leaders.length > 1 ? '并列领先' : '领先玩家') + ' ' + names + '，' + score + ' 分';
  return '<output class="sco-leader" aria-label="' + label + '"><span class="sco-leader-names">' + names +
    '</span><strong class="sco-total-number">' + score + '</strong></output>';
}
function detailsLabel(game, round) {
  if (game.mode === 'mahjong') {
    const describe = (payment, label) => {
      const from = payment.from || round.from;
      return '<small>' + label + ' · ' + esc(from.map(i => game.players[i]).join('、')) +
        (from.length === 1 ? ' 付给 ' : ' 各付给 ') + esc(game.players[payment.to]) + ' ' + esc(payment.amount) + ' 分</small>';
    };
    let wins = '';
    if (round.draw) wins = '<small>流局</small>';
    else if (round.to != null) {
      const kind = round.extraWins?.length ? '一炮多响' : everyonePays(game, round) ? '自摸' : round.from.length === 1 ? '点炮' : '胡牌分';
      wins = [round, ...(round.extraWins || [])].map(win => describe(win, kind)).join('');
    }
    return wins + (round.gangs || []).map((gang, i) => describe(gang, transferLabel(i))).join('');
  }
  if (game.mode === 'custom') return '<small>' + esc(round.itemName || '得分') + '</small>';
  return '';
}
function scoreTable(game, round, totals) {
  return '<table class="sco-table"><thead><tr><th scope="col">玩家</th><th scope="col">本次得分</th><th scope="col">当时累计</th></tr></thead><tbody>' +
    game.players.map((name, i) => '<tr><th scope="row">' + renameButton(game, i, 'compact') + '</th><td class="' + tone(round.scores[i]) + '">' + (round.scores[i] === null ? '—' : signed(round.scores[i])) + '</td><td>' + totals[i] + '</td></tr>').join('') +
    '</tbody></table>';
}
function roundDetails(game, round, i, totals, open) {
  return '<details class="sco-ledger" ' + (open ? 'open' : '') + '><summary><span><b>' + roundName(game, i) + '</b>' +
    detailsLabel(game, round) + '</span><span class="sco-caret" aria-hidden="true">⌄</span></summary>' +
    scoreTable(game, round, totals) + action(icon('edit', 15) + ' 修改这笔记录', 'edit', 'data-i="' + i + '"', 'sco-link') + '</details>';
}
function skullSoloRounds(game, editable = false) {
  const rows = game.sheet.rounds.map((round, i) => {
    const score = round.scores[0];
    const name = roundName(game, i);
    const label = signed(score);
    const content = '<span>' + name + '</span><strong class="' + tone(score) + '">' + label + '</strong>';
    const line = editable
      ? action(content, 'edit', 'data-i="' + i + '" aria-label="修改' + name + '，当前 ' + label + ' 分"', 'sco-round-line sco-round-button')
      : '<div class="sco-round-line">' + content + '</div>';
    return '<li>' + line + '</li>';
  }).join('');
  return '<ol class="sco-round-list" role="list" aria-label="记分记录">' + rows + '</ol>';
}
function mahjongSettlement(game) {
  const payments = settlementTransfers(gameTotals(game));
  const list = payments === null ? '<p>累计分数有误，请核对得分明细。</p>' :
    payments.length === 0 ? '<p>四家净分均为 0，无需收付。</p>' :
    payments.map(({from, to, amount}) =>
      '<div class="mj-payment"><span>' + esc(game.players[from]) + '</span><span role="img" aria-label="付给">' + icon('arrow', 17) + '</span>' +
      '<span>' + esc(game.players[to]) + '</span><b>' + amount + ' 分</b></div>'
    ).join('');
  return '<section class="mj-settlement"><h3>结算清单</h3>' + list + '</section>';
}
function ledger(game) {
  const rounds = game.sheet.rounds;
  if (game.skullScoring === 'solo' && rounds.length) return skullSoloRounds(game, true);
  const totals = game.players.map(() => 0);
  const mahjong = game.mode === 'mahjong';
  const settlement = mahjong && game.status === 'finished' && rounds.length ? mahjongSettlement(game) : '';
  return settlement + formTitle('得分明细', rounds.length + (mahjong ? ' 局' : ' 笔记录')) + (rounds.length ? rounds.map((round, i) => {
    round.scores.forEach((n, player) => { totals[player] += n || 0; });
    return roundDetails(game, round, i, totals, i === rounds.length - 1);
  }).reverse().join('') : '<div class="empty-panel"><span class="empty-ico">' + tableArt('book') + candyOrbit(4, 0) + '</span><p>还没有得分记录</p></div>');
}
function draftFromRound(game, round) {
  if (game.mode === 'mahjong') {
    const copy = transfer => ({ from: [...transfer.from], to: transfer.to, amount: String(transfer.amount) });
    const draft = { ...(round.to == null ? blankTransfer() : copy(round)), gangs: (round.gangs || []).map(copy) };
    if (round.draw) draft.draw = true;
    if (round.extraWins?.length) draft.extraWins = round.extraWins.map(w => ({ to: w.to, amount: String(w.amount) }));
    return draft;
  }
  if (game.mode === 'skull') return { scores: [...round.scores] };
  return { item: round.item, amounts: round.scores.map(n => n === null ? '' : String(Math.abs(n))), signs: round.scores.map(n => n < 0 ? -1 : 1) };
}
function draftChanged(game) {
  const d = game.sheet.draft;
  if (game.mode === 'mahjong') return !!d.draw || hasMahjongWin(d) || !!d.gangs?.length;
  if (game.mode === 'custom') return d.amounts.some(n => n !== '');
  return false;
}
function parseRound(game, d) {
  if (game.mode === 'mahjong') return parseMahjongRound(game, d);
  if (game.mode === 'skull') {
    // Earlier drafts used null for untouched scores.
    const scores = game.players.map((_, i) => d.scores[i] ?? 0);
    if (!scores.every(Number.isSafeInteger)) throw Error('请输入有效的整数分数。');
    return { scores };
  }
  if (!d.amounts.some(n => n !== '')) throw Error('请至少填写一位玩家的得分。');
  const scores = d.amounts.map((n, i) => n === '' ? null : Number(n) * d.signs[i]);
  if (scores.some(n => n !== null && !Number.isSafeInteger(n))) throw Error('请输入有效的整数分数。');
  return { scores, item: d.item, itemName: game.items?.[d.item] || '得分' };
}
function entry(game) {
  const state = game.sheet;
  const editing = state.editing;
  const d = editing ? editing.draft : state.draft;
  const heading = editing ? '修改' + roundName(game, editing.index) : game.mode === 'custom' ? '记一笔分数' : roundName(game, state.rounds.length) + '记分';
  const count = game.mode === 'skull' && game.skullScoring !== 'solo' ? '共 9 轮' : '';
  const saveLabel = editing ? '保存修改' : game.mode === 'skull' && state.rounds.length === 8 ? '保存第 9 轮并结算' : game.mode === 'mahjong' ? '保存本局收付' : game.mode === 'skull' ? '保存本轮得分' : '保存本笔得分';
  const content = game.mode === 'mahjong' ? mahjongForm(game, d) : game.mode === 'skull' ? skullForm(game, d) : customForm(game, d);
  return formTitle(heading, game.mode === 'mahjong' ? scoreArt('mahjong') : count) + content + '<div class="sco-actions">' +
    (game.mode === 'mahjong' ? action('+ 添加杠分', 'add-gang', '', 'sco-button') : '') +
    (editing ? action('取消修改', 'cancel-edit') : '') + action(icon('check', 17) + saveLabel, 'commit', '', 'sco-primary') + '</div>';
}
export function renderGame(root, game, ctx) {
  if (game.mode === 'brass') {
    renderBrass(root, game, ctx);
    return;
  }
  const state = sheet(game);
  let issue = '';
  let confirming = false;
  let receiverClick = null;
  const save = () => ctx.save(game);
  function endActions() {
    const mahjong = game.mode === 'mahjong';
    if (!confirming) {
      const editLast = mahjong && state.panel !== 'history' && state.rounds.length
        ? action(icon('edit', 15) + '修改上局', 'edit', 'data-i="' + (state.rounds.length - 1) + '"', 'sco-link') : '';
      return editLast + action('结束对局', 'finish', '', 'sco-end-button');
    }
    const dirty = draftChanged(game);
    const offerSave = mahjong && dirty;
    const prompt = !dirty ? '结算后仍可在明细中修改已保存的分数。' : offerSave
      ? '本局还没保存。是否把这局计入最终得分？' : '当前有尚未提交的记分。你可以返回保存，或舍弃这笔草稿并结算。';
    return '<div class="sco-end-confirm"><b>结束这场对局？</b><p>' + prompt + '</p><div class="sco-actions">' +
      action('继续记分', 'no-finish') + action(dirty ? '舍弃草稿并结算' : '确认结算', 'yes-finish', '', offerSave ? 'sco-button' : 'sco-primary') +
      (offerSave ? action('保存并结算', 'commit-finish', '', 'sco-primary') : '') + '</div></div>';
  }
  function cancelConfirmation() {
    if (!confirming) return;
    confirming = false;
    const end = root.querySelector('.sco-end');
    if (end) end.innerHTML = endActions();
  }
  function repaint() {
    receiverClick = null;
    const finished = game.status === 'finished';
    const solo = game.skullScoring === 'solo';
    const editing = !!state.editing;
    const showLedger = !editing && (finished || state.panel === 'history');
    const canFinish = !finished && !editing && (game.mode === 'mahjong' || game.mode === 'custom');
    const panel = showLedger ? ledger(game) : entry(game);
    const showSoloRounds = solo && !showLedger && !editing && state.rounds.length > 0;
    const first = game.firstPlayer?.winner;
    const participants = solo ? '单人记分' : game.players.length + ' 位玩家';
    const headerTotal = game.mode === 'skull' ? skullHeaderScore(game, solo) : '';
    const track = game.mode === 'skull' ? roundTrack(state.rounds.length) : '';
    const firstControl = game.mode === 'custom' && !finished && game.players.length > 1
      ? action(icon('die', 18) + '<span>' + (first ? '先手 · ' + esc(first) : '抽取先手') + '</span>', 'first-player', '', 'sco-first')
      : '';
    root.innerHTML = '<div class="sco-board' + (solo ? ' is-solo' : '') + '" data-mode="' + esc(game.mode) + '">' +
      (game.mode === 'mahjong' ? '' : '<header class="sco-heading">' + scoreArt(game.mode) + '<div class="sco-heading-text"><h1>' + esc(game.title || MODE_NAMES[game.mode]) + '</h1><p><span>' + participants + '</span> · <span data-progress>' + esc(gameProgress(game)) + '</span></p>' + track + '</div>' + headerTotal + firstControl + '</header>') +
      '<div class="sco-layout' + (finished && !editing ? ' is-finished' : '') + '"><div class="sco-main">' +
      (!finished && !editing ? '<div class="sco-panel-tabs" role="group" aria-label="对局视图">' + action(icon('pencil', 16) + '记分', 'panel-entry', 'aria-pressed="' + !showLedger + '"', showLedger ? '' : 'is-active') +
        action(icon('list', 16) + '得分明细', 'panel-history', 'aria-pressed="' + showLedger + '"', showLedger ? 'is-active' : '') + '</div>' : '') +
      '<section class="sco-card sco-editor">' + panel + '<div class="sco-error" role="alert" ' + (issue ? '' : 'hidden') + '>' + esc(issue) + '</div></section>' +
      (showSoloRounds ? '<div class="sco-card sco-rounds">' + skullSoloRounds(game) + '</div>' : '') +
      (canFinish ? '<div class="sco-end">' + endActions() + '</div>' : '') + '</div>' +
      (solo ? '' : '<aside class="sco-card sco-totals">' + formTitle(finished ? '最终排名' : '累计得分', icon('award', 30)) +
        '<div data-rankings>' + scoreList(game) + '</div></aside>') + '</div></div>';
    const board = root.querySelector('.sco-board');
    board.addEventListener('click', click);
    board.addEventListener('dblclick', editReceiver);
    board.addEventListener('keydown', event => {
      if (event.key === 'F2') editReceiver(event);
    });
    board.addEventListener('input', input);
    if (issue) board.querySelector('[role="alert"]')?.scrollIntoView?.({block:'nearest'});
  }
  function editName(i, trigger) {
    const original = game.players[i];
    const dialog = document.createElement('dialog');
    dialog.className = 'sco-rename-dialog';
    dialog.setAttribute('aria-labelledby', 'sco-rename-title');
    dialog.innerHTML = '<form><h2 id="sco-rename-title">修改玩家名字</h2>' +
      '<label>玩家名字<input name="playerName" type="text" autocomplete="off" enterkeyhint="done" required></label>' +
      '<p class="sco-error" role="alert" hidden></p><div class="sco-actions">' +
      '<button class="sco-button" type="button">取消</button><button class="sco-primary" type="submit">保存名字</button></div></form>';
    root.querySelector('.sco-board').append(dialog);
    const field = dialog.querySelector('input');
    const errorBox = dialog.querySelector('[role="alert"]');
    field.value = original;
    dialog.addEventListener('close', () => dialog.remove(), {once:true});
    dialog.querySelector('button[type="button"]').onclick = () => dialog.close();
    field.oninput = () => {
      errorBox.hidden = true;
      field.removeAttribute('aria-invalid');
    };
    dialog.onsubmit = event => {
      event.preventDefault();
      const name = field.value.trim();
      if (!name || game.players.some((other, index) => index !== i && other === name)) {
        errorBox.textContent = name ? '本局已有同名玩家，请换一个称呼。' : '请输入玩家名字。';
        errorBox.hidden = false;
        field.setAttribute('aria-invalid', 'true');
        field.focus();
        return;
      }
      dialog.close();
      if (name === original) return;
      const triggerSelector = 'button[data-act="' + trigger.dataset.act + '"][data-i="' + i + '"]';
      const triggers = [...root.querySelectorAll(triggerSelector)];
      const index = triggers.indexOf(trigger);
      const expanded = [...root.querySelectorAll('details')].map(detail => detail.open);
      game.players[i] = name;
      if (game.firstPlayer?.winner === original) game.firstPlayer.winner = name;
      const favorites = ctx.data?.favorites;
      if (favorites && !/^玩家\s*\d+$/.test(name) && !favorites.includes(name)) favorites.push(name);
      const saved = save();
      repaint();
      root.querySelectorAll('details').forEach((detail, pos) => { detail.open = expanded[pos]; });
      root.querySelectorAll(triggerSelector)[index]?.focus({preventScroll:true});
      if (saved !== false) ctx.notify?.('玩家名字已更新');
    };
    dialog.showModal();
    field.focus();
    field.select();
  }
  function redrawAndSave() {
    const saved = save();
    repaint();
    return saved;
  }
  function activeDraft() { return state.editing ? state.editing.draft : state.draft; }
  function alertIssue(message, problem) {
    issue = message;
    const box = root.querySelector('.sco-error');
    const section = problem && root.querySelector('[data-transfer="' + problem.transfer + '"]');
    if (section) {
      const selector = { to: '[data-act="receiver"]:enabled', from: '[data-act="payer"]:enabled', amount: 'input' }[problem.field];
      const field = section.querySelector(selector);
      section.append(box);
      field?.setAttribute('aria-invalid', 'true');
      field?.focus({preventScroll:true});
    }
    box.textContent = message;
    box.hidden = false;
    (section || box).scrollIntoView?.({ block: 'nearest' });
  }
  function clearIssue() {
    if (!issue) return;
    issue = '';
    const box = root.querySelector('.sco-error');
    if (box) {
      box.textContent = '';
      box.hidden = true;
      root.querySelector('.sco-editor').append(box);
    }
    root.querySelector('[aria-invalid="true"]')?.removeAttribute('aria-invalid');
  }
  function finish() {
    game.status = 'finished';
    game.finishedAt = Date.now();
    state.panel = 'history';
    state.draft = blankDraft(game);
    confirming = false;
  }
  function afterChange(message) {
    const saved = redrawAndSave();
    if (saved === false) return;
    root.querySelector('.sco-board').classList.add('sco-updated');
    if (message) ctx.notify?.(message);
  }
  function click(event) {
    const b = event.target.closest('button[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act;
    const i = Number(b.dataset.i);
    const d = activeDraft();
    clearIssue();
    if (!b.closest('.sco-end-confirm')) cancelConfirmation();
    if (act === 'rename') { editName(i, b); return; }
    if (act === 'first-player') { ctx.pickFirst(game.id); return; }
    if (act === 'panel-entry' || act === 'panel-history') {
      state.panel = act === 'panel-entry' ? 'entry' : 'history';
      confirming = false;
    } else if (act === 'receiver') {
      if (event.detail > 1) return;
      const transfer = activeTransfer(d, b);
      receiverClick = event.detail === 1 ? { button: b, to: transfer.to, from: transfer.from } : null;
      selectReceiver(game, transfer, i);
      updateReceiver(b, transfer);
      return;
    } else if (act === 'payer') {
      const transfer = activeTransfer(d, b);
      if (i === transfer.to) return;
      delete transfer.allPay;
      if (transfer === d && d.extraWins?.length) transfer.from = [i];
      else transfer.from = transfer.from.includes(i) ? transfer.from.filter(id => id !== i) : [...transfer.from, i];
    } else if (act === 'all-payers') {
      const transfer = activeTransfer(d, b);
      transfer.allPay = !everyonePays(game, transfer);
      transfer.from = transfer.allPay ? otherSeats(game, transfer.to) : [];
    } else if (act === 'draw') {
      d.draw = !d.draw;
    } else if (act === 'quick-amount') {
      const section = b.closest('[data-transfer]');
      const transfer = activeTransfer(d, b);
      const amount = Number(transfer.amount) + i;
      if (!Number.isSafeInteger(amount)) {
        alertIssue('分数过大，已保留原分数。', {transfer: Number(section.dataset.transfer), field: 'amount'});
        return;
      }
      transfer.amount = String(amount);
      section.querySelector('input').value = transfer.amount;
      refreshAmounts(section, d);
      save();
      return;
    } else if (act === 'add-win') {
      (d.extraWins ??= []).push({ to: null, amount: d.amount });
      redrawAndSave();
      root.querySelector('[data-transfer="' + (-1 - d.extraWins.length) + '"] [data-act="receiver"]:enabled')?.focus();
      return;
    } else if (act === 'remove-win') {
      d.extraWins.splice(i, 1);
      redrawAndSave();
      root.querySelector('[data-act="add-win"]')?.focus();
      return;
    } else if (act === 'add-gang') {
      (d.gangs ??= []).push(blankTransfer());
      redrawAndSave();
      root.querySelector('[data-transfer="' + (d.gangs.length - 1) + '"] [data-act="receiver"]')?.focus();
      return;
    } else if (act === 'remove-gang') {
      d.gangs.splice(i, 1);
      redrawAndSave();
      root.querySelector('[data-act="add-gang"]')?.focus();
      return;
    } else if (act === 'skull-step') {
      const step = Number(b.dataset.step);
      const score = (d.scores[i] ?? 0) + step;
      if (!Number.isSafeInteger(score)) return alertIssue('分数超出可记录范围。');
      d.scores[i] = score;
      const output = b.parentElement.querySelector('output');
      const value = signed(score);
      output.value = value;
      output.className = 'sco-skull-value ' + tone(score);
      output.style.setProperty('--digits', value.length);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        output.getAnimations().forEach(animation => animation.cancel());
        output.animate([
          { transform: `translateY(${step > 0 ? 3 : -3}px) scale(.94)` },
          { transform: 'scale(1.07)' },
          { transform: 'scale(1)' }
        ], { duration: 220, easing: 'ease-out' });
      }
      save();
      return;
    } else if (act === 'item') {
      d.item = i;
    } else if (act === 'sign') {
      d.signs[i] *= -1;
    } else if (act === 'edit') {
      state.editing = { index: i, draft: draftFromRound(game, state.rounds[i]) };
      if (game.mode === 'mahjong') {
        state.editing.returnToEntry = game.status !== 'finished' && state.panel !== 'history';
        redrawAndSave();
        root.querySelector('.sco-editor').scrollIntoView?.({block: 'start'});
        return;
      }
    } else if (act === 'cancel-edit') {
      state.panel = state.editing.returnToEntry ? 'entry' : 'history';
      delete state.editing;
    } else if (act === 'commit' || act === 'commit-finish') {
      let round;
      try { round = parseRound(game, d); } catch (err) {
        if (act === 'commit-finish') {
          confirming = false;
          state.panel = 'entry';
          repaint();
        }
        alertIssue(err.message, err);
        return;
      }
      if (state.editing) {
        state.rounds[state.editing.index] = round;
        state.panel = state.editing.returnToEntry ? 'entry' : 'history';
        delete state.editing;
        afterChange('修改已保存，累计得分已更新'); return;
      }
      if (game.status === 'finished' || (game.mode === 'skull' && state.rounds.length >= 9)) return;
      state.rounds.push(round);
      state.draft = blankDraft(game);
      if (act === 'commit-finish' || (game.mode === 'skull' && state.rounds.length === 9)) finish();
      afterChange(act === 'commit-finish' ? '本局已保存，对局已结算' : game.status === 'finished' ? '九轮已完成，对局已结算' : '得分已保存');
      return;
    } else if (act === 'finish') {
      confirming = true; repaint(); return;
    } else if (act === 'no-finish') {
      confirming = false; repaint(); return;
    } else if (act === 'yes-finish') {
      finish(); afterChange('对局已结算'); return;
    } else return;
    // Keep keyboard focus and the tap animation on the same control after repainting.
    const selector = '[data-act="' + act + '"]';
    const position = [...root.querySelectorAll(selector)].indexOf(b);
    redrawAndSave();
    root.querySelectorAll(selector)[position]?.focus({preventScroll:true});
  }
  function refreshAmounts(section, draft) {
    const index = Number(section.dataset.transfer);
    section.querySelector('[data-preview]').innerHTML = mahjongPreview(game, draft, index);
    root.querySelector('.mj-summary').innerHTML = mahjongSummary(game, draft);
  }
  function updateReceiver(button, transfer) {
    const draft = activeDraft();
    const section = button.closest('[data-transfer]');
    const index = Number(section.dataset.transfer);
    // Leave the receiver buttons mounted, so double-click can still rename a player.
    section.querySelectorAll('[data-act="receiver"]').forEach(pick => {
      const selected = Number(pick.dataset.i) === transfer.to;
      pick.setAttribute('aria-pressed', String(selected));
      pick.classList.toggle('is-selected', selected);
    });
    if (index < 0) {
      root.querySelectorAll('[data-transfer^="-"] [data-act="receiver"]').forEach(pick => {
        const target = Number(pick.closest('[data-transfer]').dataset.transfer);
        pick.disabled = blockedWinner(draft, target, Number(pick.dataset.i));
      });
      root.querySelector('.mj-multi').innerHTML = addWinButton(game, draft);
    }
    const payerIndex = index < 0 ? -1 : index;
    const panel = root.querySelector('[data-transfer="' + payerIndex + '"]');
    panel.querySelector('[data-payers]').outerHTML = mahjongPayers(game, draft, payerIndex);
    const all = panel.querySelector('[data-act="all-payers"]');
    if (all) all.setAttribute('aria-pressed', String(everyonePays(game, transferAt(draft, payerIndex))));
    refreshAmounts(section, draft);
    save();
  }
  function editReceiver(event) {
    const button = event.target.closest('[data-act="receiver"]');
    if (!button) return;
    event.preventDefault();
    if (event.type === 'dblclick' && receiverClick?.button === button) {
      const transfer = activeTransfer(activeDraft(), button);
      transfer.to = receiverClick.to;
      if (receiverClick.from) transfer.from = receiverClick.from;
      updateReceiver(button, transfer);
    }
    receiverClick = null;
    editName(Number(button.dataset.i), button);
  }
  function activeTransfer(draft, field) {
    const index = Number(field.closest('[data-transfer]').dataset.transfer);
    return transferAt(draft, index);
  }
  function input(event) {
    const field = event.target;
    if (!field.matches('input[data-field]')) return;
    cancelConfirmation();
    const key = field.dataset.field;
    const i = Number(field.dataset.i);
    const d = activeDraft();
    const transfer = key === 'amount' ? activeTransfer(d, field) : null;
    const original = field.value.normalize('NFKC').trim();
    const isSigned = key === 'custom';
    const valid = (isSigned ? /^[-+]?\d*$/ : /^\d*$/).test(original);
    if (!valid || (original !== '' && original !== '-' && original !== '+' && !Number.isSafeInteger(Number(original)))) {
      const stored = key === 'amount' ? transfer.amount : d.amounts[i];
      field.value = stored ?? '';
      alertIssue('请输入有效的整数分数。', transfer && {transfer: Number(field.closest('[data-transfer]').dataset.transfer), field: 'amount'});
      return;
    }
    clearIssue();
    const raw = original.replace(/^[-+]/, '');
    field.value = raw;
    if (key === 'amount') {
      transfer.amount = raw;
      refreshAmounts(field.closest('[data-transfer]'), d);
    } else if (key === 'custom') {
      if (/^[-+]/.test(original)) {
        d.signs[i] = original[0] === '-' ? -1 : 1;
        const sign = field.previousElementSibling;
        sign.textContent = d.signs[i] < 0 ? '−' : '+';
        sign.className = 'sco-sign ' + (d.signs[i] < 0 ? 'sco-negative' : 'sco-positive');
        sign.setAttribute('aria-label', '切换' + game.players[i] + '的加减分，当前为' + (d.signs[i] < 0 ? '减分' : '加分'));
      }
      d.amounts[i] = raw;
    }
    save();
  }
  repaint();
}
