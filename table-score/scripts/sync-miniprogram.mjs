// 只同步无 DOM 的规则和原有插图。小程序可直接打开，不需要 npm 构建。
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const web = join(root, 'dist');
const mini = join(root, 'miniprogram');
const check = process.argv.includes('--check');
function emit(name, content) {
  const dest = join(mini, name);
  if (check) {
    if (!readFileSync(dest).equals(Buffer.from(content))) throw Error('需要同步 ' + name);
  } else {
    mkdirSync(join(dest,'..'), {recursive: true});
    writeFileSync(dest, content);
  }
}
function section(source, start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  if (a === -1 || b === -1) throw Error('找不到规则片段 ' + start);
  return source.slice(a, b).trim() + '\n';
}
function convert(file, input, output, extras = []) {
  const names = [...extras];
  // 同步明确列出的简单命名导出，去掉 Web 缓存参数，兼容旧版 JSCore。
  let code = input
    .replace(/^import (\{[^}]+\}) from '([^'?]+)\.js(?:\?[^']*)?';/gm, "const $1 = require('$2');")
    .replace(/^export (function|const) (\w+)/gm, (_, kind, name) => {
      names.push(name);
      return kind + ' ' + name;
    })
    .replace(/([\w.]+)\.at\(-1\)/g, '$1[$1.length - 1]')
    .replaceAll('Object.hasOwn(', 'Object.prototype.hasOwnProperty.call(');
  if (file === 'qr.js') {
    code = code.replace('(new TextEncoder).encode(t)', 'utf8Bytes(t)');
    code += `
function utf8Bytes(text) {
  const binary = encodeURIComponent(text).replace(/%([0-9A-F]{2})/g,
    (_, hex) => String.fromCharCode(parseInt(hex,16)));
  const result = new Uint8Array(binary.length);
  for (let i=0; i<binary.length; i++) result[i] = binary.charCodeAt(i);
  return result;
}
`;
  }
  if (file === 'mahjong-rules.js') {
    // 用高低两段分别累计，同样能精确校验四个安全整数，且无需 BigInt。
    code = code.replace('let balance = 0n;', 'let upper = 0, lower = 0;')
      .replace('balance += BigInt(row[seat]);', 'upper += Math.trunc(row[seat] / 67108864);\n      lower += row[seat] % 67108864;')
      .replace('balance !== 0n', 'upper * 67108864 !== -lower');
  }
  if (/^(import|export) |\b0n\b/m.test(code) || !names.length) throw Error('请检查小程序转换规则 ' + file);
  emit('utils/rules/' + output, '// 来源 dist/' + file + '，由 scripts/sync-miniprogram.mjs 同步。\n' +
    code.trimEnd() + '\n\nmodule.exports = { ' + names.join(', ') + ' };\n');
}
const read = name => readFileSync(join(web, name), 'utf8');
for (const name of readdirSync(web).filter(name => name.endsWith('-rules.js')).concat('mahjong-settlement.js', 'room-modes.js', 'qr.js')) {
  convert(name, read(name), name, name === 'qr.js' ? ['generate', 'correction'] : []);
}
convert('game.js', section(read('game.js'), 'export function gameTotals', 'function scoreArt'), 'scores.js');
convert('setup.js', section(read('setup.js'), 'function clean(', '// Local game'), 'seats.js', ['clean', 'seatNames']);
convert('brass.js', section(read('brass.js'), 'const colors =', 'const adjustments') +
  section(read('brass.js'), 'export const brassPlayers', 'function shuffledOrder'), 'brass.js');
emit('utils/rules/mahjong-patterns.js', '// 来源 dist/mahjong-rates.js，由 scripts/sync-miniprogram.mjs 同步。\n' +
  section(read('mahjong-rates.js'), 'const patterns =', 'const key =') + 'module.exports = patterns;\n');
for (const name of readdirSync(join(web, 'art')).filter(name => name.endsWith('.webp'))) {
  // 星辉工坊仅在网页版提供，牌面、肖像和封面不打入小程序主包。
  if (name.startsWith('gems-')) continue;
  emit('art/' + name, readFileSync(join(web, 'art', name)));
}

