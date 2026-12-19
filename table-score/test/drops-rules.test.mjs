import test from 'node:test';
import assert from 'node:assert/strict';
import { COLS, ROWS, createDrops, moveDrop, rotateDrop, dropDistance, lockDrop } from '../dist/drops-rules.js';

const pairGame = () => createDrops(() => 0);
const stickGame = () => createDrops(() => .25);

test('8 × 17 棋盘只含空格，软糖块从顶部居中出现，颜色与形状独立', () => {
  const rolls = [0, 0, 0, .999];
  const state = createDrops(() => rolls.shift());
  assert.equal(COLS, 8);
  assert.equal(ROWS, 17);
  assert.equal(state.board.length, ROWS);
  assert.ok(state.board.every(row => row.length === COLS && row.every(n => n === 0)));
  assert.deepEqual(state.active, {x:3, y:0, cells:[[0,0], [1,0]], color:1});
  assert.deepEqual(state.next, {...state.active, color:6});
  assert.deepEqual([state.score, state.lines, state.level, state.over], [0, 0, 1, false]);
});

test('六种形状均可顺时针旋转四次复位，预告块不受影响', () => {
  const shapes = new Set();
  for (const roll of [0, .25, .5, .75, .85, .99]) {
    const state = createDrops(() => roll);
    shapes.add(JSON.stringify(state.active.cells));
    assert.ok([2, 3, 5].includes(state.active.cells.length));
    moveDrop(state, 0, 5);
    const initial = structuredClone(state);
    for (let i = 0; i < 4; i++) {
      assert.ok(rotateDrop(state));
      if (roll === .5 && i === 0) assert.deepEqual(state.active.cells, [[1,0], [0,0], [0,1]]);
    }
    assert.deepEqual(state, initial);
  }
  assert.equal(shapes.size, 6);
});

test('空棋盘直落距离取决于块高，最低格恰好落在最后一行', () => {
  for (const [roll, height] of [[0, 1], [.5, 2], [.75, 3]]) {
    const state = createDrops(() => roll);
    const distance = dropDistance(state);
    assert.equal(distance, ROWS - height);
    assert.ok(moveDrop(state, 0, distance));
    assert.equal(moveDrop(state, 0, 1), false);
    const {color} = state.active;
    lockDrop(state);
    assert.ok(state.board[ROWS - 1].includes(color));
  }
});

test('靠墙及贴底时旋转会移进边界，四周受阻时保持原位', () => {
  const state = stickGame();
  assert.ok(rotateDrop(state));
  assert.ok(moveDrop(state, 4, 0));
  assert.equal(moveDrop(state, 1, 0), false);
  assert.ok(rotateDrop(state));
  assert.equal(state.active.x, COLS - 3);
  moveDrop(state, 0, dropDistance(state));
  assert.ok(rotateDrop(state));
  assert.equal(state.active.y, ROWS - 3);
  assert.equal(dropDistance(state), 0);

  const trapped = pairGame();
  trapped.board[1].fill(2, 2, 5);
  const before = structuredClone(trapped);
  assert.equal(rotateDrop(trapped), false);
  assert.deepEqual(trapped, before);
});

test('拖动和快速下落不能穿过方块，未落地时不能提前锁定', () => {
  const state = pairGame();
  state.board[0][2] = 6;
  state.board[5][4] = 3;
  const before = structuredClone(state);
  assert.equal(moveDrop(state, -3, 0), false);
  assert.equal(moveDrop(state, 0, 8), false);
  assert.deepEqual(lockDrop(state), []);
  assert.deepEqual(state, before);
  assert.equal(dropDistance(state), 4);
  assert.ok(moveDrop(state, 0, 4));
  assert.equal(moveDrop(state, 0, 1), false);
  assert.deepEqual(lockDrop(state, () => .999), []);
  assert.deepEqual(state.board[4].slice(3, 5), [1, 1]);
  assert.equal(state.board[5][4], 3);
  assert.equal(state.score, 5);
  assert.deepEqual(state.active, before.next);
  assert.equal(state.next.color, 6);
});

test('同时消除隔开的两行，按消除前行号返回，剩余行依次下移并跨级计分', () => {
  const state = stickGame();
  state.lines = 4;
  rotateDrop(state);
  const bottom = ROWS - 1;
  const fullRows = [bottom - 2, bottom];
  for (const y of fullRows) {
    state.board[y].fill(3);
    state.board[y][state.active.x] = 0;
  }
  state.board[bottom - 1][0] = 6;
  moveDrop(state, 0, dropDistance(state));
  assert.deepEqual(lockDrop(state), fullRows);
  assert.deepEqual(state.board[bottom], [6, 0, 0, 2, 0, 0, 0, 0]);
  assert.ok(state.board.slice(0, bottom).every(row => row.every(n => n === 0)));
  assert.deepEqual([state.lines, state.level, state.score], [6, 2, 405]);
});

test('先消行再判定顶部空间，清空首行后可以继续', () => {
  const state = pairGame();
  state.board[0].fill(3).fill(0, 3, 5);
  state.board[1][3] = 2;
  assert.deepEqual(lockDrop(state), [0]);
  assert.equal(state.over, false);
  assert.equal(state.score, 105);
  assert.ok(state.board[0].every(n => n === 0));
});

test('顶部堵住时结束，后续操作不会改变棋盘或重复得分', () => {
  const state = pairGame();
  for (let i = 0; i < ROWS; i++) {
    assert.equal(state.over, false);
    moveDrop(state, 0, dropDistance(state));
    lockDrop(state, () => 0);
  }
  assert.equal(state.over, true);
  const before = structuredClone(state);
  assert.equal(dropDistance(state), 0);
  assert.equal(moveDrop(state, 1, 0), false);
  assert.equal(rotateDrop(state), false);
  assert.deepEqual(lockDrop(state), []);
  assert.deepEqual(state, before);
});
