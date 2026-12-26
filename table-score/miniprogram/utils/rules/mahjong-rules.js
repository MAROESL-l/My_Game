// 来源 dist/mahjong-rules.js，由 scripts/sync-miniprogram.mjs 同步。
// Older drafts and saved hands only carry seat lists, so infer all-pay there.
function everyonePays(game, transfer) {
  return transfer.allPay || (transfer.to != null && transfer.from.length === game.players.length - 1);
}

function otherSeats(game, to) {
  return to == null ? [] : game.players.map((_, i) => i).filter(i => i !== to);
}

function selectReceiver(game, transfer, seat) {
  // Extra winners share the first winner's payer and have no separate payer list.
  if (transfer.from) {
    transfer.from = everyonePays(game, transfer) ? otherSeats(game, seat) : transfer.from.filter(i => i !== seat);
  }
  transfer.to = seat;
}

// Transfer indexes match the editor: -1 is the first win, -2, -3… are
// additional winners, and non-negative indexes are individual kong payments.
function invalid(transfer, field, reason) {
  const label = transfer >= 0 ? '杠分 ' + (transfer + 1) : transfer === -1 ? '胡牌分' : '胡牌分 ' + -transfer;
  throw Object.assign(new Error(label + '，' + reason), {transfer, field});
}

function readTransfer(count, entry, index) {
  const {to, from, amount} = entry ?? {};
  const isSeat = seat => Number.isInteger(seat) && seat >= 0 && seat < count;
  if (!isSeat(to)) invalid(index, 'to', '请选择一位收分玩家。');
  if (!Array.isArray(from) || !from.length) invalid(index, 'from', '请至少选择一位付分玩家。');
  const payers = new Set(from);
  if (payers.size !== from.length || ![...payers].every(isSeat)) invalid(index, 'from', '请检查付分玩家是否有效或重复。');
  if (payers.has(to)) invalid(index, index < -1 ? 'to' : 'from', '同一笔不能给自己付分。');
  const points = typeof amount === 'string' && /^\d+$/.test(amount) ? Number(amount) : amount;
  if (!Number.isSafeInteger(points) || points <= 0) invalid(index, 'amount', '请输入大于 0 的整数分数。');
  if (!Number.isSafeInteger(points * from.length)) invalid(index, 'amount', '本笔分数过大。');
  return {to, from: [...from], amount: points};
}

function applyTransfer(scores, {from, to, amount}, index) {
  for (const payer of from) scores[payer] -= amount;
  scores[to] += amount * from.length;
  if (!scores.every(Number.isSafeInteger)) invalid(index, 'amount', '本局分数过大。');
}

function mahjongScores(game, transfer) {
  const scores = game.players.map(() => 0);
  try {
    applyTransfer(scores, readTransfer(scores.length, transfer, -1), -1);
    return scores;
  } catch {
    return null;
  }
}

function checkTotals(sheet, scores) {
  const rounds = sheet?.rounds ?? [];
  const editing = sheet?.editing?.index;
  const replace = editing ?? rounds.length;
  if (!Number.isInteger(replace) || replace < 0 || (editing != null && replace >= rounds.length)) throw Error('找不到要修改的对局。');
  const totals = scores.map(() => 0);
  // Recompute every subtotal after a correction, including later rounds.
  for (let i = 0; i < Math.max(rounds.length, replace + 1); i++) {
    const row = i === replace ? scores : rounds[i]?.scores;
    if (!Array.isArray(row) || row.length !== totals.length) throw Error('第 ' + (i + 1) + ' 局玩家人数不符。');
    let upper = 0, lower = 0;
    for (let seat = 0; seat < totals.length; seat++) {
      if (!Number.isSafeInteger(row[seat])) throw Error('第 ' + (i + 1) + ' 局分数无效。');
      upper += Math.trunc(row[seat] / 67108864);
      lower += row[seat] % 67108864;
      totals[seat] += row[seat];
      if (!Number.isSafeInteger(totals[seat])) throw Error('第 ' + (i + 1) + ' 局的累计得分过大。');
    }
    if (upper * 67108864 !== -lower) throw Error('第 ' + (i + 1) + ' 局收付不平衡。');
  }
}

function hasMahjongWin(draft) {
  return !!(draft.to != null || draft.from?.length || (draft.amount ?? '') !== '' || draft.extraWins?.length || draft.allPay);
}

function parseMahjongRound(game, draft) {
  const scores = game.players.map(() => 0);
  const gangs = draft.gangs ?? [];
  const draw = draft.draw === true;
  const extras = draw ? [] : draft.extraWins ?? [];
  if (!Array.isArray(gangs) || !Array.isArray(extras)) throw Error('请检查本局收付记录。');
  const hasWin = !draw && hasMahjongWin(draft);
  if (!draw && !hasWin && !gangs.length) invalid(-1, 'to', '请填写胡牌分、添加杠分或选择流局。');

  function record(entry, index) {
    const payment = readTransfer(scores.length, entry, index);
    applyTransfer(scores, payment, index);
    return payment;
  }

  const win = hasWin ? record(draft, -1) : {to: null, from: [], amount: 0};
  if (draw) win.draw = true;
  if (extras.length) {
    if (win.from.length !== 1) invalid(-1, 'from', '一炮多响只能选择一位点炮玩家。');
    const winners = new Set([win.to]);
    win.extraWins = extras.map((entry, i) => {
      const index = -2 - i;
      if (winners.has(entry?.to)) invalid(index, 'to', '这位玩家已胡牌，请选择其他玩家。');
      const {to, amount} = record({...entry, from: win.from}, index);
      winners.add(to);
      return {to, amount};
    });
  }
  const result = {...win, gangs: gangs.map(record), scores};
  checkTotals(game.sheet, scores);
  return result;
}

module.exports = { everyonePays, otherSeats, selectReceiver, mahjongScores, hasMahjongWin, parseMahjongRound };
