import test from 'node:test';
import assert from 'node:assert/strict';
import * as Five from '../games/fivedice/rules.js';
import * as Liar from '../games/liarsdice/rules.js';
import * as Eights from '../games/crazyeights/rules.js';
import { seeded } from './helpers.js';

const row = id => [...Five.UPPER, ...Five.LOWER].find(r => r.id === id);

test('five dice: every row scores the right dice', () => {
  for (const [id, dice, points] of [
    ['threes', [3, 3, 1, 3, 6], 9], ['sixes', [1, 2, 3, 4, 5], 0], ['three', [4, 4, 4, 1, 2], 15], ['three', [4, 4, 1, 1, 2], 0],
    ['four', [2, 2, 2, 2, 6], 14], ['house', [5, 5, 2, 2, 2], 25], ['house', [5, 5, 5, 5, 2], 0], ['house', [5, 5, 5, 5, 5], 0],
    ['small', [1, 2, 3, 4, 4], 30], ['small', [3, 4, 5, 6, 1], 30], ['small', [1, 2, 3, 5, 6], 0], ['large', [6, 5, 4, 3, 2], 40],
    ['large', [1, 2, 3, 4, 6], 0], ['five', [6, 6, 6, 6, 6], 50], ['chance', [1, 2, 3, 4, 6], 16],
  ]) assert.equal(row(id).score(dice), points, `${id} ${dice}`);
});

test('five dice: three rolls, held dice stay, and each row is used once', () => {
  let s = Five.newGame(['Ann', 'Bo']);
  assert.equal(Five.score(s, 'chance'), null);
  assert.equal(Five.hold(s, 0), null);
  s = Five.hold(Five.roll(s, () => 0), 0);
  s = Five.roll(Five.roll(s, () => 0.99), () => 0.99);
  assert.deepEqual([s.dice, s.rolls, Five.roll(s), Five.hold(s, 1)], [[1, 6, 6, 6, 6], 0, null, null]);
  s = Five.score(s, 'sixes');
  assert.deepEqual([s.players[0].card, s.turn, s.dice, s.rolls], [{ sixes: 24 }, 1, null, 3]);
  s = Five.score(Five.roll(s), 'chance');
  assert.equal(Five.score(Five.roll(s), 'sixes'), null);
});

test('five dice: the bonus, and a full game with a winner', () => {
  assert.deepEqual(Five.totals({ card: { sixes: 30, fives: 20, fours: 12, ones: 1 } }), { top: 63, bonus: 35, total: 98 });
  const rng = seeded(1);
  let s = Five.newGame(['a', 'b', 'c']);
  for (const { id } of [...Five.UPPER, ...Five.LOWER]) for (let p = 0; p < 3; p++) s = Five.score(Five.roll(s, rng), id);
  const all = s.players.map(p => Five.totals(p).total);
  assert.deepEqual(s.winners.map(i => all[i]), s.winners.map(() => Math.max(...all)));
  assert.equal(Five.roll(s), null);
});

const liar = (...hands) => ({ ...Liar.newGame(hands.map((_, i) => `P${i}`)), players: hands.map((dice, i) => ({ name: `P${i}`, dice })), covered: false });

test('liar’s dice: bids must go up and stay possible', () => {
  let s = liar([1, 2, 3], [4, 5, 6]);
  assert.equal(Liar.call(s), null);
  assert.equal(Liar.bid(s, 7, 1), null);
  s = Liar.bid(s, 2, 4);
  assert.deepEqual([s.turn, s.covered, Liar.bid(s, 3, 1)], [1, true, null]);
  for (const [count, face, ok] of [[2, 4, false], [2, 3, false], [1, 6, false], [2, 5, true], [3, 1, true], [2, 7, false], [2.5, 5, false]]) {
    assert.equal(Liar.canBid(s, count, face), ok, `${count} ${face}`);
  }
});

