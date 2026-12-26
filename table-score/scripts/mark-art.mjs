// 使用原图的绘制顺序和坐标。把会独立运动的部件交给 WXSS，避免逐帧打包。
export function markArt({read, render}) {
  const source = read('mark.svg');
  function between(start, end) {
    const a = source.indexOf(start);
    const b = source.indexOf(end, a + start.length);
    if (a < 0 || b < 0) throw Error('请检查 mark.svg 的分层位置 ' + start);
    return source.slice(a + start.length,b);
  }
  const defs = between('<defs>','</defs>');
  function layer(name, box, content, width) {
    render('motion/mark-' + name, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box +
      '"><defs>' + defs + '</defs>' + content + '</svg>', width);
  }
  layer('body', '0 0 96 80', between('<g class="roll">','<g clip-path="url(#front)">'), 192);
  const eyes = between('<g class="eyes">','</g>');
  layer('eyes', '26 21 44 38', '<g fill="#51203f">' + eyes + '</g>', 88);
  // 38 单位的可见窗口，脸与五点的中心间隔为 46。眼睛单独眨动。
  const faces = between('<g class="eyes">' + eyes + '</g>', '</g>');
  layer('faces', '26 21 44 84', faces + '</g>', 88);
  layer('spark', '-10 -10 20 20', '<use href="#spark"/>', 48);
}
