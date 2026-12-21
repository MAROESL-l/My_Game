import test from 'node:test';
import assert from 'node:assert/strict';
import {invitationPath} from '../dist/scan.js';
import {qrSvg} from '../dist/qr.js';
import {decodeQR} from '../dist/qr-reader.js';

const base = 'https://example.org/table/';
const invite = base + '#/games/killer/123456';

test('扫一扫仅提取当前站点的六位游戏房号', () => {
  assert.equal(invitationPath(invite, base + 'index.html#/'), '/games/killer/123456');
  assert.equal(invitationPath(base + '#/games/dice/456789', base), '/games/dice/456789');
  assert.equal(invitationPath(base + '#/tools/sgs/234567', base), '/tools/sgs/234567');
  assert.equal(invitationPath(base + '#/tools/roles/345678', base), '/tools/roles/345678');
  assert.equal(invitationPath('http://192.168.1.4:4187/#/games/killer/999999', 'http://192.168.1.4:4187/'), '/games/killer/999999');
  for (const text of ['123456', 'javascript:void(0)', invite + '7', invite + '?join=1',
    invite.replace('123456','012345'), invite.replace('killer','other'),
    invite.replace('example.org','example.org.invalid'), invite.replace('/table/', '/other/')]) {
    assert.equal(invitationPath(text, base), '');
  }
});

test('房间生成的二维码可由本地扫码器读回', () => {
  // Rasterize the horizontal runs emitted by qrSvg without browser dependencies.
  const svg = qrSvg(invite);
  const width = Number(/width="(\d+)"/.exec(svg)[1]);
  const data = new Uint8ClampedArray(width * width * 4).fill(255);
  assert.equal(decodeQR({data,width,height:width}), '');
  for (const [,x,y,length] of svg.matchAll(/M(\d+) (\d+)h(\d+)v1H/g)) {
    for (let row = y * 4; row < y * 4 + 4; row++) {
      for (let col = x * 4; col < (Number(x) + Number(length)) * 4; col++) {
        const index = 4 * (row * width + col);
        data.fill(0, index, index + 3);
      }
    }
  }
  assert.equal(decodeQR({data,width,height:width}), invite);
});
