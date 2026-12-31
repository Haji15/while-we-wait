import test from 'node:test';
import assert from 'node:assert/strict';
import { SHIPS, SIZE, newGame, reveal, cover, shuffle, place, ready, fire, pass, cellsFor } from '../games/seabattle/rules.js';
import { seeded } from './helpers.js';

const playing = () => reveal(ready(ready(newGame(seeded(1)))));

test('random fleets stay on the board and never overlap', () => {
  for (let seed = 0; seed < 200; seed++) {
    for (const fleet of newGame(seeded(seed)).fleets) {
      const cells = fleet.flat();
      assert.equal(new Set(cells).size, 17);
      assert.ok(cells.every(c => c >= 0 && c < SIZE * SIZE));
    }
  }
});

test('ships cannot wrap round an edge or overlap', () => {
  assert.equal(cellsFor(0, 6, true), null);
  assert.equal(cellsFor(0, 60, false), null);
  assert.deepEqual(cellsFor(4, 8, true), [8, 9]);
  let s = newGame(seeded(3));
  s = { ...s, fleets: [[[0, 1, 2, 3, 4], [10, 11, 12, 13], [20, 21, 22], [30, 31, 32], [40, 41]], s.fleets[1]] };
  assert.equal(place(s, 4, 3, true), null);
  assert.deepEqual(place(s, 4, 41, true).fleets[0][4], [41, 42]);
});

test('each player places a fleet behind a cover, then player 1 starts', () => {
  const first = newGame(seeded(4));
  assert.equal(first.covered, true);
  const second = ready(reveal(first));
  assert.deepEqual([second.turn, second.phase, second.covered], [1, 'place', true]);
  const play = ready(reveal(second));
  assert.deepEqual([play.turn, play.phase, play.covered], [0, 'play', true]);
  assert.equal(shuffle(play), null);
  assert.equal(place(play, 0, 0, true), null);
});

test('one shot a turn, and passing always covers the screen', () => {
  let s = playing();
  assert.equal(pass(s), null);
  s = fire(s, 5);
  assert.equal(fire(s, 6), null);
  s = pass(s);
  assert.deepEqual([s.turn, s.covered], [1, true]);
  assert.equal(fire(s, 5), null);
  s = pass(fire(reveal(s), 5));
  assert.equal(fire(reveal(s), 5), null);
});

test('sinking is reported, and the last ship wins', () => {
  let s = playing();
  const targets = s.fleets[1].flat();
  const water = Array.from({ length: 100 }, (_, i) => i).filter(i => !s.fleets[0].flat().includes(i));
  targets.forEach((cell, k) => {
    s = fire(reveal(s), cell);
    assert.equal(s.last.hit, true);
    if (k === SHIPS[0].size - 1) assert.equal(s.last.sunk, 0);
    if (k < targets.length - 1) s = pass(fire(reveal(pass(s)), water[k]));
  });
  assert.deepEqual([s.phase, s.turn], ['over', 0]);
  assert.equal(pass(s), null);
  assert.equal(cover(s), s);
});
