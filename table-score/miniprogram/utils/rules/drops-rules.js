// 来源 dist/drops-rules.js，由 scripts/sync-miniprogram.mjs 同步。
const COLS = 8;
const ROWS = 17;

const pair = [[0,0], [1,0]];
const stick = [[0,0], [1,0], [2,0]];
const elbow = [[0,0], [0,1], [1,1]];
const flower = [[1,0], [0,1], [1,1], [2,1], [1,2]];
const stairs = [[0,0], [0,1], [1,1], [1,2], [2,2]];
const arch = [[0,0], [1,0], [2,0], [0,1], [2,1]];

// Small pieces appear three times as often as each five-cell shape.
const shapes = [pair, pair, pair, stick, stick, stick, elbow, elbow, elbow, flower, stairs, arch];
const emptyRow = () => Array(COLS).fill(0);
const span = (cells, axis) => 1 + Math.max(...cells.map(cell => cell[axis]));

function newPiece(random) {
  const shape = shapes[Math.floor(random() * shapes.length)];
  return {
    x:Math.floor((COLS - span(shape, 0)) / 2), y:0,
    cells:shape.map(cell => [...cell]), color:1 + Math.floor(random() * 6)
  };
}

function createDrops(random = Math.random) {
  return {
    board:Array.from({length:ROWS}, emptyRow),
    active:newPiece(random), next:newPiece(random),
    score:0, lines:0, level:1, over:false
  };
}

function fits(board, cells, x, y) {
  return cells.every(([dx, dy]) => board[y + dy]?.[x + dx] === 0);
}

function moveDrop(state, dx, dy) {
  if (state.over || !Number.isInteger(dx) || !Number.isInteger(dy) || dy < 0 || (dx && dy)) return false;
  const {board, active} = state;
  // Check every step of a drag or fast drop so it cannot cross occupied cells.
  for (let i = 1; i <= Math.abs(dx) + dy; i++) {
    if (!fits(board, active.cells, active.x + Math.sign(dx) * i, active.y + Math.sign(dy) * i)) return false;
  }
  active.x += dx;
  active.y += dy;
  return true;
}

function rotateDrop(state) {
  if (state.over) return false;
  const {board, active} = state;
  const width = span(active.cells, 0), height = span(active.cells, 1);
  const cells = active.cells.map(([x, y]) => [height - 1 - y, x]);
  // Keep the center near its old position, nudging the piece inside the edges.
  const shift = Math.trunc((width - height) / 2);
  const x = Math.max(0, Math.min(COLS - height, active.x + shift));
  const y = Math.max(0, Math.min(ROWS - width, active.y - shift));
  for (const [dx, dy] of [[0,0], [-1,0], [1,0], [0,-1]]) {
    if (!fits(board, cells, x + dx, y + dy)) continue;
    Object.assign(active, {cells, x:x + dx, y:y + dy});
    return true;
  }
  return false;
}

function dropDistance(state) {
  if (state.over) return 0;
  const {board, active} = state;
  let distance = 0;
  while (fits(board, active.cells, active.x, active.y + distance + 1)) distance++;
  return distance;
}

function lockDrop(state, random = Math.random) {
  if (state.over || dropDistance(state) > 0) return [];
  const {active} = state;
  const board = state.board.map(row => [...row]);
  for (const [dx, dy] of active.cells) board[active.y + dy][active.x + dx] = active.color;

  const cleared = [];
  const kept = board.filter((row, y) => {
    if (row.includes(0)) return true;
    cleared.push(y);
    return false;
  });
  state.board = Array.from({length:cleared.length}, emptyRow).concat(kept);
  state.score += 5 + 100 * cleared.length ** 2;
  state.lines += cleared.length;
  state.level = 1 + Math.floor(state.lines / 5);
  state.active = state.next;
  state.next = newPiece(random);
  state.over = !fits(state.board, state.active.cells, state.active.x, state.active.y);
  return cleared;
}

module.exports = { COLS, ROWS, createDrops, moveDrop, rotateDrop, dropDistance, lockDrop };
