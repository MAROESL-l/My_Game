import { randomInt } from 'node:crypto';
import { roleCounts, validateRoles } from './dist/identity-rules.js';

function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), {status});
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
  return {players};
}

export function view(state, name) {
  const player = state.players.find(p => p.name === name);
  check(player, '你没有参与本局游戏', 403);
  return {phase:'dealt', role:player.role};
}
