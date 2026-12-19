import test from 'node:test';
import assert from 'node:assert/strict';
import { createMerge, moveMerge, canMove } from '../dist/merge-rules.js';

function board(values, score = 0) {
  const cells = Array(16).fill(0);
  Object.assign(cells, values);
  return Object.freeze({cells:Object.freeze(cells), score});
}

test('开局生成两块不同位置的软糖，初始得分为零', () => {
  const rolls = [0, .89, 0, .9];
  assert.deepEqual(createMerge(() => rolls.shift()), board([2, 4]));
  assert.deepEqual(createMerge(() => .999), board({14:4, 15:4}));
});

test('四向移动会跨过空格，靠移动方向的一对优先合并', () => {
  for (const [direction, input, target, single] of [
    ['left', [4, 6, 7], 4, 5],
    ['right', [4, 6, 7], 7, 6],
    ['up', [2, 10, 14], 2, 6],
    ['down', [2, 10, 14], 14, 10]
  ]) {
    const state = board(Object.fromEntries(input.map(i => [i, 8])));
    const result = moveMerge(state, direction, () => 0);
    assert.equal(result.changed, true);
    assert.equal(result.score, 16);
    assert.deepEqual(result.merged, [target]);
    assert.equal(result.spawned, 0);
    assert.deepEqual(result.cells, board({[target]:16, [single]:8, 0:2}).cells);
    assert.deepEqual(result.slides.map(s => s.from).sort((a, b) => a - b), input);
    assert.deepEqual(result.slides.map(s => s.to), [target, target, single]);
  }
});

test('同一步产生的数字不能再次合并，分数累计所有新数字', () => {
  const state = board([2, 2, 2, 2, 4, 4, 8, 0], 12);
  const result = moveMerge(state, 'left', () => .999);
  assert.deepEqual(result.cells, board({0:4, 1:4, 4:8, 5:8, 15:4}).cells);
  assert.deepEqual(result.merged, [0, 1, 4]);
  assert.equal(result.score, 28);
  assert.equal(result.spawned, 15);
  assert.deepEqual(result.slides.slice(4), [
    {from:4, to:4, value:4}, {from:5, to:4, value:4}, {from:6, to:5, value:8}
  ]);
});

test('只滑动也生成一块，未移动时不抽取随机数、不加分', () => {
  const state = board([2, 8], 24);
  const moved = moveMerge(state, 'right', () => 0);
  assert.deepEqual(moved.cells, board([2, 0, 2, 8]).cells);
  assert.equal(moved.score, 24);
  assert.deepEqual(moved.merged, []);
  const still = moveMerge(state, 'left', () => assert.fail('无效滑动不生成新方块'));
  assert.equal(still.changed, false);
  assert.equal(still.spawned, -1);
  assert.deepEqual(still.cells, state.cells);
  assert.equal(still.score, 24);
  assert.deepEqual(still.slides, [{from:0, to:0, value:2}, {from:1, to:1, value:8}]);
});

test('合成 2048 后仍能继续合并', () => {
  const win = moveMerge(board([1024, 1024, 2048]), 'left', () => .999);
  assert.equal(win.score, 2048);
  assert.equal(canMove(win.cells), true);
  const next = moveMerge(win, 'left', () => 0);
  assert.equal(next.cells[0], 4096);
  assert.equal(next.score, 6144);
});

test('满盘只有横向或纵向相邻的相同数字可合并，不能跨行', () => {
  const full = [2,4,2,4, 4,2,4,2, 2,4,2,4, 4,2,4,2];
  assert.equal(canMove(full), false);
  assert.equal(canMove(full.with(0, 0)), true);
  assert.equal(canMove(full.with(0, 8).with(1, 8)), true);
  assert.equal(canMove(full.with(0, 8).with(4, 8)), true);
  assert.equal(canMove(Array(16).fill(0)), false);
});
