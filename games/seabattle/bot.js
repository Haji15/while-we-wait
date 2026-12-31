import { SIZE, SHIPS, cellsFor, isSunk } from './rules.js';

// All the computer may know: where it fired, what that hit, and which ships it was told it sank.
export function seen(s) {
  const foe = 1 - s.turn, sunk = s.fleets[foe].filter((_, i) => isSunk(s, foe, i)).flat();
  return {
    tried: new Set(s.shots[s.turn]), sunk: new Set(sunk),
    hits: s.shots[s.turn].filter(cell => !sunk.includes(cell) && s.fleets[foe].some(cells => cells.includes(cell))),
    left: SHIPS.flatMap((_, i) => (isSunk(s, foe, i) ? [] : [i])),
  };
}

const beside = cell => [cell % SIZE > 0 && cell - 1, cell % SIZE < SIZE - 1 && cell + 1, cell >= SIZE && cell - SIZE, cell < SIZE * (SIZE - 1) && cell + SIZE].filter(n => n !== false);

export function choose(s, level, rng = Math.random) {
  const { tried, sunk, hits, left } = seen(s), pick = list => list[Math.floor(rng() * list.length)];
  const open = Array.from({ length: SIZE * SIZE }, (_, i) => i).filter(i => !tried.has(i));
  if (level !== 'hard') {
    const near = hits.flatMap(beside).filter(cell => !tried.has(cell));
    if (near.length && (level === 'medium' || rng() < 0.4)) {
      // Two hits in a line point the way.
      const inLine = near.filter(cell => hits.some(hit => beside(hit).includes(cell) && hits.includes(2 * hit - cell)));
      return pick(level === 'medium' && inLine.length ? inLine : near);
    }
    // Every ship covers squares of both colors of a checkerboard, so medium only searches one.
    const half = open.filter(cell => ((cell / SIZE | 0) + cell) % 2);
    return pick(level === 'medium' && half.length ? half : open);
  }
  // Counts every way each ship still afloat could lie, and fires where most of them overlap.
  const heat = Array(SIZE * SIZE).fill(0);
  for (const ship of left) {
    for (const across of [true, false]) {
      for (let at = 0; at < SIZE * SIZE; at++) {
        const cells = cellsFor(ship, at, across);
        if (!cells || cells.some(cell => sunk.has(cell) || (tried.has(cell) && !hits.includes(cell)))) continue;
        const weight = 50 ** cells.filter(cell => hits.includes(cell)).length; // a spot that explains a hit counts far more
        for (const cell of cells) heat[cell] += weight;
      }
    }
  }
  const top = Math.max(...open.map(cell => heat[cell]));
  return pick(open.filter(cell => heat[cell] === top));
}
