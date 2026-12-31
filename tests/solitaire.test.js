import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, draw, move, autoMove, finish, isWon } from '../games/solitaire/rules.js';
import { undo } from '../js/cards.js';
import { seeded } from './helpers.js';

const S = 0, H = 13, C = 26; // aces of spades, hearts and clubs
const column = (up = [], down = []) => ({ up, down });
const board = (over = {}) => ({
  stock: [], waste: [], foundations: [[], [], [], []],
  tableau: Array.from({ length: 7 }, () => column()), moves: 0, history: [], ...over,
});
const columns = (...cs) => Array.from({ length: 7 }, (_, i) => cs[i] ?? column());
const t = (i, n) => ({ pile: 'tableau', i, n });
const f = i => ({ pile: 'foundation', i });
const waste = { pile: 'waste' };
const allCards = s => [s.stock, s.waste, s.foundations, s.tableau.map(c => [c.down, c.up])].flat(3).sort((a, b) => a - b);

test('the deal uses each card once', () => {
  const s = newGame(seeded(1));
  assert.deepEqual(allCards(s), Array.from({ length: 52 }, (_, i) => i));
  assert.deepEqual(s.tableau.map(c => c.down.length), [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(s.stock.length, 24);
});

test('drawing goes through the stock, then turns it over in the same order', () => {
  let s = board({ stock: [3, 2, 1] });
  for (let i = 0; i < 3; i++) s = draw(s);
  assert.deepEqual(s.waste, [1, 2, 3]);
  s = draw(s);
  assert.deepEqual([s.stock, s.waste], [[3, 2, 1], []]);
  assert.equal(draw(board()), null);
});

test('columns build down in alternating colours', () => {
  const on = (card, target) => move(board({ waste: [card], tableau: columns(column([target])) }), waste, t(0));
  assert.ok(on(H + 5, S + 6));
  assert.equal(on(C + 5, S + 6), null);
  assert.equal(on(H + 4, S + 6), null);
});

test('only a king goes to an empty column', () => {
  assert.ok(move(board({ waste: [S + 12] }), waste, t(0)));
  assert.equal(move(board({ waste: [S + 11] }), waste, t(0)), null);
});

test('foundations build up from the ace in one suit', () => {
  const s = move(board({ waste: [H + 1, H] }), waste, f(1));
  assert.ok(move(s, waste, f(1)));
  assert.equal(move(board({ waste: [H + 1] }), waste, f(1)), null);
  assert.equal(move(board({ waste: [H] }), waste, f(0)), null);
});

test('moving a run takes the whole run and turns up the next card', () => {
  const before = board({ tableau: columns(column([H + 5, S + 4], [9]), column([C + 6])) });
  const s = move(before, t(0, 0), t(1));
  assert.deepEqual(s.tableau[1].up, [C + 6, H + 5, S + 4]);
  assert.deepEqual(s.tableau[0], column([9]));
  assert.deepEqual(before.tableau[0].up, [H + 5, S + 4]);
});

test('a tap prefers the foundation and never shuffles a lone king about', () => {
  const s = autoMove(board({ waste: [H], tableau: columns(column([S + 1])) }), waste);
  assert.deepEqual(s.foundations[1], [H]);
  assert.equal(autoMove(board({ tableau: columns(column([S + 12])) }), t(0, 0)), null);
});

test('the finish starts only when nothing is hidden, then always wins', () => {
  const open = columns(column([H + 1, S]), column([S + 1, H]));
  assert.equal(finish(board({ tableau: open, stock: [C] })), null);
  assert.equal(finish(board({ tableau: open, waste: [C] })), null);
  assert.equal(finish(board({ tableau: columns(column([H + 1, S], [C]), column([S + 1, H])) })), null);
  for (let seed = 0; seed < 50; seed++) {
    // Deals all 52 cards into seven face-up columns that run down in alternating colors.
    const rng = seeded(seed), ups = Array.from({ length: 7 }, () => []);
    for (let r = 12; r >= 0; r--) for (const suit of [0, 1, 2, 3].sort(() => rng() - 0.5)) {
      const card = suit * 13 + r, spots = ups.filter(up => !up.length ? r === 12 : up.at(-1) % 13 === r + 1 && Math.floor(up.at(-1) / 13) % 2 !== suit % 2);
      spots[Math.floor(rng() * spots.length)].push(card);
    }
    let s = board({ tableau: columns(...ups.map(up => column(up))) }), sent = 0;
    for (let next; (next = finish(s)); sent++) s = next;
    assert.ok(isWon(s) && sent === 52);
  }
});

test('undo restores the exact position', () => {
  const s = newGame(seeded(2));
  assert.deepEqual(undo(draw(draw(s))), draw(s));
  assert.deepEqual(undo(draw(s)), s);
  assert.equal(undo(s), null);
});

test('four full foundations win', () => {
  const full = [0, 1, 2, 3].map(k => Array.from({ length: 13 }, (_, i) => k * 13 + i));
  assert.equal(isWon(board({ foundations: full })), true);
  assert.equal(isWon(newGame()), false);
});

test('random play never loses or copies a card', () => {
  for (let seed = 0; seed < 30; seed++) {
    const rng = seeded(seed);
    let s = newGame(rng);
    for (let k = 0; k < 200; k++) {
      const i = Math.floor(rng() * 9);
      const from = i === 8 ? waste : i === 7 ? f(Math.floor(rng() * 4)) : t(i, Math.floor(rng() * s.tableau[i].up.length));
      s = autoMove(s, from) ?? draw(s) ?? s;
      assert.equal(new Set(allCards(s)).size, 52);
      assert.equal(allCards(s).length, 52);
      assert.ok(s.tableau.every(c => c.up.length || !c.down.length));
    }
  }
});
