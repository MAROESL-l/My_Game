export function minCount(players, bids, face) {
  const last = bids.at(-1);
  if (!last) return face === 1 ? players : players + 1;
  return face > last.face ? last.count : last.count + 1;
}
