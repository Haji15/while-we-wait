import { suit, rank, isRed, step, lowestHome } from '../../js/cards.js';
import { shuffled } from '../../js/shuffled.js';

// A pile is { pile: 'cell' | 'foundation' | 'column', i, n }, where n is the lowest card picked up in a column.
export function newGame(rng = Math.random) {
  const columns = Array.from({ length: 8 }, () => []);
  shuffled(Array.from({ length: 52 }, (_, i) => i), rng).forEach((card, i) => columns[i % 8].push(card));
  return { cells: [null, null, null, null], foundations: [[], [], [], []], columns, moves: 0, history: [] };
}

const follows = (card, on) => isRed(card) !== isRed(on) && rank(card) === rank(on) - 1;

function pick(s, from) {
  if (from.pile === 'cell') return s.cells[from.i] === null ? [] : [s.cells[from.i]];
  if (from.pile === 'foundation') return s.foundations[from.i].slice(-1);
  const run = s.columns[from.i].slice(from.n);
  return run.every((card, k) => k === 0 || follows(card, run[k - 1])) ? run : [];
}

// How many cards can move together, using the empty cells and columns to shuffle them across.
export function room(s, to) {
  const cells = s.cells.filter(card => card === null).length;
  const columns = s.columns.filter((column, i) => !column.length && !(to.pile === 'column' && to.i === i)).length;
  return (cells + 1) * 2 ** columns;
}

function fits(s, cards, to) {
  if (to.pile === 'cell') return cards.length === 1 && s.cells[to.i] === null;
  if (to.pile === 'foundation') return cards.length === 1 && suit(cards[0]) === to.i && rank(cards[0]) === s.foundations[to.i].length;
  const top = s.columns[to.i].at(-1);
  return cards.length <= room(s, to) && (top === undefined || follows(cards[0], top));
}

export function move(s, from, to) {
  const cards = pick(s, from);
  if (!cards.length || (from.pile === to.pile && from.i === to.i) || !fits(s, cards, to)) return null;
  const next = step(s);
  if (from.pile === 'cell') next.cells[from.i] = null;
  else if (from.pile === 'foundation') next.foundations[from.i].pop();
  else next.columns[from.i].length -= cards.length;
  if (to.pile === 'cell') next.cells[to.i] = cards[0];
  else if (to.pile === 'foundation') next.foundations[to.i].push(...cards);
  else next.columns[to.i].push(...cards);
  return next;
}

// What a tap does: foundation, then a column with cards, then an empty column, then a free cell.
export function autoMove(s, from) {
  const cards = pick(s, from);
  if (!cards.length) return null;
  const whole = from.pile === 'column' && from.n === 0;
  const columns = s.columns.map((column, i) => ({ pile: 'column', i, empty: !column.length }));
  const targets = [
    { pile: 'foundation', i: suit(cards[0]) }, ...columns.filter(c => !c.empty),
    ...(whole ? [] : columns.filter(c => c.empty)),
    ...(from.pile === 'cell' ? [] : [0, 1, 2, 3].map(i => ({ pile: 'cell', i }))),
  ];
  for (const to of targets) {
    const next = move(s, from, to);
    if (next) return next;
  }
  return null;
}

// Once no card lies on a lower one, the game can't be lost. Gives the next card's trip home, or null.
export function finish(s) {
  if (s.columns.some(column => column.some((card, k) => k && rank(card) > rank(column[k - 1])))) return null;
  return lowestHome(s, [...s.columns.map((column, i) => ({ from: { pile: 'column', i, n: column.length - 1 }, card: column.at(-1) })),
    ...s.cells.map((card, i) => ({ from: { pile: 'cell', i }, card: card ?? undefined }))], move);
}

export const isWon = s => s.foundations.every(f => f.length === 13);
