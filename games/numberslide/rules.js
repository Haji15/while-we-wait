// Squares are 0-15 from the top left. Each line starts at the wall the tiles slide towards.
const LINES = {
  left: (k, j) => k * 4 + j, right: (k, j) => k * 4 + 3 - j, up: (k, j) => j * 4 + k, down: (k, j) => (3 - j) * 4 + k,
};

function addTile(s, rng) {
  const free = Array.from({ length: 16 }, (_, i) => i).filter(i => !s.tiles.some(tile => tile.at === i));
  const tile = { id: s.nextId, value: rng() < 0.9 ? 2 : 4, at: free[Math.floor(rng() * free.length)] };
  return { ...s, tiles: [...s.tiles, tile], nextId: s.nextId + 1 };
}

export const newGame = (rng = Math.random) => addTile(addTile({ tiles: [], gone: [], nextId: 1, score: 0, over: false }, rng), rng);

function push(s, way) {
  const tiles = [], gone = [];
  let score = s.score, moved = false;
  for (let k = 0; k < 4; k++) {
    let last = null, place = 0;
    for (let j = 0; j < 4; j++) {
      const tile = s.tiles.find(t => t.at === LINES[way](k, j));
      if (!tile) continue;
      if (last && !last.merged && last.value === tile.value) {
        last.value *= 2;
        last.merged = true;
        score += last.value;
        gone.push({ ...tile, at: last.at }); // still drawn while it slides under the other
        moved = true;
        continue;
      }
      last = { id: tile.id, value: tile.value, at: LINES[way](k, place++) };
      moved ||= last.at !== tile.at;
      tiles.push(last);
    }
  }
  return moved ? { ...s, tiles: tiles.map(({ merged, ...tile }) => tile), gone, score } : null;
}

export function slide(s, way, rng = Math.random) {
  const pushed = push(s, way);
  if (!pushed) return null;
  const next = addTile(pushed, rng);
  next.over = Object.keys(LINES).every(w => !push(next, w));
  return next;
}

export const best = s => Math.max(...s.tiles.map(tile => tile.value));
