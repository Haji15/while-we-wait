// These fit the width of a phone held upright, so they only scroll down. Custom boards can be wider.
export const SIZES = {
  small: { name: 'Small', w: 8, h: 10, mines: 10 },
  medium: { name: 'Medium', w: 9, h: 15, mines: 22 },
  large: { name: 'Large', w: 10, h: 22, mines: 44 },
};

export const MIN_SIDE = 5;
export const MAX_SIDE = 30;
export const maxMines = (w, h) => w * h - 9; // the first tap and its neighbours stay clear

export function customSize(w, h, mines) {
  const side = n => Number.isInteger(n) && n >= MIN_SIDE && n <= MAX_SIDE;
  if (!side(w) || !side(h) || !Number.isInteger(mines) || mines < 1 || mines > maxMines(w, h)) return null;
  return { w, h, mines };
}

export function newGame({ w, h, mines }) {
  const blank = () => Array(w * h).fill(false);
  return { w, h, mines, mine: null, opened: blank(), flagged: blank(), status: 'playing', hit: null };
}

export function neighbours({ w, h }, i) {
  const x = i % w, y = Math.floor(i / w), out = [];
  for (let ny = Math.max(0, y - 1); ny <= Math.min(h - 1, y + 1); ny++) {
    for (let nx = Math.max(0, x - 1); nx <= Math.min(w - 1, x + 1); nx++) {
      if (nx !== x || ny !== y) out.push(ny * w + nx);
    }
  }
  return out;
}

export const count = (s, i) => neighbours(s, i).filter(n => s.mine[n]).length;

function layMines(s, first, rng) {
  const safe = new Set([first, ...neighbours(s, first)]);
  const spots = s.opened.map((_, i) => i).filter(i => !safe.has(i));
  const mine = Array(s.w * s.h).fill(false);
  for (let left = s.mines; left > 0; left--) {
    mine[spots.splice(Math.floor(rng() * spots.length), 1)[0]] = true;
  }
  return mine;
}

export function open(s, i, rng = Math.random) {
  if (s.status !== 'playing' || s.opened[i] || s.flagged[i]) return null;
  const next = { ...s, opened: [...s.opened], mine: s.mine ?? layMines(s, i, rng) };
  if (next.mine[i]) return { ...next, status: 'lost', hit: i };
  const queue = [i];
  while (queue.length) {
    const cell = queue.pop();
    if (next.opened[cell] || next.flagged[cell]) continue;
    next.opened[cell] = true;
    if (count(next, cell) === 0) queue.push(...neighbours(next, cell));
  }
  if (next.opened.filter(Boolean).length === s.w * s.h - s.mines) next.status = 'won';
  return next;
}

export function flag(s, i) {
  if (s.status !== 'playing' || s.opened[i]) return null;
  return { ...s, flagged: s.flagged.with(i, !s.flagged[i]) };
}

export const allFlagged = s => s.status === 'playing' && s.mine !== null && s.flagged.filter(Boolean).length === s.mines;

// Opens every square without a flag. One wrong flag means one of those squares is a mine.
export function openRest(s) {
  if (!allFlagged(s)) return null;
  const hit = s.mine.findIndex((mine, i) => mine && !s.flagged[i]);
  if (hit >= 0) return { ...s, status: 'lost', hit };
  return { ...s, opened: s.flagged.map(flagged => !flagged), status: 'won' };
}
