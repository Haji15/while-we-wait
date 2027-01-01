import test from 'node:test';
import assert from 'node:assert/strict';
import { PACKS } from '../games/oddoneout/words.js';
import { newGame, nextRound, look, cover, pass, heard, jot, erase, speaker, vote, accuse, showWord, judge } from '../games/oddoneout/rules.js';
import { seeded } from './helpers.js';

const names = ['Ana', 'Ben', 'Cy', 'Dee'];
const words = Object.values(PACKS).flat();
const voting = seed => {
  let s = newGame(names, seeded(seed));
  for (const _ of names) s = pass(look(s));
  return vote(s);
};
const scores = s => s.players.map(p => p.score);

test('odd one out: no word appears twice', () => {
  assert.equal(new Set(words).size, words.length);
  assert.ok(words.every(word => word && word.length <= 20));
});

test('odd one out: each player looks once, and the word is covered between them', () => {
  let s = newGame(names, seeded(1));
  assert.ok(PACKS[s.pack].includes(s.word));
  for (let i = 0; i < names.length; i++) {
    assert.deepEqual([s.phase, s.turn, s.covered], ['look', i, true]);
    assert.equal(pass(s), null); // can't pass on a word you haven't seen
    s = look(s);
    assert.equal(cover(s).covered, true);
    s = pass(s);
  }
  assert.equal(s.phase, 'clues');
  assert.equal(look(s), null);
});

test('odd one out: anyone can be odd, and anyone can go first, the odd one included', () => {
  const games = Array.from({ length: 300 }, (_, i) => newGame(names, seeded(i)));
  for (const pick of ['odd', 'first']) assert.deepEqual([...new Set(games.map(s => s[pick]))].sort(), [0, 1, 2, 3]);
  assert.ok(games.some(s => s.odd === s.first));
});

test('odd one out: the pad keeps who said what, and follows the turn around the table', () => {
  let s = newGame(names, seeded(5));
  assert.equal(jot(s, 0, 'tusk'), null); // nobody gives clues until everyone has looked
  for (const _ of names) s = pass(look(s));
  assert.equal(speaker(s), s.first);
  s = jot(s, 3, '  tusk ');
  assert.deepEqual(heard(s), [{ by: 3, word: 'tusk' }]);
  assert.equal(speaker(s), 0);
  assert.equal(jot(s, 0, '  '), null);
  s = jot(s, 0, 'gray');
  assert.deepEqual(heard(erase(s, 0)), [{ by: 0, word: 'gray' }]);
  assert.equal(erase(s, 2), null);
  const voted = vote(s);
  assert.equal(heard(voted).length, 2);
  assert.deepEqual(heard(nextRound(accuse(voted, null))), []);
});

test('odd one out: a game saved before the pad existed still opens', () => {
  let s = newGame(names, seeded(6));
  for (const _ of names) s = pass(look(s));
  delete s.said;
  assert.equal(speaker(s), s.first);
  assert.deepEqual(heard(jot(s, 1, 'big')), [{ by: 1, word: 'big' }]);
});

test('odd one out: accusing the wrong player, or nobody, lets the odd one out win', () => {
  const s = voting(2);
  for (const picked of [(s.odd + 1) % 4, null]) {
    const end = accuse(s, picked);
    assert.equal(end.phase, 'end');
    assert.equal(end.oddWon, true);
    assert.deepEqual(scores(end), names.map((_, i) => (i === s.odd ? 2 : 0)));
  }
});

test('odd one out: a caught player can still win by naming the word', () => {
  const s = voting(3), caught = accuse(s, s.odd);
  assert.equal(caught.phase, 'guess');
  assert.deepEqual(scores(caught), [0, 0, 0, 0]);
  assert.equal(judge(caught, true), null); // the word has to be shown first
  const shown = showWord(caught);
  assert.deepEqual(scores(judge(shown, true)), names.map((_, i) => (i === s.odd ? 2 : 0)));
  assert.deepEqual(scores(judge(shown, false)), names.map((_, i) => (i === s.odd ? 0 : 1)));
});

test('odd one out: scores carry on, and words repeat only after all have been used', () => {
  let s = newGame(names, seeded(4));
  const seen = [s.word];
  for (let i = 1; i < words.length; i++) {
    s = nextRound({ ...s, phase: 'end', players: s.players.map(p => ({ ...p, score: 7 })) }, seeded(i));
    seen.push(s.word);
  }
  assert.equal(new Set(seen).size, words.length);
  assert.deepEqual(scores(s), [7, 7, 7, 7]);
  assert.deepEqual([s.phase, s.turn, s.covered], ['look', 0, true]);
  assert.ok(words.includes(nextRound(s).word));
});
