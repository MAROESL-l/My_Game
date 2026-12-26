// 来源 dist/identity-rules.js，由 scripts/sync-miniprogram.mjs 同步。
const identityModes = {
  killer: {title:'笨蛋杀手', path:'/games/killer', image:'killer.webp'},
  sgs: {title:'三国杀身份抽取', path:'/tools/sgs', image:'sgs.svg'},
  roles: {title:'自定义身份抽取', path:'/tools/roles', image:'catalog-roles.svg'}
};

function invalid(message) {
  throw Object.assign(new Error(message), {status:400});
}

function validateRoles(capacity, roles) {
  if (!Number.isInteger(capacity) || capacity < 2 || capacity > 32) invalid('请选择 2 至 32 人');
  if (!Array.isArray(roles) || !roles.length || roles.length > 32) invalid('请设置 1 至 32 种身份');

  const seen = new Set();
  let total = 0;
  const result = Array.from(roles, (row, index) => {
    const name = typeof row?.name === 'string' ? row.name.trim() : '';
    const count = row?.count;
    if (!name) invalid(`请填写第 ${index + 1} 种身份的名称`);
    if (name.length > 16) invalid('身份名称最多 16 个字符');
    if (seen.has(name)) invalid('身份名称重复，请合并张数或修改名称');
    if (!Number.isInteger(count) || count < 1 || count > 32) {
      invalid(`第 ${index + 1} 种身份的张数应为 1 至 32 的整数`);
    }
    seen.add(name);
    total += count;
    return {name, count};
  });
  if (total < capacity) invalid(`还差 ${capacity - total} 张身份牌`);
  if (total > capacity) invalid(`多了 ${total - capacity} 张身份牌`);
  return result;
}

// Each row lists 主公、忠臣、反贼、内奸 in that order.
const sgs = {
  5:  [1, 1, 2, 1],
  6:  [1, 1, 3, 1],
  7:  [1, 2, 3, 1],
  8:  [1, 2, 4, 1],
  9:  [1, 3, 4, 1],
  10: [1, 3, 4, 2]
};

function roleCounts(mode, capacity) {
  if (!Number.isInteger(capacity) || capacity < 5 || capacity > 10) {
    invalid('需要 5 至 10 人才能开局');
  }
  if (mode === 'killer') return {老板:1, 杀手:1, 好人:capacity - 2};
  if (mode === 'sgs') {
    const [主公, 忠臣, 反贼, 内奸] = sgs[capacity];
    return {主公, 忠臣, 反贼, 内奸};
  }
  invalid('未知的身份分配模式');
}

module.exports = { identityModes, validateRoles, roleCounts };
