import { randomInt } from 'node:crypto';
import { roleCounts, validateRoles } from './dist/identity-rules.js';

function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), {status});
}

export const gestures = Object.freeze([
  // 头部和脸部
  '摸一下左耳', '摸一下右耳', '轻点两下鼻尖', '挠一下头', '摸一下下巴',
  '用手背轻碰脸颊', '手掌贴一下额头', '捏一下鼻梁', '指尖轻扫眉毛', '轻揉太阳穴',

  // 脸旁手势
  '单手托腮两秒', '双手捧脸两秒', '握拳托住下巴', '手掌拢在耳后', '掩嘴打个哈欠',
  '用手在脸旁扇风', '食指竖在唇前', '用手在眉前遮阳', '食指在脸旁画圈', '用手捋一下后脑勺',

  // 肩颈和手臂
  '双手交叉抱臂', '轻拍两下肩膀', '连续耸肩两次', '单手揉揉后颈', '用手轻拍胸口',
  '一手握住另一只手腕', '用手搓两下前臂', '一手托住另一侧手肘', '低头假装看手表', '歪头靠向肩膀',

  // 双手配合
  '双手合十两秒', '十指交叉向前伸', '搓两下手心', '握拳轻碰另一只手掌', '双手掌心朝上摊开',
  '双手指尖相对搭塔', '两根食指比个 X', '两只小指勾一下', '双手拇指互相绕圈', '轻拍两下手背',

  // 桌面和手指
  '食指轻敲桌面两下', '手掌在桌面画圈', '两指在桌面走三步', '双手平放桌上再翻掌', '拇指和食指比心',
  '用手比个 OK', '食指和中指比个 V', '竖起大拇指', '比个打电话的手势', '握拳后慢慢张开'
]);

export function drawMission(players) {
  const candidates = players.filter(player => player.role === '好人');
  return {
    target:candidates[randomInt(candidates.length)].name,
    gesture:gestures[randomInt(gestures.length)]
  };
}

export function deal(names, mode = 'killer', roles) {
  check(Array.isArray(names), '请提供玩家名单');
  const counts = mode === 'roles'
    ? validateRoles(names.length, roles).map(({name, count}) => [name, count])
    : Object.entries(roleCounts(mode, names.length));
  check([...names].every(name => typeof name === 'string' && name.trim()) &&
    new Set(names).size === names.length, '请使用不同的昵称');

  const deck = counts.flatMap(([role, count]) => Array(count).fill(role));
  const players = names.map(name => {
    const [role] = deck.splice(randomInt(deck.length), 1);
    return {name, role};
  });
  return mode === 'killer' ? {players, mission:drawMission(players)} : {players};
}

export function view(state, name) {
  const player = state.players.find(p => p.name === name);
  check(player, '你没有参与本局游戏', 403);
  const card = {phase:'dealt', role:player.role};
  if (state.mission && (player.role === '老板' || player.role === '杀手')) {
    card.gesture = state.mission.gesture;
    if (player.role === '老板') card.target = state.mission.target;
  }
  return card;
}
