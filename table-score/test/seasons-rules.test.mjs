import test from 'node:test';
import assert from 'node:assert/strict';
import { crystalColors, crystalTrack, createPool, stealInfo, updatePool } from '../dist/seasons-rules.js';

test('水晶池从左下角向上逐行排列，0 至 99 各出现一次', () => {
  assert.equal(crystalTrack.length, 110);
  assert.equal(crystalTrack[100], 0);
  assert.equal(crystalTrack[9], 99);
  const cells = [];
  for (let i = 100; i >= 0; i -= 10) cells.push(...crystalTrack.slice(i, i + 10));
  assert.deepEqual(cells.filter(n => n !== null), Array.from({length:100}, (_, i) => i));
});

test('四色可同时落在一格，改百位和点数字格互不覆盖', () => {
  assert.deepEqual(crystalColors.map(c => c.name), ['紫','黄','橙','灰']);
  let pool = createPool();
  for (const i of [0, 1, 2, 3]) {
    pool = updatePool(pool, 'select', i);
    pool = updatePool(pool, 'cell', 19);
  }
  pool = updatePool(pool, 'hundred', 100);
  assert.deepEqual(pool.scores, [19, 19, 19, 119]);
  pool = updatePool(pool, 'cell', 0);
  assert.deepEqual(pool.scores, [19, 19, 19, 100]);
});

test('加减自动进退百位，越界时停在 0 或 299，无效操作不留撤销记录', () => {
  const start = createPool();
  for (const [action, value] of [['cell',0], ['cell',100], ['cell',1.5], ['hundred',50],
    ['select',4], ['step',2], ['step',-1], ['undo']]) {
    assert.equal(updatePool(start, action, value), start);
  }
  let pool = start;
  for (const [action, value, expected] of [
    ['cell',3,3], ['step',-5,0], ['cell',99,99], ['step',1,100], ['step',-5,95],
    ['hundred',100,195], ['step',10,205], ['step',-10,195], ['hundred',200,295], ['step',5,299]
  ]) {
    pool = updatePool(pool, action, value);
    assert.equal(pool.scores[0], expected);
  }
  assert.equal(updatePool(pool, 'step', 1), pool);
});

test('本机恢复后可以跨颜色连续撤销，清空后不再恢复旧计数', () => {
  const first = updatePool(createPool(), 'cell', 27);
  const second = updatePool(updatePool(first, 'select', 2), 'step', 5);
  const restored = createPool(JSON.parse(JSON.stringify(second)));
  assert.deepEqual(restored, second);
  const undo = updatePool(updatePool(restored, 'select', 1), 'undo');
  assert.equal(undo.selected, 2);
  assert.deepEqual(undo.scores, [27, 0, 0, 0]);
  assert.deepEqual(updatePool(undo, 'undo'), createPool());
  assert.deepEqual(updatePool(restored, 'reset'), createPool());
});

test('损坏的撤销记录不影响有效计数，非法分数回退到初始水晶池', () => {
  const scores = [0, 99, 100, 299];
  const restored = createPool({scores, selected:-1, history:[{selected:0, score:-1}]});
  assert.deepEqual(restored, {scores, selected:0, history:[]});
  assert.deepEqual(createPool({scores:[1, 2, 3, 300]}), createPool());
});

test('偷取只向其他有水晶的玩家各取一颗，实际所得与按钮预告一致', () => {
  for (const [selected, scores, expected] of [
    [0, [5, 1, 2, 3], [8, 0, 1, 2]],
    [0, [99, 0, 100, 200], [101, 0, 99, 199]],
    [2, [0, 1, 0, 0], [0, 0, 1, 0]],
    [3, [3, 1, 2, 296], [2, 0, 1, 299]]
  ]) {
    const pool = createPool({selected, scores});
    const gain = expected[selected] - scores[selected];
    assert.deepEqual(stealInfo(pool), {amount:gain, canSteal:true, label:'偷取 +' + gain});
    const next = updatePool(pool, 'steal');
    assert.deepEqual(next.scores, expected);
    assert.equal(next.history.length, 1);
    assert.deepEqual(pool.scores, scores);
    assert.deepEqual(updatePool(next, 'undo'), pool);
  }
});

test('无人可偷或接收方会超过上限时不扣除任何水晶，也不新增撤销记录', () => {
  for (const scores of [[1,0,0,0], [298,1,1,0], [299,1,0,0]]) {
    const pool = createPool({scores});
    assert.equal(stealInfo(pool).canSteal, false);
    assert.equal(updatePool(pool, 'steal'), pool);
  }
});

test('连续偷取会跳过已归零的玩家，重载后每次撤销恢复整笔并兼容旧记录', () => {
  const original = createPool({scores:[0,1,2,0], history:[{selected:2,score:0}]});
  const once = updatePool(original, 'steal');
  const twice = updatePool(once, 'steal');
  assert.deepEqual(twice.scores, [3,0,0,0]);
  assert.equal(stealInfo(twice).canSteal, false);
  const restored = createPool(JSON.parse(JSON.stringify(twice)));
  const undo = updatePool(updatePool(restored, 'select', 3), 'undo');
  assert.deepEqual(undo, once);
  assert.deepEqual(updatePool(undo, 'undo'), original);
  assert.deepEqual(updatePool(original, 'undo').scores, [0,1,0,0]);
});
