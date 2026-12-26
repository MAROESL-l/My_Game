// 来源 dist/game.js，由 scripts/sync-miniprogram.mjs 同步。
function gameTotals(game) {
  const state = game.sheet;
  if (game.mode === 'brass') return [...(game.brass?.scores ?? [0, 0, 0, 0])];
  return game.players.map((_, i) => (state?.rounds || []).reduce((sum, round) => sum + (round.scores[i] || 0), 0));
}
function gameProgress(game) {
  const count = game.sheet?.rounds?.length || 0;
  if (game.mode === 'skull') return count >= 9 || game.status === 'finished' ? '已完成 ' + count + ' / 9 轮' : '第 ' + (count + 1) + ' / 9 轮';
  if (game.mode === 'brass') return '第 ' + (game.brass?.round ?? 1) + ' 轮';
  return '已记 ' + count + (game.mode === 'mahjong' ? ' 局' : ' 笔');
}

module.exports = { gameTotals, gameProgress };
