// 来源 dist/brass.js，由 scripts/sync-miniprogram.mjs 同步。
const colors = [
  { id: 'white', name: '白', piece: 1 },
  { id: 'red', name: '红', piece: 8 },
  { id: 'purple', name: '紫', piece: 2 },
  { id: 'yellow', name: '黄', piece: 3 }
];
const brassPlayers = colors.map(color => color.name);

function createBrassState() {
  return { round: 1, order: colors.map((_, index) => index), scores: colors.map(() => 0), rounds: [] };
}

module.exports = { brassPlayers, createBrassState };
