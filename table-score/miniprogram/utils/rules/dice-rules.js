// 来源 dist/dice-rules.js，由 scripts/sync-miniprogram.mjs 同步。
function minCount(players, bids, face) {
  const last = bids[bids.length - 1];
  if (!last) return face === 1 ? players : players + 1;
  return face > last.face ? last.count : last.count + 1;
}

module.exports = { minCount };