// 动图在首页使用分层 PNG 和 WXSS。静态图供记录缩略图、其他页面及减少动态效果时使用。
if (process.argv.includes('--art')) {
  const {createRequire} = await import('node:module');
  const {markArt} = await import('./mark-art.mjs');
  const {catalogMotion} = await import('./catalog-motion.mjs');
  const {Resvg} = createRequire(import.meta.url)('@resvg/resvg-js');
  function render(name, svg, width) {
    const picture = new Resvg(svg, {font:{loadSystemFonts:false},fitTo:{mode:'width',value:width}}).render();
    if (!picture.pixels.some((value, i) => i % 4 === 3 && value)) throw Error('空图 ' + name);
    emit('art/' + name + '.png', picture.asPng());
  }
  const files = readdirSync(join(web,'art')).filter(name => /^catalog-.*\.svg$/.test(name));
  markArt({read,render});
  catalogMotion({read,emit,files,Resvg,render});
  const kit = read('art/table-kit.svg');
  function symbol(id, box) {
    return kit.replace('<svg ', '<svg viewBox="0 0 ' + box + '" ')
      .replace('</svg>', '<use href="#' + id + '"/></svg>');
  }
  for (const id of ['cards', 'book', 'wand', 'gamepad']) render(id, symbol(id, '64 64'), 88);
  for (const id of ['card-back','card-front','wand-stick','wand-mint','wand-berry','book-cover','book-pencil']) {
    render('motion/'+id,symbol(id,'64 64'),88);
  }
  const trails = section(read('candy.js'),'const trails =','export function catalogTrail');
  for (const [id,color] of [['die','#9ed5c6'],['plane','#f4b798'],['star','#f0c66e']]) {
    const path = trails.match(new RegExp("'"+id+"', '([^']+)'"))[1];
    render('motion/trail-'+id,symbol('trail-'+id,'124 40'),248);
    render('motion/line-'+id,'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 124 40"><path d="'+path+'" stroke="'+color+'" stroke-linecap="round" stroke-width="2.6" stroke-dasharray="2 6" fill="none"/></svg>',248);
  }
  render('catalog-draw', symbol('machine', '200 160'), 304);
  for (const file of files) {
    let svg = read('art/' + file);
    // 静态 SVG 渲染器不解析带 CSS 变量的位移。使用原图中定义的初始姿态。
    if (file === 'catalog-sgs.svg') {
      for (const [,role,x,angle,y,color] of svg.matchAll(/\.(\w+) \{ --x:(\d+)px; --a:(-?\d+)deg; .*?--y:(\d+)px; color:(#\w+)/g)) {
        svg = svg.replace('class="card ' + role + '"', 'color="' + color + '" transform="translate(' + x + ' ' + y + ') rotate(' + angle + ')"');
      }
    }
    if (file === 'catalog-drops.svg') svg = svg.replace('class="piece"', 'transform="translate(14 -58) rotate(-9)"');
    render(file.slice(0,-4), svg, 288);
  }
  render('dice-cup', read('art/dice-cup.svg'), 480);
  render('mark', read('mark.svg'), 200);
  render('wordmark', read('wordmark.svg'), 480);
  const tabs = {
    home: '<path d="M3.5 10.9q0-1.4 1-2.2l5.7-4.9q1.8-1.5 3.6 0l5.7 4.9q1 .8 1 2.2v7.5A2.6 2.6 0 0 1 18 21h-3.4v-5a2.6 2.6 0 0 0-5.2 0v5H6a2.6 2.6 0 0 1-2.5-2.6Z"/>',
    mine: '<circle cx="12" cy="7.2" r="4.45"/><path d="M4 19.3C4 15.7 7.8 14 12 14s8 1.7 8 5.3c0 1.2-.8 1.7-2.1 1.7H6.1C4.8 21 4 20.5 4 19.3Z"/>'
  };
  for (const [name, shape] of Object.entries(tabs)) {
    for (const active of [false,true]) {
      const style = active ? 'fill="#b43765" stroke="#b43765"' : 'fill="none" stroke="#896679"';
      render('tab-' + name + (active ? '-active' : ''), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" ' + style + ' stroke-width="1.8" stroke-linejoin="round">' + shape + '</svg>', 81);
    }
  }
  const candies = read('art/draw-candy.svg');
  const flavors = ['#fa6385','#30b99d','#9967dc','#ef9c38','#3fbcc5','#ec658e','#85bf49','#5a98e7','#f76773','#a378d9'];
  Array.from(candies.matchAll(/<symbol id="(\w+)"/g)).forEach(([,id], i) => {
    render('candy-' + i, candies.replaceAll('currentColor', flavors[i]).replaceAll('var(--sugar-light)', '#ffdcce')
      .replace('</svg>', '<use href="#' + id + '"/></svg>'), 110);
  });
  const shapes = section(read('app.js'), 'const shapes =', 'function icon(');
  for (const id of ['players','book','search','arrow']) {
    const path = shapes.match(new RegExp(id + ": '([^']+)'"))?.[1];
    if (!path) throw Error(id);
    render('ico-' + id, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#96355f" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>', 64);
  }
  const scan = read('index.html').match(/id="scan-room"[^>]+>\s*(<svg.*?<\/svg>)/)[1];
  render('ico-scan',scan.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace('currentColor','#96355f'),64);
}
