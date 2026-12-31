import { shuffled } from '../../js/shuffled.js';

export const LEVELS = { easy: { name: 'Easy', clues: 42 }, medium: { name: 'Medium', clues: 33 }, hard: { name: 'Hard', clues: 27 } };

const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9];
// The 20 other squares that share a row, column or box with each square.
export const PEERS = Array.from({ length: 81 }, (_, i) => Array.from({ length: 81 }, (_, k) => k).filter(k => k !== i && (
  Math.floor(k / 9) === Math.floor(i / 9) || k % 9 === i % 9
  || (Math.floor(k / 27) === Math.floor(i / 27) && Math.floor((k % 9) / 3) === Math.floor((i % 9) / 3)))));

// Calls found() with each solution until it returns true. Tries the square with the fewest options
// first, and keeps the options as bits, because making one puzzle solves dozens of grids.
function solve(grid, order, found) {
  let best = -1, options = 0, fewest = 10;
  for (let i = 0; i < 81 && fewest > 1; i++) {
    if (grid[i]) continue;
    let free = 0x3fe;
    for (const k of PEERS[i]) free &= ~(1 << grid[k]);
    let n = 0;
    for (let bits = free; bits; bits &= bits - 1) n++;
    if (n < fewest) [best, options, fewest] = [i, free, n];
  }
  if (best < 0) return found(grid);
  for (const n of order(ALL.filter(x => options & (1 << x)))) {
    grid[best] = n;
    if (solve(grid, order, found)) return true;
  }
  grid[best] = 0;
  return false;
}

export function solutions(cells, limit) {
  let n = 0;
  solve([...cells], options => options, () => ++n >= limit);
  return n;
}

export function newGame(level, rng = Math.random) {
  const cells = Array(81).fill(0);
  solve(cells, options => shuffled(options, rng), () => true);
  let clues = 81;
  for (const i of shuffled(cells.map((_, k) => k), rng)) {
    if (clues === LEVELS[level].clues) break;
    const n = cells[i];
    cells[i] = 0;
    if (solutions(cells, 2) === 1) clues--;
    else cells[i] = n;
  }
  return { given: cells.map(Boolean), cells, notes: Array.from({ length: 81 }, () => []) };
}

// n is 1-9, or 0 to clear. Putting a number in also crosses it off the notes it rules out.
export function put(s, i, n) {
  if (s.given[i]) return null;
  const notes = s.notes.map((list, k) => (k === i ? [] : n && PEERS[i].includes(k) ? list.filter(x => x !== n) : list));
  return { ...s, cells: s.cells.with(i, s.cells[i] === n ? 0 : n), notes };
}

export function note(s, i, n) {
  if (s.given[i] || s.cells[i]) return null;
  const list = s.notes[i];
  return { ...s, notes: s.notes.with(i, list.includes(n) ? list.filter(x => x !== n) : [...list, n]) };
}

export const clashes = (s, i) => s.cells[i] > 0 && PEERS[i].some(k => s.cells[k] === s.cells[i]);
export const isSolved = s => s.cells.every((n, i) => n && !clashes(s, i));
