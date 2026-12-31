import test from 'node:test';
import assert from 'node:assert/strict';
import * as Checkers from '../games/checkers/rules.js';
import * as Four from '../games/fourinarow/rules.js';
import * as Reversi from '../games/reversi/rules.js';
import * as Mancala from '../games/mancala/rules.js';
import * as Dots from '../games/dotsandboxes/rules.js';
import { seeded } from './helpers.js';

const pick = (list, rng) => list[Math.floor(rng() * list.length)];
const sum = list => list.reduce((a, b) => a + b, 0);

// Published counts of every possible game after so many moves. A jump sequence is one move.
test('checkers matches the published move counts', () => {
  const walk = (s, depth) => (depth === 0 ? 1 : sum(Checkers.moves(s).map(m => {
    const next = Checkers.move(s, m.from, m.to);
    return walk(next, next.chain === null ? depth - 1 : depth);
  })));
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(d => walk(Checkers.newGame(), d)), [7, 49, 302, 1469, 7361, 36768]);
});

const checkers = (pieces, turn = 0) => {
  const board = Array(64).fill(null);
  for (const [i, player, king = false] of pieces) board[i] = { player, king };
  return { ...Checkers.newGame(), board, turn };
};

test('checkers: jumps are forced, chain together, and stop on being crowned', () => {
  let s = checkers([[42, 0], [55, 0], [35, 1], [21, 1], [1, 1]]);
  assert.deepEqual(Checkers.moves(s).map(m => m.to), [28]);
  s = Checkers.move(s, 42, 28);
  assert.deepEqual([s.turn, s.chain, Checkers.moves(s).map(m => m.to)], [0, 28, [14]]);
  s = Checkers.move(s, 28, 14);
  assert.deepEqual([s.turn, s.chain], [1, null]);
  const crowned = Checkers.move(checkers([[17, 0], [10, 1], [12, 1]]), 17, 3);
  assert.deepEqual([crowned.board[3].king, crowned.turn], [true, 1]);
});

test('checkers: a player with no moves loses, and endless king moves draw', () => {
  assert.equal(Checkers.move(checkers([[42, 0], [35, 1]]), 42, 28).winner, 0);
  const s = { ...checkers([[62, 0, true], [1, 1, true]]), quiet: 79 };
  assert.equal(Checkers.move(s, 62, 55).winner, 'draw');
});

test('four in a row: every direction wins, full columns refuse, a full board draws', () => {
  const play = cols => [...cols].reduce((s, c) => Four.drop(s, Number(c)), Four.newGame());
  for (const game of ['0101010', '0011223', '01123223353', '65543443313']) {
    const s = play(game);
    assert.equal(s.winner, 0, game);
    assert.ok(s.line.length >= 4);
    assert.equal(Four.drop(s, 6), null);
  }
  assert.equal(Four.drop(play('000000'), 0), null);
  let draws = 0;
  for (let seed = 0; seed < 3000 && !draws; seed++) {
    const rng = seeded(seed);
    let s = Four.newGame();
    while (s.winner === null) s = Four.drop(s, Math.floor(rng() * 7)) ?? s;
    if (s.winner === 'draw') {
      draws++;
      assert.ok(!s.board.includes(null));
    }
  }
  assert.equal(draws, 1);
});

test('reversi matches the published move counts', () => {
  const walk = (s, depth) => (depth === 0 ? 1 : sum(Reversi.moves(s).map(i => walk(Reversi.place(s, i), depth - 1))));
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(d => walk(Reversi.newGame(), d)), [4, 12, 56, 244, 1396, 8200]);
});

test('reversi: random games finish with the right winner, and turns are skipped when stuck', () => {
  let skips = 0;
  for (let seed = 0; seed < 100; seed++) {
    const rng = seeded(seed);
    let s = Reversi.newGame();
    while (s.winner === null) {
      s = Reversi.place(s, pick(Reversi.moves(s), rng));
      if (s.skipped) skips++;
    }
    const lead = Reversi.count(s, 0) - Reversi.count(s, 1);
    assert.equal(s.winner, lead > 0 ? 0 : lead < 0 ? 1 : 'draw');
  }
  assert.ok(skips > 0);
});

test('mancala: sowing, the extra turn, and skipping the other store', () => {
  const s = Mancala.sow(Mancala.newGame(), 2);
  assert.deepEqual(s.pits, [4, 4, 0, 5, 5, 5, 1, 4, 4, 4, 4, 4, 4, 0]);
  assert.deepEqual([s.turn, s.path], [0, [3, 4, 5, 6]]);
  assert.equal(Mancala.sow(s, 7), null);
  assert.equal(Mancala.sow(s, 2), null);
  const long = { ...Mancala.newGame(), pits: [1, 0, 0, 0, 0, 8, 0, 1, 1, 1, 1, 1, 1, 0] };
  assert.deepEqual(Mancala.sow(long, 5).path, [6, 7, 8, 9, 10, 11, 12, 0]);
});

test('mancala: capturing, and sweeping up at the end', () => {
  const s = Mancala.sow({ ...Mancala.newGame(), pits: [1, 0, 0, 0, 0, 2, 0, 1, 0, 0, 0, 3, 0, 0] }, 0);
  assert.deepEqual([s.pits[6], s.pits[1], s.pits[11], s.turn], [4, 0, 0, 1]);
  const end = Mancala.sow({ ...Mancala.newGame(), pits: [0, 0, 0, 0, 0, 1, 20, 1, 0, 0, 0, 0, 2, 10] }, 5);
  assert.deepEqual([end.pits[6], end.pits[13], end.winner], [21, 13, 0]);
  for (let seed = 0; seed < 100; seed++) {
    const rng = seeded(seed);
    let g = Mancala.newGame();
    while (g.winner === null) {
      g = Mancala.sow(g, Math.floor(rng() * 14)) ?? g;
      assert.equal(sum(g.pits), 48);
    }
  }
});

test('dots and boxes: closing a box scores it and keeps the turn', () => {
  let s = Dots.newGame();
  assert.deepEqual(Dots.sides(0), [0, 5, 30, 31]);
  assert.deepEqual(Dots.sides(24), [24, 29, 58, 59]);
  for (const line of [0, 5, 30]) s = Dots.draw(s, line);
  assert.equal(s.turn, 1);
  s = Dots.draw(s, 31);
  assert.deepEqual([s.boxes[0], s.turn, Dots.count(s, 1)], [1, 1, 1]);
  assert.equal(Dots.draw(s, 31), null);
  for (let line = 0; line < 60; line++) s = Dots.draw(s, line) ?? s;
  assert.equal(Dots.count(s, 0) + Dots.count(s, 1), 25);
  assert.equal(s.winner, Dots.count(s, 0) > Dots.count(s, 1) ? 0 : 1);
});
