// 来源 dist/snake-rules.js，由 scripts/sync-miniprogram.mjs 同步。
const SIZE = 17;

const moves = {
  up:    {x:0, y:-1, opposite:'down'},
  right: {x:1, y:0, opposite:'left'},
  down:  {x:0, y:1, opposite:'up'},
  left:  {x:-1, y:0, opposite:'right'}
};

function createSnake(cols = SIZE, rows = SIZE) {
  const x = Math.floor(cols / 2);
  const y = Math.floor(rows / 2);
  const body = Array.from({length:4}, (_, i) => ({x:x - i, y}));
  return {
    cols, rows, body,
    food: placeFood(body, cols, rows),
    direction: 'right',
    turns: [],
    score: 0
  };
}

function turnSnake(state, direction) {
  const last = state.turns[state.turns.length - 1] ?? state.direction;
  if (state.turns.length >= 2 || !Object.prototype.hasOwnProperty.call(moves, direction)
      || direction === last || direction === moves[last].opposite) return false;
  state.turns.push(direction);
  return true;
}

function placeFood(body, cols, rows) {
  const taken = new Set(body.map(({x, y}) => y * cols + x));
  const free = [];
  for (let i = 0; i < cols * rows; i++) {
    if (!taken.has(i)) free.push(i);
  }
  if (!free.length) return null;
  const cell = free[Math.floor(Math.random() * free.length)];
  return {x:cell % cols, y:Math.floor(cell / cols)};
}

function stepSnake(state) {
  const {body, food, turns, cols, rows} = state;
  if (!food) return 'won';
  const direction = turns[0] ?? state.direction;
  const move = moves[direction];
  const x = body[0].x + move.x;
  const y = body[0].y + move.y;
  if (x < 0 || x >= cols || y < 0 || y >= rows) return 'wall';
  const eating = x === food.x && y === food.y;
  // The tail leaves its cell on the same step unless the snake grows.
  const occupied = eating ? body.length : body.length - 1;
  if (body.some((part, i) => i < occupied && part.x === x && part.y === y)) return 'self';

  state.direction = direction;
  turns.shift();
  body.unshift({x, y});
  if (!eating) {
    body.pop();
    return 'move';
  }
  state.score++;
  state.food = placeFood(body, cols, rows);
  return state.food ? 'eat' : 'won';
}

module.exports = { SIZE, createSnake, turnSnake, stepSnake };
