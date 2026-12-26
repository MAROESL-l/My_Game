// 来源 dist/mahjong-settlement.js，由 scripts/sync-miniprogram.mjs 同步。
function settlementTransfers(totals) {
  if (!Array.isArray(totals) || totals.length !== 4) return null;
  const remaining = [...totals];
  if (!remaining.every(Number.isSafeInteger)) return null;

  const transfers = [];
  function settle(from, to) {
    const amount = Math.min(-remaining[from], remaining[to]);
    transfers.push({from, to, amount});
    remaining[from] += amount;
    remaining[to] -= amount;
  }

  // 四人局先找能一笔结清的两人。相同分数按原座位顺序配对。
  for (let from = 0; from < remaining.length; from++) {
    if (remaining[from] >= 0) continue;
    const to = remaining.indexOf(-remaining[from]);
    if (to !== -1) settle(from, to);
  }

  // 每笔至少结清一人。直接检查剩余分数，避免大整数求和时丢失精度。
  while (true) {
    const low = Math.min(...remaining);
    const high = Math.max(...remaining);
    if (low >= 0 || high <= 0) return low === 0 && high === 0 ? transfers : null;
    settle(remaining.indexOf(low), remaining.indexOf(high));
  }
}

module.exports = { settlementTransfers };
