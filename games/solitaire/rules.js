import { suit, rank, isRed, step, lowestHome } from '../../js/cards.js';
import { shuffled } from '../../js/shuffled.js';

// A pile is { pile: 'waste' | 'foundation' | 'tableau', i, n },
// where n is the position of the lowest card picked up in a tableau column.
export function newGame(rng = Math.random) {
  const deck = shuffled(Array.from({ length: 52 }, (_, i) => i), rng);
  const tableau = Array.from({ length: 7 }, (_, i) => ({ down: deck.splice(0, i), up: deck.splice(0, 1) }));
  return { stock: deck, waste: [], foundations: [[], [], [], []], tableau, moves: 0, history: [] };
}

export function draw(s) {
  if (!s.stock.length && !s.waste.length) return null;
  const next = step(s);
  if (next.stock.length) next.waste.push(next.stock.pop());
  else {
    next.stock = next.waste.reverse();
    next.waste = [];
  }
  return next;
}

function pick(s, from) {
  if (from.pile === 'waste') return s.waste.slice(-1);
  if (from.pile === 'foundation') return s.foundations[from.i].slice(-1);
  return s.tableau[from.i].up.slice(from.n);
}

function fits(s, cards, to) {
  const card = cards[0];
  if (to.pile === 'foundation') {
    return cards.length === 1 && suit(card) === to.i && rank(card) === s.foundations[to.i].length;
  }
  if (to.pile !== 'tableau') return false;
  const { down, up } = s.tableau[to.i];
  if (!up.length) return !down.length && rank(card) === 12;
  const top = up.at(-1);
  return isRed(card) !== isRed(top) && rank(card) === rank(top) - 1;
}

export function move(s, from, to) {
  const cards = pick(s, from);
  if (!cards.length || (from.pile === to.pile && from.i === to.i) || !fits(s, cards, to)) return null;
  const next = step(s);
  if (from.pile === 'waste') next.waste.pop();
  else if (from.pile === 'foundation') next.foundations[from.i].pop();
  else {
    const column = next.tableau[from.i];
    column.up.length -= cards.length;
    if (!column.up.length && column.down.length) column.up.push(column.down.pop());
  }
  if (to.pile === 'foundation') next.foundations[to.i].push(...cards);
  else next.tableau[to.i].up.push(...cards);
  return next;
}

// What a tap does: the first useful legal move, foundations before columns.
export function autoMove(s, from) {
  const cards = pick(s, from);
  if (!cards.length) return null;
  const home = from.pile !== 'foundation' && move(s, from, { pile: 'foundation', i: suit(cards[0]) });
  if (home) return home;
  const columns = [0, 1, 2, 3, 4, 5, 6].sort((a, b) => !s.tableau[a].up.length - !s.tableau[b].up.length);
  for (const i of columns) {
    const pointless = from.pile === 'tableau' && !s.tableau[i].up.length && from.n === 0 && !s.tableau[from.i].down.length;
    const next = !pointless && move(s, from, { pile: 'tableau', i });
    if (next) return next;
  }
  return null;
}

// With the draw pile used up and every card face up, the game can't be lost. Gives the next card's trip home, or null.
export function finish(s) {
  if (s.stock.length || s.waste.length || s.tableau.some(({ down }) => down.length)) return null;
  return lowestHome(s, s.tableau.map(({ up }, i) => ({ from: { pile: 'tableau', i, n: up.length - 1 }, card: up.at(-1) })), move);
}

export const isWon = s => s.foundations.every(f => f.length === 13);
