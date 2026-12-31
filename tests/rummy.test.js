import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, next, reveal, draw, canTake, take, meld, add, discard, isMeld, total, worth, down, reach } from '../games/rummy/rules.js';
import { choose, act } from '../games/rummy/bot.js';
import { seeded } from './helpers.js';

const S = 0, H = 13, C = 26, D = 39; // aces
const table = (hands, over = {}) => ({ ...reveal(newGame(hands.map((_, i) => 'abcd'[i]), seeded(1))), players: hands.map((hand, i) => ({ name: 'abcd'[i], score: 0, hand })), discard: [D + 12], stock: [C + 11, C + 10, C + 9], ...over });
const all = s => [...s.stock, ...s.discard, ...s.melds.flat(), ...s.players.flatMap(p => p.hand)].sort((a, b) => a - b);

test('rummy: sets, runs and what is neither', () => {
  for (const good of [[S + 4, H + 4, D + 4], [S, S + 1, S + 2], [H + 12, H + 10, H + 11, H + 9], [S, S + 12, S + 11], Array.from({ length: 13 }, (_, i) => C + i)]) assert.ok(isMeld(good), good.join());
  // Too short, around the corner, across two suits, and a gap.
  for (const bad of [[S, S + 1], [S + 12, S, S + 1], [S + 1, S + 11, S + 12, S], [S + 11, S + 12, H], [S, S + 1, S + 3]]) assert.equal(isMeld(bad), false, bad.join());
});

test('rummy: an ace is 15, or 1 in a low run', () => {
  assert.equal(total([S, H + 9, C + 12, D + 4]), 40);
  assert.deepEqual([[S, S + 1, S + 2], [S + 11, S + 12, S], [S, H, C]].map(row => worth(S, row)), [1, 15, 15]);
});

test('rummy: two get thirteen cards, three or four get seven', () => {
  for (const [n, size] of [[2, 13], [3, 7], [4, 7]]) {
    const s = newGame(Array(n).fill('x'), seeded(n));
    assert.ok(s.players.every(p => p.hand.length === size));
    assert.deepEqual(all(s), Array.from({ length: 52 }, (_, i) => i));
  }
});

test('rummy: a turn is draw, then put down and add, then discard', () => {
  let s = table([[S + 2, S + 3, S + 4, S + 5, H + 8, C], [H, H + 1, D + 6]]);
  assert.equal(meld(s, [S + 2, S + 3, S + 4]), null); // not before drawing
  assert.equal(discard(s, C), null);
  s = take(s);
  assert.deepEqual([s.fresh, s.must], [[D + 12], null]);
  assert.equal(draw(s), null); // only one go
  assert.equal(discard(s, D + 12), null); // it was just taken
  s = meld(s, [S + 4, S + 2, S + 3]);
  assert.equal(add(s, [H + 8], 0), null);
  s = add(s, [S + 5], 0);
  assert.deepEqual(s.melds, [[S + 2, S + 3, S + 4, S + 5]]);
  s = discard(s, H + 8);
  assert.deepEqual([s.turn, s.covered, s.drawn, s.discard.at(-1), s.fresh], [1, true, false, H + 8, []]);
  assert.equal(draw(s), null); // still covered
  assert.deepEqual(draw(reveal(s)).fresh, [C + 9]);
});

test('rummy: taking from down the pile brings everything above, and that card must be played first', () => {
  const pile = { discard: [D + 12, S + 4, H + 10, D] };
  let s = table([[H + 4, C + 4, S + 7, S + 8, S + 9], [H, D + 6]], pile);
  assert.deepEqual([0, 1, 2, 3, 4].map(i => canTake(s, i)), [false, true, false, true, false]);
  assert.equal(take(s, 0), null);
  s = take(s, 1);
  assert.deepEqual([s.discard, s.fresh, s.must, s.players[0].hand.length], [[D + 12], [S + 4, H + 10, D], S + 4, 8]);
  assert.equal(discard(s, C + 4), null);
  assert.equal(meld(s, [S + 7, S + 8, S + 9]), null); // a good run, but not with the card that was taken
  s = meld(s, [S + 4, H + 4, C + 4]);
  assert.equal(s.must, null);
  assert.ok(meld(s, [S + 7, S + 8, S + 9]));
  assert.equal(discard(s, D).discard.at(-1), D); // the others may stay or go
});

