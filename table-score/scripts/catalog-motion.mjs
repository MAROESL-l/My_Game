// 只处理项目中 catalog-*.svg 使用的图层与 CSS 子集。静止的相邻路径合成一张
// 透明小图，活动节点保留独立的变换中心与父子关系。运行时只使用原生 WXSS。
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const number = n => +n.toFixed(4);
const x = px => number(parseFloat(px) * 100 / 180) + '%';
const y = px => number(parseFloat(px) * 100 / 144) + '%';
const point = (a,b) => x(a) + ' ' + y(b);

function parseSVG(source) {
  const parser = require('sax').parser(true);
  const stack = [];
  let root;
  parser.onopentag = ({name,attributes}) => {
    const node = {name,attrs:attributes,children:[]};
    if (stack.length) stack.at(-1).children.push(node);
    else root = node;
    stack.push(node);
  };
  parser.onclosetag = () => stack.pop();
  parser.write(source).close();
  if (root.attrs.viewBox !== '0 0 180 144') throw Error('插画坐标系有变动');
  return root;
}
const attributes = attrs => Object.entries(attrs).map(([name,value])=>' '+name+'="'+value+'"').join('');
function svg(node) {
  return '<'+node.name+attributes(node.attrs)+'>'+node.children.map(svg).join('')+'</'+node.name+'>';
}
function declarations(text) {
  return Object.fromEntries(text.split(';').map(s=>s.trim()).filter(Boolean)
    .map(s=>s.split(':').map(value=>value.trim())));
}

