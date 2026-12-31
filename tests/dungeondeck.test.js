import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, face, run, canRun, canUse, value, kind, FULL } from '../games/dungeondeck/rules.js';
import { seeded } from './helpers.js';

const S = 0, H = 13, C = 26, D = 39; // aces. A card's number is one more than its distance from the ace.
const at = (room, over = {}) => ({ ...newGame(seeded(1)), deck: [S + 1, S + 2, S + 3, S + 4], room, ...over });

test('blade and bottle: 44 cards, with no red aces or red face cards', () => {
  const s = newGame(seeded(3)), cards = [...s.deck, ...s.room];
  assert.equal(new Set(cards).size, 44);
  assert.deepEqual(['monster', 'weapon', 'potion'].map(what => cards.filter(card => kind(card) === what).length), [26, 9, 9]);
  assert.deepEqual([S, S + 12, S + 1, D + 9].map(value), [14, 13, 2, 10]);
});

test('blade and bottle: a used weapon only works below the last monster it beat', () => {
  let s = face(at([D + 4, S + 8, C + 8, S + 6]), 0); // takes a 5, with a 9, another 9 and a 7 waiting
  s = face(s, 1, true);
  assert.equal(s.health, FULL - 4);
  assert.equal(canUse(s, C + 8), false); // the same number
  assert.equal(face(s, 2, true), null);
  assert.equal(canUse(s, S + 9), false); // a higher one
  assert.equal(canUse(s, S + 6), true);
  assert.equal(face(s, 2).health, FULL - 4 - 9); // bare hands always work, and don't wear the weapon
  assert.deepEqual(face(s, 2).slain, [S + 8]);
  assert.deepEqual(face(at([D + 6, S, C, S + 6], { weapon: D + 4, slain: [S + 3] }), 0).slain, []); // a new weapon starts fresh
});

test('blade and bottle: one potion a room, and never above full health', () => {
  let s = face(at([H + 4, H + 5, S + 1, S + 2], { health: 10 }), 0);
  assert.equal(s.health, 15);
  s = face(s, 1);
  assert.equal(s.health, 15);
  s = face(s, 2); // the third card, so a new room is dealt around the one left
  assert.equal(s.room[3], S + 2);
  assert.equal(s.room.includes(null), false);
  assert.equal(s.drank, false);
  assert.equal(face(at([H + 9, S, C, S + 1], { health: 18 }), 0).health, FULL);
});

test('blade and bottle: running puts the room under the deck, only when untouched and not twice', () => {
  const s = at([S + 5, S + 6, S + 7, S + 8]), away = run(s);
  assert.deepEqual(away.deck, [S + 5, S + 6, S + 7, S + 8]);
  assert.equal(canRun(away), false);
  assert.equal(run(face(s, 0)), null);
  assert.equal(canRun([0, 1, 2].reduce((now, i) => face(now, i), away)), true);
});

test('blade and bottle: scores for dying, getting out, and a last potion at full health', () => {
  assert.equal(face(at([S + 9, S + 4, H + 1, D + 1], { health: 5 }), 0).score, -(5 + 2 + 3 + 4 + 5));
  const last = { deck: [], room: [null, H + 6, null, null] };
  assert.equal(face(at([], { ...last, health: 9 }), 1).score, 16);
  assert.equal(face(at([], { ...last, health: 20 }), 1).score, 27);
});

test('blade and bottle: random games always end, and no card is lost or copied', () => {
  for (let seed = 0; seed < 300; seed++) {
    const rng = seeded(seed);
    let s = newGame(rng), seen = 0, steps = 0;
    while (s.score === null && steps++ < 200) {
      const before = s.deck.length + s.room.filter(card => card !== null).length;
      const i = s.room.findIndex(card => card !== null && rng() < 0.5), next = canRun(s) && rng() < 0.2 ? run(s) : i < 0 ? null : (rng() < 0.7 && face(s, i, true)) || face(s, i);
      if (!next) continue;
      s = next;
      const after = [...s.deck, ...s.room].filter(card => card !== null);
      assert.equal(new Set(after).size, after.length);
      seen += before - after.length;
      assert.equal(after.length, 44 - seen);
    }
    assert.notEqual(s.score, null);
  }
});
