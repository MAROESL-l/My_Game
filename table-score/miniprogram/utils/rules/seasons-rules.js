// 来源 dist/seasons-rules.js，由 scripts/sync-miniprogram.mjs 同步。
const crystalColors = [
  {id:'purple', name:'紫'},
  {id:'yellow', name:'黄'},
  {id:'orange', name:'橙'},
  {id:'gray', name:'灰'}
];
const crystalHundreds = [0, 100, 200];
const crystalSteps = [-10, -5, -1, 1, 5, 10];
const maxCrystals = 299;

// 从左下角起步，首尾两行各有留白。每行十列，空位不可落子。
const crystalTrack = [
  null, null, null, null, null, 95, 96, 97, 98, 99,
  null, 86, 87, 88, 89, 90, 91, 92, 93, 94,
  76, 77, 78, 79, 80, 81, 82, 83, 84, 85,
  66, 67, 68, 69, 70, 71, 72, 73, 74, 75,
  56, 57, 58, 59, 60, 61, 62, 63, 64, 65,
  46, 47, 48, 49, 50, 51, 52, 53, 54, 55,
  36, 37, 38, 39, 40, 41, 42, 43, 44, 45,
  26, 27, 28, 29, 30, 31, 32, 33, 34, 35,
  16, 17, 18, 19, 20, 21, 22, 23, 24, 25,
  7, 8, 9, 10, 11, 12, 13, 14, 15, null,
  0, 1, 2, 3, 4, 5, 6, null, null, null
];

const historyLimit = 100;
const isPlayer = index => Number.isInteger(index) && index >= 0 && index < crystalColors.length;
const isScore = score => Number.isInteger(score) && score >= 0 && score <= maxCrystals;
const isScores = scores => Array.isArray(scores) && scores.length === crystalColors.length && scores.every(isScore);

function stealInfo({selected, scores}) {
  const amount = scores.filter((score, i) => i !== selected && score > 0).length;
  const overflow = scores[selected] + amount > maxCrystals;
  return {amount, canSteal:amount > 0 && !overflow, label:overflow ? '超出上限' : '偷取 +' + amount};
}

function createPool(saved) {
  if (!saved || !isScores(saved.scores)) {
    return {scores:crystalColors.map(() => 0), selected:0, history:[]};
  }
  const history = Array.isArray(saved.history) ? saved.history.slice(-historyLimit) : [];
  return {
    scores:[...saved.scores],
    selected:isPlayer(saved.selected) ? saved.selected : 0,
    history:history.every(entry => entry && isPlayer(entry.selected) &&
      (isScores(entry.scores) || isScore(entry.score))) ? history : []
  };
}

function updatePool(pool, action, value) {
  const {selected, scores, history} = pool;
  if (action === 'reset') return createPool();
  if (action === 'select') {
    return isPlayer(value) && selected !== value ? {...pool, selected:value} : pool;
  }
  if (action === 'undo' && history.length) {
    const last = history[history.length - 1];
    // 兼容旧版仅保存单个颜色的撤销记录。
    const restored = isScores(last.scores) ? [...last.scores] : scores.map((n, i) => i === last.selected ? last.score : n);
    return {selected:last.selected, scores:restored, history:history.slice(0, -1)};
  }

  function commit(updated) {
    return {selected, scores:updated, history:[...history, {selected, scores}].slice(-historyLimit)};
  }
  if (action === 'steal') {
    const {amount, canSteal} = stealInfo(pool);
    if (!canSteal) return pool;
    return commit(scores.map((n, i) => i === selected ? n + amount : Math.max(0, n - 1)));
  }

  const score = scores[selected];
  const units = score % 100;
  let next;
  if (action === 'hundred' && crystalHundreds.includes(value)) next = value + units;
  else if (action === 'cell' && Number.isInteger(value) && value >= 0 && value < 100) next = score - units + value;
  else if (action === 'step' && crystalSteps.includes(value)) next = Math.min(maxCrystals, Math.max(0, score + value));
  else return pool;
  if (next === score) return pool;

  const updated = [...scores];
  updated[selected] = next;
  return commit(updated);
}

module.exports = { crystalColors, crystalHundreds, crystalSteps, maxCrystals, crystalTrack, stealInfo, createPool, updatePool };