function readMotion(source) {
  const frames = {};
  const styles = source.match(/<style>([\s\S]*?)<\/style>/)[1]
    .replace(/\/\*[\s\S]*?\*\//g,'')
    .replace(/@keyframes\s+(\w+)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g, (_,name,rows)=>{
      frames[name] = Array.from(rows.matchAll(/([^{}]+)\{([^{}]+)\}/g),
        ([,at,props])=>({at:at.trim(),props:declarations(props)}));
      return '';
    });
  // 各插画仅使用简单 class、祖先 class 和逗号分组。
  const rules = [];
  for (const [,selectors,props] of styles.matchAll(/(\.[\w-]+(?:[,\s]+\.[\w-]+)*)\s*\{([^{}]+)\}/g)) {
    for (const selector of selectors.split(',')) {
      const names = selector.trim().replaceAll('.','').split(/\s+/);
      rules.push({name:names.pop(),ancestors:names,props:declarations(props)});
    }
  }
  return {frames,rules};
}

function resolve(text,vars) {
  const result = text.replace(/var\((--[\w-]+)(?:,\s*([^)]+))?\)/g, (_,name,fallback)=>vars[name]||fallback)
    .replace(/calc\(([-.\d]+)px\s*([+*-])\s*([-.\d]+)(?:px)?\)/g,
      (_,a,op,b)=>number(op==='*'?a*b:op==='+'?+a + +b:a-b)+'px');
  if (/undefined|calc\(|var\(/.test(result)) throw Error('未处理的变量 '+text);
  return result;
}
function transform(text) {
  return text.replace(/(translate[XY]?|scale[XY]?|skewY|rotate)\(([^)]+)\)/g, (_,fn,values)=>{
    const [a,b,c] = values.trim().split(/[,\s]+/).map(parseFloat);
    if (fn==='translate') return 'translate('+x(a)+','+y(b||0)+')';
    if (fn==='translateY') return 'translateY('+y(a)+')';
    if (fn==='translateX') return 'translateX('+x(a)+')';
    if (fn==='rotate' && c!==undefined) {
      return 'translate('+x(b)+','+y(c)+') rotate('+a+'deg) translate('+x(-b)+','+y(-c)+')';
    }
    if (fn.startsWith('scale')) return fn+'('+[a,b].filter(n=>n!==undefined).join(',')+')';
    return fn+'('+a+'deg)';
  });
}

function setup(node,scene,rules,ancestors=[],inherited={}) {
  const names = (node.attrs.class || '').split(/\s+/);
  const props = {};
  for (const rule of rules) {
    if (names.includes(rule.name) && rule.ancestors.every(name=>ancestors.includes(name))) {
      Object.assign(props,rule.props);
    }
  }
  node.props = props;
  node.vars = {...inherited,...props,...declarations(node.attrs.style||'')};
  if (props.color) node.attrs.color=props.color;
  if (scene==='custom' && (names.includes('wall') || names.includes('top'))) {
    // 侧面沿着各自的法线旋转，隐藏远侧。顶面保持原图的俯视比例。
    node.face = names.includes('top') ? 'top' : parseFloat(node.vars['--offset']);
    if (node.face!=='top') node.children.find(n=>n.name==='rect').attrs.opacity = '.10';
    delete node.attrs.transform;
    delete node.attrs.style;
    props.animation='roll 6.4s var(--delay) infinite';
  }
  for (const child of node.children) setup(child,scene,rules,[...ancestors,...names],node.vars);
  node.moving = !!props.animation || node.children.some(child=>child.moving);
}

function frameText(node,frame,vars) {
  const fields = [];
  const {props} = frame;
  if (node.face!==undefined) {
    const yaw = parseFloat(props['--yaw']);
    const pose = node.face==='top' ? 'translateY('+y(-25.396)+') scaleY(.42) rotate('+yaw+'deg)'
      : 'rotateX(-24.835deg) rotateY('+(-yaw-node.face)+'deg) translateZ(26.76rpx)';
    fields.push('transform:'+pose);
  } else if (props.transform) {
    fields.push('transform:'+transform(resolve(props.transform,vars)));
  }
  for (const name of ['opacity','animation-timing-function']) {
    if (props[name]) fields.push(name+':'+props[name]);
  }
  return '  '+frame.at+' { '+fields.join('; ')+'; }';
}

// WXSS 不支持直接改写 SVG 的虚线偏移与路径。轨枕平移一个周期，
// 蛇尾在与身体的接缝处摆动，蛇腹保持锚定。
function specialize(scene,root,frames) {
  if (scene==='brass') {
    root.children.find(n=>n.attrs.class==='sleepers').attrs.d='M11 128H197';
    frames.track=[{at:'to',props:{transform:'translateX(-28px)'}}];
  }
  if (scene==='snake') {
    const snake = root.children.find(n=>n.attrs.class==='snake');
    const body = snake.children.find(n=>n.attrs.class==='body');
    const fixed = structuredClone(body);
    delete fixed.attrs.class;
    fixed.attrs['clip-path']='url(#neck)';
    body.attrs['clip-path']='url(#tail)';
    snake.children.splice(snake.children.indexOf(body),0,fixed);
    frames.slither = [
      ['0%,48%,100%',0],['14%,66%',-6],['29%,84%',13]
    ].map(([at,angle])=>({at,props:{transform:'skewY('+angle+'deg)'}}));
  }
}

export function catalogMotion({read,emit,files,Resvg,render}) {
  const styles = [];
  const animations = new Map();
  const templates = [];
  for (const file of files.sort()) {
    const scene=file.slice(8,-4);
    const source=read('art/'+file);
    const root=parseSVG(source);
    const {frames,rules}=readMotion(source);
    const defs=root.children.find(n=>n.name==='defs');
    root.children=root.children.filter(n=>!['style','title','defs'].includes(n.name));
    specialize(scene,root,frames);
    setup(root,scene,rules);
    const extra=scene==='snake' ? '<defs><clipPath id="tail"><rect width="61" height="144"/></clipPath><clipPath id="neck"><rect x="60" width="120" height="144"/></clipPath></defs>' : '';
    const sources=new Map();
    let index=0;
    function paint(content,scope) {
      const body=svg(defs)+extra+'<g'+attributes(scope)+'>'+content+'</g></svg>';
      if (sources.has(body)) return sources.get(body);
      const make = viewBox => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+viewBox+'">'+body;
      const box=new Resvg(make('0 0 180 144'),{font:{loadSystemFonts:false}}).getBBox();
      if (!box) throw Error('空图层 '+scene+' '+content.slice(0,70));
      const left=Math.floor(box.x)-1, top=Math.floor(box.y)-1;
      const w=Math.ceil(box.x+box.width)+1-left, h=Math.ceil(box.y+box.height)+1-top;
      const id=scene+'-'+sources.size;
      render('motion/'+id,make([left,top,w,h].join(' ')),Math.ceil(w*1.32));
      const layout='left:'+x(left)+';top:'+y(top)+';width:'+x(w)+';height:'+y(h);
      const image='<image class="paint" src="/art/motion/'+id+'.png" style="'+layout+'"/>';
      sources.set(body,image);
      return image;
    }
    function layer(node,scope,depth) {
      const indent='  '.repeat(depth);
      if (!node.moving) throw Error('缺少动画 '+scene);
      const {attrs,props,vars}=node;
      const inherited={...scope};
      for (const [k,v] of Object.entries(attrs)) {
        if (/^(stroke|fill|color)/.test(k)) inherited[k]=v;
      }
      let className='plane';
      let rule='';
      if (attrs.transform) rule+='transform:'+transform(attrs.transform)+';';
      if (props.animation) {
        const [name,...timing]=resolve(props.animation,vars).split(/\s+/);
        if (!frames[name]) throw Error('未找到 '+scene+' '+name);
        const body=frames[name].map(f=>frameText(node,f,vars)).join('\n');
        if (!animations.has(body)) animations.set(body,'mv-'+scene+'-'+name+'-'+animations.size);
        rule+='animation:'+animations.get(body)+' '+timing.join(' ')+';';
        for(const prop of ['animation-delay','animation-duration']) {
          if (props[prop]) rule+=prop+':'+props[prop]+';';
        }
        if (node.face!==undefined) rule+='backface-visibility:hidden;';
        if (props['transform-origin']) rule+='transform-origin:'+point(...props['transform-origin'].split(/\s+/))+';';
        if (name==='slither') rule+='transform-origin:'+point(60,90)+';';
      }
      if (rule) {
        const cls='layer-'+scene+'-'+index++;
        // 动画独立的旋转中心优先于基础 .plane 的 (0,0) 坐标。
        styles.push('.plane.'+cls+' { '+rule+' }');
        className+=' '+cls;
      }
      const children=[];
      let group='';
      function flush() {
        if (!group) return;
        children.push(indent+'  '+paint(group,inherited));
        group='';
      }
      if (node.name!=='svg' && node.name!=='g') {
        const leaf={...attrs};
        delete leaf.opacity;
        group=svg({...node,attrs:leaf});
      } else {
        for (const child of node.children) {
          if (!child.moving) { group+=svg(child); continue; }
          flush();
          children.push(layer(child,inherited,depth+1));
        }
      }
      flush();
      let result=indent+'<view class="'+className+'">\n'+children.join('\n')+'\n'+indent+'</view>';
      if (attrs.class==='sleepers') result=indent+'<view class="plane rail-window">\n'+result+'\n'+indent+'</view>';
      return result;
    }
    templates.push('<template name="scene-'+scene+'">\n'+layer(root,{},1)+'\n</template>');
  }
  const keys=Array.from(animations,([text,name])=>'@keyframes '+name+' {\n'+text+'\n}');
  emit('pages/home/catalog.wxml','<!-- 由 scripts/catalog-motion.mjs 从网页版插画生成 -->\n'+templates.join('\n')+'\n');
  emit('pages/home/catalog.wxss','/* 由 scripts/catalog-motion.mjs 从网页版插画生成 */\n'+styles.concat(keys).join('\n')+'\n');
}
