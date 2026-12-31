import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createGame, defaultPay, GOLD} from '../dist/gems-engine.js';
import {bank, scores, market, handDetail, cardDetail, showDetail} from '../dist/gems-views.js';

test('当前玩家标记唯一，电脑行动时仍显示本人的宝石、折扣和预留', () => {
  const game = createGame(1, Math.random, 1);
  const player = game.players[0];
  player.gems[0] = 2;
  player.bonus[1] = 1;
  player.reserved.push(game.decks[0].pop());
  const panel = scores(game,true);
  assert.equal(panel.match(/aria-current="true"/g).length,1);
  assert.match(panel,/aria-current="true" data-seat="1"/);
  assert.match(panel,/电脑思考中/);
  const stock = bank(game,[],true,0);
  assert.match(stock,/红宝石持有 2 颗/);
  assert.match(stock,/蓝宝石折扣 1 颗/);
  assert.match(stock,/预留 1 \/ 3/);
  assert.match(stock,/data-take disabled/);
});

test('卡牌详情合并重复报价，已有部分宝石时显示差额，有折扣时保留原价', () => {
  const game = createGame(2);
  const player = game.players[0];
  const card = [...game.market,...game.decks.flat()].find(c => c.cost[4] === 7 && c.points === 4);
  const details = () => cardDetail(game,player,card,defaultPay(player,card));
  assert.equal(details().match(/class="jg-price"/g).length,1);
  assert.match(details(),/原价/);
  player.gems[4] = 1;
  assert.match(details(),/还缺/);
  player.bonus[4] = 6;
  assert.match(details(),/原价[\s\S]*折后价/);
  assert.doesNotMatch(details(),/还缺|实际支付/);
});

// 分别列出每种折扣色第二幅插画对应的费用，避免按声望猜测插画。
const alternateCosts = [
  [],
  [
    ['20032','23030','04201'], ['32200','02330','03005'], ['03022','30203','02014'],
    ['00005','30500','00060'], ['50000','50030','00006']
  ],
  [
    ['33600','30700'], ['03036','03007'], ['33035','07300'], ['33503','70030'], ['00070','30063']
  ]
];

test('90 张图纸共用 25 张插画，牌市与预留隐藏卡名，详情显示卡名和相同插画', () => {
  const game = createGame(2);
  const player = game.players[0];
  const images = new Set();
  const cards = [...game.market,...game.decks.flat()];
  assert.equal(cards.length,90);
  assert.equal(new Set(cards.map(c => [c.tier,c.color,...c.cost].join())).size,90);
  let alternates = 0;
  for (const card of cards) {
    const alt = alternateCosts[card.tier][card.color]?.includes(card.cost.join('')) ?? false;
    const suffix = alt ? '-alt' : '';
    if (alt) alternates++;
    const src = `./art/gems-card-${card.tier}-${card.color}${suffix}.webp`;
    const expected = `src="${src}?v=1.25.0"`;
    images.add(src);
    game.market.fill(null);
    game.market[card.tier*3] = card;
    player.reserved = [card];
    for (const html of [market(game,player,false), handDetail(game)]) {
      assert.ok(html.includes(expected),expected);
      const button = html.match(/<button\b[^>]*\bdata-card="\d+"[^>]*>/)?.[0];
      assert.ok(button?.includes(`aria-label="${card.name}，`),card.name);
      assert.ok(!html.replace(/<[^>]+>/g,'').includes(card.name),card.name);
    }
    const details = cardDetail(game,player,card,defaultPay(player,card));
    assert.ok(details.includes(expected),expected);
    assert.ok(details.includes(`<h2 id="jg-title">${card.name}</h2>`),card.name);
  }
  assert.equal(alternates,25);
  assert.equal(images.size,25);
  for (const src of images) assert.ok(existsSync(new URL('../dist/'+src,import.meta.url)),src);
});

test('牌背、封面和肖像图集可用，每场联展都有独立肖像', () => {
  const game = createGame(2);
  const player = game.players[0];
  for (const name of ['deck-0','deck-1','deck-2','patrons','cover']) {
    const src = `../dist/art/gems-${name}.webp`;
    assert.ok(existsSync(new URL(src,import.meta.url)),src);
  }
  const portraits = [...game.shows,...game.showDeck].map(s =>
    showDetail(player,s).match(/background-position:([^"]+)/)[1]);
  assert.equal(new Set(portraits).size,12);
});

test('七钻石的四分图纸按折后价展示，黄金只能补齐缺口时不显示空调节器', () => {
  const game = createGame(2);
  const player = game.players[0];
  const card = [...game.market,...game.decks.flat()].find(c => c.color === 1 && c.points === 4 && c.cost[4] === 7);
  player.reserved = [card];
  player.bonus[4] = 2;
  player.gems[4] = 4;
  player.gems[GOLD] = 1;
  const details = () => cardDetail(game,player,card,defaultPay(player,card));
  assert.match(handDetail(game),/蓝宝石折扣加一，钻石 5 颗，可打造/);
  const html = details();
  const bill = html.replace(/<svg [^>]*aria-label="([^"]+)">/g,'$1').replace(/<[^>]+>|\s/g,'');
  assert.match(bill,/原价钻石7折后价钻石5实际支付钻石4黄金1/);
  assert.doesNotMatch(html,/data-minus/);
  player.gems[GOLD]++;
  assert.match(details(),/data-minus="4"/);
});
