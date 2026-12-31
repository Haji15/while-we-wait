import test from 'node:test';
import assert from 'node:assert/strict';
import { SIZES, newGame, customSize, open, flag, neighbours, openRest } from '../games/minesweeper/rules.js';
import { seeded } from './helpers.js';

const custom = (w, h, mines) => ({
  w, h, mines: mines.length, mine: Array.from({ length: w * h }, (_, i) => mines.includes(i)),
  opened: Array(w * h).fill(false), flagged: Array(w * h).fill(false), status: 'playing', hit: null,
});

test('the first tap and everything round it is safe on every size', () => {
  for (const size of Object.keys(SIZES)) {
    const cells = SIZES[size].w * SIZES[size].h;
    for (let i = 0; i < cells; i++) {
      const s = open(newGame(SIZES[size]), i, seeded(i));
      assert.notEqual(s.status, 'lost');
      assert.equal(s.mine.filter(Boolean).length, SIZES[size].mines);
      assert.ok([i, ...neighbours(s, i)].every(n => !s.mine[n] && s.opened[n]));
    }
  }
});

test('flags placed before the first tap are kept and stay shut', () => {
  const s = open(flag(newGame(SIZES.small), 1), 0, seeded(1));
  assert.equal(s.flagged[1], true);
  assert.equal(s.opened[1], false);
  assert.equal(open(s, 1), null);
});

test('a blank area opens outwards and stops at numbers', () => {
  const s = open(custom(5, 1, [3]), 0);
  assert.deepEqual(s.opened, [true, true, true, false, false]);
  assert.equal(s.status, 'playing');
});

test('opening every safe cell wins, and opening a mine loses', () => {
  const s = custom(3, 1, [2]);
  assert.equal(open(s, 0).status, 'won');
  const lost = open(s, 2);
  assert.deepEqual([lost.status, lost.hit], ['lost', 2]);
  assert.equal(open(lost, 0), null);
  assert.equal(flag(lost, 0), null);
});

test('with every mine flagged the rest can be opened at once', () => {
  const one = flag(custom(4, 2, [3, 7]), 3);
  assert.equal(openRest(one), null);
  const won = openRest(flag(one, 7));
  assert.equal(won.status, 'won');
  assert.deepEqual(won.opened, won.mine.map(mine => !mine));
  const wrong = openRest(flag(flag(custom(4, 2, [3, 7]), 3), 0));
  assert.deepEqual([wrong.status, wrong.hit], ['lost', 7]);
  assert.equal(openRest(newGame(SIZES.small)), null);
});

test('a flag toggles', () => {
  const s = newGame(SIZES.small);
  assert.deepEqual(flag(flag(s, 4), 4), s);
});

test('custom boards accept sensible numbers only', () => {
  assert.deepEqual(customSize(12, 8, 20), { w: 12, h: 8, mines: 20 });
  assert.deepEqual(customSize(5, 5, 16), { w: 5, h: 5, mines: 16 });
  for (const bad of [[4, 8, 5], [8, 31, 5], [8, 8, 0], [5, 5, 17], [8.5, 8, 5], [8, 8, NaN], [NaN, 8, 5]]) {
    assert.equal(customSize(...bad), null, String(bad));
  }
});

test('the fullest custom board still has a safe first tap anywhere', () => {
  for (const [w, h] of [[5, 5], [30, 5], [30, 30]]) {
    const spec = customSize(w, h, w * h - 9);
    for (const i of [0, w - 1, w + 1, w * h - 1]) {
      const s = open(newGame(spec), i, seeded(i));
      assert.notEqual(s.status, 'lost');
      assert.equal(s.mine.filter(Boolean).length, spec.mines);
    }
  }
});