test('liar’s dice: the right player loses a die', () => {
  const s = liar([4, 4], [4, 1]);
  const honest = Liar.call(Liar.reveal(Liar.bid(s, 3, 4)));
  assert.deepEqual(honest.result, { actual: 3, caller: 1, loser: 1 });
  const bluff = Liar.call(Liar.reveal(Liar.bid(s, 4, 4)));
  assert.equal(bluff.result.loser, 0);
  const round = Liar.next(bluff);
  assert.deepEqual([round.players.map(p => p.dice.length), round.turn, round.covered], [[1, 2], 0, true]);
  const end = Liar.next(Liar.call(Liar.reveal(Liar.bid(liar([1], [2, 2]), 3, 6))));
  assert.deepEqual([end.phase, end.turn], ['over', 1]);
});

test('liar’s dice: random games end with one player holding dice', () => {
  for (let seed = 0; seed < 100; seed++) {
    const rng = seeded(seed);
    let s = Liar.newGame(['a', 'b', 'c', 'd'].slice(0, 2 + (seed % 3)), rng);
    while (s.phase !== 'over') {
      if (s.phase === 'reveal') s = Liar.next(s, rng);
      else {
        s = Liar.reveal(s);
        const raise = s.bid ? [s.bid.face < 6 ? s.bid.count : s.bid.count + 1, (s.bid.face % 6) + 1] : [1, 1];
        s = (rng() < 0.7 && Liar.bid(s, ...raise)) || Liar.call(s) || Liar.bid(s, ...raise);
      }
      assert.ok(s.players[s.turn].dice.length > 0 || s.phase === 'reveal');
    }
    assert.equal(s.players.filter(p => p.dice.length).length, 1);
  }
});

const [S8, H8, H3, S3, C5] = [7, 20, 15, 2, 30];
const eights = (hands, over) => ({
  ...Eights.newGame(hands.map((_, i) => `P${i}`)), players: hands.map((hand, i) => ({ name: `P${i}`, hand })), discard: [H3], suit: 1, covered: false, ...over,
});

test('crazy eights: follow suit or number, and an eight picks the suit', () => {
  const s = eights([[S3, C5, S8], [H8, 1]]);
  assert.deepEqual([S3, C5, S8].map(c => Eights.canPlay(s, c)), [true, false, true]);
  assert.equal(Eights.play(s, C5), null);
  assert.equal(Eights.play(s, S8), null);
  const next = Eights.play(s, S8, 2);
  assert.deepEqual([next.suit, next.turn, next.covered, Eights.canPlay(next, C5)], [2, 1, true, true]);
  assert.deepEqual(Eights.play(eights([[S3], [1]]), S3).winners, [0]);
});

test('crazy eights: draw one card, then play it or pass', () => {
  const s = eights([[C5], [1]], { stock: [S3], discard: [9, H3] });
  assert.equal(Eights.skip(s), null);
  const drew = Eights.draw(s);
  assert.deepEqual([drew.players[0].hand, Eights.draw(drew)], [[C5, S3], null]);
  assert.equal(Eights.skip(drew).turn, 1);
  assert.deepEqual(Eights.draw({ ...s, stock: [] }).players[0].hand, [C5, 9]);
});

test('crazy eights: when nobody can go, the fewest cards wins', () => {
  let s = eights([[C5, 31], [32], [33]], { stock: [], discard: [H3] });
  for (let i = 0; i < 3; i++) s = Eights.skip(Eights.reveal(s));
  assert.deepEqual(s.winners, [1, 2]);
});

test('crazy eights: random games keep all 52 cards and always finish', () => {
  for (let seed = 0; seed < 200; seed++) {
    const rng = seeded(seed);
    let s = Eights.newGame(['a', 'b', 'c', 'd'].slice(0, 2 + (seed % 3)), rng), n = 0;
    while (!s.winners) {
      assert.ok(n++ < 5000, `seed ${seed} never ends`);
      s = Eights.reveal(s);
      const card = s.players[s.turn].hand.find(c => Eights.canPlay(s, c));
      s = (card !== undefined && Eights.play(s, card, Math.floor(rng() * 4))) || Eights.draw(s, rng) || Eights.skip(s);
      const cards = [...s.stock, ...s.discard, ...s.players.flatMap(p => p.hand)];
      assert.deepEqual([cards.length, new Set(cards).size], [52, 52]);
    }
  }
});
