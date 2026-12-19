import test from 'node:test';
import assert from 'node:assert/strict';
import { SIZE, createSnake, turnSnake, stepSnake } from '../dist/snake-rules.js';

function forMovement(cols, rows) {
  const state = createSnake(cols, rows);
  state.food = {x:0,y:0};
  return state;
}

test('默认棋盘为 17 × 17，吃糖加一分并增长一格', () => {
  const state = createSnake();
  assert.equal(state.cols, SIZE);
  assert.equal(state.rows, SIZE);
  assert.equal(state.direction, 'right');
  assert.deepEqual(state.body, [{x:8,y:8}, {x:7,y:8}, {x:6,y:8}, {x:5,y:8}]);
  state.food = {x:12,y:8};
  for (let i = 0; i < 3; i++) assert.equal(stepSnake(state), 'move');
  assert.equal(state.score, 0);
  assert.equal(state.body.length, 4);
  assert.equal(stepSnake(state), 'eat');
  assert.equal(state.score, 1);
  assert.equal(state.body.length, 5);
  assert.deepEqual(state.body[0], {x:12,y:8});
});

test('矩形棋盘开局及吃糖后，随机数的各个等分区间分别对应一个空格', t => {
  let roll;
  t.mock.method(Math, 'random', () => roll);
  const cols = 9, rows = 16;
  for (const length of [4, 5]) {
    const count = cols * rows - length;
    const positions = new Set();
    for (let i = 0; i < count; i++) {
      roll = (i + .5) / count;
      const state = createSnake(cols, rows);
      assert.deepEqual(state.body, [{x:4,y:8}, {x:3,y:8}, {x:2,y:8}, {x:1,y:8}]);
      if (length === 5) {
        state.food = {x:5,y:8};
        assert.equal(stepSnake(state), 'eat');
      }
      const {x, y} = state.food;
      assert.ok(Number.isInteger(x) && x >= 0 && x < cols);
      assert.ok(Number.isInteger(y) && y >= 0 && y < rows);
      assert.ok(!state.body.some(part => part.x === x && part.y === y));
      positions.add(y * cols + x);
    }
    assert.equal(positions.size, count);
  }
});

test('连续转弯按先后顺序执行，忽略反向、重复和超过两步的输入', () => {
  const state = forMovement();
  for (const direction of ['left', 'right', 'up', 'down', 'up', 'left', 'down']) {
    turnSnake(state, direction);
  }
  for (const [x, y] of [[8,7], [7,7], [6,7]]) {
    assert.equal(stepSnake(state), 'move');
    assert.deepEqual(state.body[0], {x, y});
  }
});

test('横屏和竖屏分别按列数、行数判定撞墙，蛇留在边界且得分不变', () => {
  for (const [cols, rows, direction, steps] of [
    [24, 9, 'right', 11], [24, 9, 'down', 4],
    [9, 24, 'right', 4], [9, 24, 'down', 11], [9, 24, 'up', 12]
  ]) {
    const state = forMovement(cols, rows);
    turnSnake(state, direction);
    for (let i = 0; i < steps; i++) assert.equal(stepSnake(state), 'move');
    const previous = structuredClone(state);
    assert.equal(stepSnake(state), 'wall');
    assert.deepEqual(state, previous);
  }
});

test('四格开局绕一圈，允许进入同时腾出的蛇尾格', () => {
  const state = forMovement();
  for (const direction of ['up', 'left']) {
    turnSnake(state, direction);
    assert.equal(stepSnake(state), 'move');
  }
  const tail = state.body.at(-1);
  turnSnake(state, 'down');
  assert.equal(stepSnake(state), 'move');
  assert.deepEqual(state.body[0], tail);
});

test('长到五格后同样转弯会撞到身体，蛇留在原地且得分不变', () => {
  const state = createSnake();
  state.food = {x:9,y:8};
  assert.equal(stepSnake(state), 'eat');
  state.food = {x:0,y:0};
  for (const direction of ['up', 'left']) {
    turnSnake(state, direction);
    assert.equal(stepSnake(state), 'move');
  }
  turnSnake(state, 'down');
  const previous = structuredClone(state);
  assert.equal(stepSnake(state), 'self');
  assert.deepEqual(state, previous);
});

test('最后一颗糖出现在唯一的空格，吃满棋盘获胜', () => {
  const state = createSnake(19, 11);
  const {cols, rows} = state;
  const initialLength = state.body.length;
  const path = Array.from({length:cols * rows}, (_, i) => {
    const y = Math.floor(i / cols);
    const x = i % cols;
    return {x:y % 2 ? x : cols - 1 - x, y};
  });
  const [last, food, ...body] = path;
  Object.assign(state, {body, food, score:body.length - initialLength});
  assert.equal(stepSnake(state), 'eat');
  assert.deepEqual(state.food, last);
  assert.equal(stepSnake(state), 'won');
  assert.equal(state.food, null);
  assert.equal(state.score, cols * rows - initialLength);
  assert.deepEqual(state.body, path);
});
