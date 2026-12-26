// 来源 dist/merge-rules.js，由 scripts/sync-miniprogram.mjs 同步。
const size = 4;
const indexOf = {
  left:  (line, i) => line * size + i,
  right: (line, i) => line * size + (size - 1 - i),
  up:    (line, i) => i * size + line,
  down:  (line, i) => (size - 1 - i) * size + line
};

function spawn(cells, random) {
  const empty = [];
  cells.forEach((value, i) => { if (!value) empty.push(i); });
  if (!empty.length) return -1;
  const index = empty[Math.floor(random() * empty.length)];
  cells[index] = random() < .9 ? 2 : 4;
  return index;
}

function createMerge(random = Math.random) {
  const cells = Array(size * size).fill(0);
  spawn(cells, random);
  spawn(cells, random);
  return {cells, score:0};
}

function moveMerge(state, direction, random = Math.random) {
  const index = indexOf[direction];
  const cells = Array(size * size).fill(0);
  const slides = [];
  const merged = [];
  let score = state.score;

  // Read from the leading edge. Consume each pair together so its sum cannot merge again.
  for (let line = 0; line < size; line++) {
    const sources = [];
    for (let i = 0; i < size; i++) {
      const from = index(line, i);
      if (state.cells[from]) sources.push(from);
    }
    let target = 0;
    for (let i = 0; i < sources.length; i++) {
      const from = sources[i];
      const value = state.cells[from];
      const to = index(line, target++);
      slides.push({from, to, value});
      cells[to] = value;
      const next = sources[i + 1];
      if (next !== undefined && state.cells[next] === value) {
        slides.push({from:next, to, value});
        i++;
        cells[to] += value;
        score += cells[to];
        merged.push(to);
      }
    }
  }

  const changed = slides.some(({from, to}) => from !== to);
  const spawned = changed ? spawn(cells, random) : -1;
  return {cells, score, changed, slides, merged, spawned};
}

function canMove(cells) {
  return cells.some(Boolean) && cells.some((value, i) =>
    !value || value === cells[i + size] || (i % size !== size - 1 && value === cells[i + 1])
  );
}

module.exports = { createMerge, moveMerge, canMove };
