export const SIZE = 10;
export const SHIPS = [
  { name: 'Carrier', size: 5 },
  { name: 'Frigate', size: 4 },
  { name: 'Cruiser', size: 3 },
  { name: 'Submarine', size: 3 },
  { name: 'Patrol boat', size: 2 },
];

// The cells a ship covers, or null if it would leave the board.
export function cellsFor(ship, cell, across) {
  const x = cell % SIZE, y = Math.floor(cell / SIZE), { size } = SHIPS[ship];
  if ((across ? x : y) + size > SIZE) return null;
  return Array.from({ length: size }, (_, k) => cell + k * (across ? 1 : SIZE));
}

function randomFleet(rng) {
  const fleet = [];
  while (fleet.length < SHIPS.length) {
    const cells = cellsFor(fleet.length, Math.floor(rng() * SIZE * SIZE), rng() < 0.5);
    if (cells && !fleet.flat().some(c => cells.includes(c))) fleet.push(cells);
  }
  return fleet;
}

// `covered` hides both fleets while the phone changes hands. `last` is the
// latest shot, and `fired` means the current player has used their turn.
export function newGame(rng = Math.random) {
  return {
    phase: 'place', turn: 0, covered: true, fired: false, last: null,
    fleets: [randomFleet(rng), randomFleet(rng)], shots: [[], []],
  };
}

export const reveal = s => ({ ...s, covered: false });
export const cover = s => (s.phase === 'over' ? s : { ...s, covered: true });

const withFleet = (s, fleet) => ({ ...s, fleets: s.fleets.with(s.turn, fleet) });

export const shuffle = (s, rng = Math.random) => (s.phase === 'place' ? withFleet(s, randomFleet(rng)) : null);

export const isAcross = cells => cells[1] - cells[0] === 1;

export function place(s, ship, cell, across) {
  const cells = s.phase === 'place' && cellsFor(ship, cell, across);
  const fleet = s.fleets[s.turn];
  if (!cells || fleet.some((other, i) => i !== ship && other.some(c => cells.includes(c)))) return null;
  return withFleet(s, fleet.with(ship, cells));
}

export function ready(s) {
  if (s.phase !== 'place') return null;
  return { ...s, covered: true, turn: 1 - s.turn, phase: s.turn === 0 ? 'place' : 'play' };
}

export const isSunk = (s, player, ship) => s.fleets[player][ship].every(c => s.shots[1 - player].includes(c));

export function fire(s, cell) {
  if (s.phase !== 'play' || s.covered || s.fired || s.shots[s.turn].includes(cell)) return null;
  const foe = 1 - s.turn;
  const next = { ...s, fired: true, shots: s.shots.with(s.turn, [...s.shots[s.turn], cell]) };
  const ship = s.fleets[foe].findIndex(cells => cells.includes(cell));
  next.last = { by: s.turn, cell, hit: ship >= 0, sunk: ship >= 0 && isSunk(next, foe, ship) ? ship : null };
  if (SHIPS.every((_, i) => isSunk(next, foe, i))) next.phase = 'over';
  return next;
}

export function pass(s) {
  if (s.phase !== 'play' || !s.fired) return null;
  return { ...s, turn: 1 - s.turn, fired: false, covered: true };
}
