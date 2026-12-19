export const identityModes = {
  killer: {title:'笨蛋杀手', path:'/games/killer', image:'killer.webp'},
  sgs: {title:'三国杀身份抽取', path:'/tools/sgs', image:'sgs.svg'}
};

// Each row lists 主公、忠臣、反贼、内奸 in that order.
const sgs = {
  5:  [1, 1, 2, 1],
  6:  [1, 1, 3, 1],
  7:  [1, 2, 3, 1],
  8:  [1, 2, 4, 1],
  9:  [1, 3, 4, 1],
  10: [1, 3, 4, 2]
};

export function roleCounts(mode, capacity) {
  if (!Number.isInteger(capacity) || capacity < 5 || capacity > 10) {
    throw Object.assign(new Error('需要 5 至 10 人才能开局'), {status:400});
  }
  if (mode === 'killer') return {老板:1, 杀手:1, 好人:capacity - 2};
  if (mode === 'sgs') {
    const [主公, 忠臣, 反贼, 内奸] = sgs[capacity];
    return {主公, 忠臣, 反贼, 内奸};
  }
  throw Object.assign(new Error('未知的身份分配模式'), {status:400});
}
