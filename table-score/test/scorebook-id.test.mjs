import test from 'node:test';
import assert from 'node:assert/strict';
import {makeId} from '../dist/setup.js';

test('对局和模板优先使用浏览器的 randomUUID', () => {
  const source = {randomUUID() { assert.equal(this, source); return 'native-id'; }};
  assert.equal(makeId(source), 'native-id');
});

test('局域网 HTTP 缺少 randomUUID 时仍生成标准的 UUID v4', () => {
  const source = {getRandomValues(bytes) { return bytes.fill(0xff); }};
  assert.equal(makeId(source), 'ffffffff-ffff-4fff-bfff-ffffffffffff');
  source.getRandomValues = bytes => bytes.fill(0);
  assert.equal(makeId(source), '00000000-0000-4000-8000-000000000000');
});
