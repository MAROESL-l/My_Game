// 来源 dist/setup.js，由 scripts/sync-miniprogram.mjs 同步。
function clean(list) {
  return list.map(text => text.trim()).filter(Boolean);
}

function seatNames(slots) {
  const names = slots.map(name => name.trim());
  const used = new Set(names.filter(Boolean));
  let spare = slots.length + 1;
  return names.map((name, index) => {
    if (name) return name;
    let generated = '玩家' + (index + 1);
    while (used.has(generated)) generated = '玩家' + spare++;
    used.add(generated);
    return generated;
  });
}

module.exports = { clean, seatNames };