test('rummy: a card taken from down the pile can join the table, with a card from hand in between', () => {
  const run = [S + 4, S + 5, S + 6];
  assert.deepEqual(reach(run, S + 8, [S + 7]), [S + 8, S + 7]);
  assert.equal(reach(run, S + 8, [S + 9]), null);
  assert.deepEqual(reach([H + 9, H + 10, H + 11], H, [H + 12]), [H, H + 12]);
  let s = table([[S + 7, C], [H]], { melds: [run], owner: { [S + 4]: 1, [S + 5]: 1, [S + 6]: 1 }, discard: [S + 8, D + 3] });
  s = take(s, 0);
  assert.equal(add(s, [S + 7], 0), null);
  s = add(s, [S + 8, S + 7], 0);
  assert.deepEqual([down(s, 0), down(s, 1), s.melds[0]], [17, 18, [S + 4, S + 5, S + 6, S + 7, S + 8]]); // points go to whoever played each card
});

test('rummy: going out scores what everyone put down, less what they hold', () => {
  const over = { drawn: true, players: [{ name: 'a', score: 460, hand: [S, H, C] }, { name: 'b', score: 0, hand: [H + 12, H + 4] }] };
  const s = meld(table([[], []], over), [S, H, C]);
  assert.deepEqual([s.result.gained, s.players.map(p => p.score), s.winners], [[45, -15], [505, -15], [0]]);
  assert.equal(next(s), null);
  const t = discard(table([[S], [H + 1]], { drawn: true, taken: S }), S); // the only card left can always go
  assert.deepEqual([t.result.gained, t.winners], [[0, -2], null]);
  assert.equal(next(t, seeded(2)).turn, 1); // the other player starts the next hand
});

test('rummy: an empty deck means taking a discard, and a hand nobody can play ends after three turns each', () => {
  const s = table([[H + 1], [C + 1]], { stock: [], players: [{ name: 'a', score: 520, hand: [H + 1] }, { name: 'b', score: 520, hand: [C + 1] }] });
  assert.equal(draw(s), null);
  const swap = now => { const got = take(reveal(now)); return discard(got, got.players[got.turn].hand.find(card => card !== got.taken)); };
  let t = s;
  for (let k = 0; k < 5; k++) t = swap(t);
  assert.equal(t.result, null);
  assert.equal(swap({ ...t, stock: [C + 9] }).result, null); // only once the deck is empty
  assert.ok(swap(t).result);
});

test('rummy: a shared lead plays on', () => {
  const t = discard(table([[], []], { drawn: true, players: [{ name: 'a', score: 510, hand: [S] }, { name: 'b', score: 512, hand: [H + 1] }] }), S);
  assert.deepEqual([t.players.map(p => p.score), t.winners], [[510, 510], null]);
  assert.ok(next(t));
});

test('rummy: whole games keep all 52 cards and always finish', () => {
  for (let seed = 0; seed < 30; seed++) {
    const rng = seeded(seed), many = 2 + seed % 3;
    let s = newGame(Array(many).fill('x'), rng), steps = 0;
    while (!s.winners && steps++ < 20000) {
      s = s.result ? next(s, rng) : act(reveal(s), choose(reveal(s), ['easy', 'medium', 'hard'][seed % 3], rng));
      assert.equal(new Set(all(s)).size, 52);
      assert.equal(Object.keys(s.owner).length, s.melds.flat().length);
    }
    assert.ok(s.winners);
  }
});

test('rummy: hard beats easy', () => {
  let won = 0;
  for (let g = 0; g < 10; g++) {
    const rng = seeded(g + 90);
    let s = newGame(['x', 'x'], rng);
    while (!s.winners) s = s.result ? next(s, rng) : act(reveal(s), choose(reveal(s), s.turn === g % 2 ? 'hard' : 'easy', rng));
    if (s.winners[0] === g % 2) won++;
  }
  assert.ok(won >= 8, `${won} of 10`);
});
