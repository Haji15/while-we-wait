import test from 'node:test';
import assert from 'node:assert/strict';
import * as FreeCell from '../games/freecell/rules.js';
import { undo } from '../js/cards.js';
import * as Sudoku from '../games/sudoku/rules.js';
import * as Slide from '../games/numberslide/rules.js';
import * as Code from '../games/codebreaker/rules.js';
import { DECKS } from '../games/forehead/words.js';
import { readTilt } from '../games/forehead/tilt.js';
import { seeded } from './helpers.js';

const S = 0, H = 13, C = 26; // aces
const col = (i, n = 0) => ({ pile: 'column', i, n });
const table = (columns, over = {}) => ({
  ...FreeCell.newGame(), columns: Array.from({ length: 8 }, (_, i) => columns[i] ?? [C + 12]), ...over,
});

test('freecell: runs move only as far as the free space allows', () => {
  const run = [H + 5, S + 4, H + 3];
  const s = table([run, [S + 6]]);
  assert.deepEqual(FreeCell.move(s, col(0), col(1)).columns[1], [S + 6, ...run]);
  const full = { ...s, cells: [1, 2, 3, null] };
  assert.equal(FreeCell.move(full, col(0), col(1)), null);
  assert.ok(FreeCell.move({ ...full, columns: s.columns.with(7, []) }, col(0), col(1)));
  assert.equal(FreeCell.room({ ...full, columns: s.columns.with(7, []) }, col(7)), 2);
  assert.equal(FreeCell.move(table([[H + 5, S + 3], [S + 6]]), col(0), col(1)), null);
});

test('freecell: cells hold one card, foundations build up, and undo goes back', () => {
  let s = table([[H + 1, H], [S + 9]]);
  s = FreeCell.autoMove(FreeCell.autoMove(s, col(0, 1)), col(0));
  assert.deepEqual([s.foundations[1], s.columns[0]], [[H, H + 1], []]);
  assert.equal(undo(s).foundations[1].length, 1);
  const held = FreeCell.move(s, col(1), { pile: 'cell', i: 0 });
  assert.equal(held.cells[0], S + 9);
  assert.equal(FreeCell.move(held, col(2), { pile: 'cell', i: 0 }), null);
});

test('freecell: the finish waits until no card lies on a lower one, then always wins', () => {
  const suits = [0, 1, 2, 3].map(k => Array.from({ length: 13 }, (_, i) => k * 13 + 12 - i));
  const s = { ...FreeCell.newGame(), columns: [...suits.map(cards => cards.slice(0, 12)), [], [], [], []], cells: [0, 13, 26, 39], foundations: [[], [], [], []] };
  assert.equal(FreeCell.finish({ ...s, columns: [[S + 1, S + 5], ...s.columns.slice(1)] }), null);
  let now = s, sent = 0;
  for (let next; (next = FreeCell.finish(now)); sent++) now = next;
  assert.ok(FreeCell.isWon(now) && sent === 52);
});

test('freecell: random play never loses or copies a card', () => {
  for (let seed = 0; seed < 30; seed++) {
    const rng = seeded(seed);
    let s = FreeCell.newGame(rng);
    for (let k = 0; k < 150; k++) {
      const i = Math.floor(rng() * 12);
      s = FreeCell.autoMove(s, i > 7 ? { pile: 'cell', i: i - 8 } : col(i, Math.floor(rng() * s.columns[i].length))) ?? s;
      const cards = [...s.cells.filter(c => c !== null), ...s.foundations.flat(), ...s.columns.flat()];
      assert.deepEqual([cards.length, new Set(cards).size], [52, 52]);
    }
  }
});

test('sudoku: every puzzle has exactly one answer and enough blanks', () => {
  for (const level of Object.keys(Sudoku.LEVELS)) {
    for (let seed = 0; seed < 8; seed++) {
      const s = Sudoku.newGame(level, seeded(seed)), clues = s.given.filter(Boolean).length;
      assert.equal(Sudoku.solutions(s.cells, 2), 1);
      assert.ok(clues >= Sudoku.LEVELS[level].clues && clues <= Sudoku.LEVELS[level].clues + 3, `${level} has ${clues}`);
      assert.ok(!s.cells.some((_, i) => Sudoku.clashes(s, i)));
    }
  }
});

test('sudoku: givens stay put, repeats toggle, notes tidy themselves, clashes show', () => {
  const blank = { given: Array(81).fill(false).with(0, true), cells: Array(81).fill(0).with(0, 5), notes: Array.from({ length: 81 }, () => []) };
  assert.equal(Sudoku.put(blank, 0, 3), null);
  assert.equal(Sudoku.put(Sudoku.put(blank, 40, 3), 40, 3).cells[40], 0);
  const noted = Sudoku.note(Sudoku.note(blank, 1, 7), 80, 7);
  const s = Sudoku.put(noted, 2, 7);
  assert.deepEqual([s.notes[1], s.notes[80]], [[], [7]]);
  assert.ok(Sudoku.clashes(Sudoku.put(blank, 10, 5), 0));
  assert.equal(Sudoku.isSolved(blank), false);
});

const tiles = rows => rows.flat().flatMap((value, at) => (value ? [{ id: at + 1, value, at }] : []));
const grid = s => Array.from({ length: 16 }, (_, i) => s.tiles.find(t => t.at === i)?.value ?? 0);
const slideOf = rows => ({ tiles: tiles(rows), gone: [], nextId: 99, score: 0, over: false });

test('number slide: tiles merge once each, towards the wall', () => {
  const zeros = [0, 0, 0, 0];
  const s = Slide.slide(slideOf([[2, 2, 2, 2], [4, 0, 4, 8], zeros, zeros]), 'left', () => 0.99);
  assert.deepEqual(grid(s).slice(0, 8), [4, 4, 0, 0, 8, 8, 0, 0]);
  assert.equal(s.score, 16);
  assert.deepEqual(grid(Slide.slide(slideOf([[2, 2, 2, 0], zeros, zeros, zeros]), 'right', () => 0.99)).slice(0, 4), [0, 0, 2, 4]);
  assert.equal(Slide.slide(slideOf([[2, 4, 0, 0], zeros, zeros, zeros]), 'left'), null);
});

test('number slide: random games always end with a full, stuck board', () => {
  for (let seed = 0; seed < 40; seed++) {
    const rng = seeded(seed);
    let s = Slide.newGame(rng);
    while (!s.over) {
      s = Slide.slide(s, ['left', 'right', 'up', 'down'][Math.floor(rng() * 4)], rng) ?? s;
      assert.equal(new Set(s.tiles.map(t => t.at)).size, s.tiles.length);
    }
    assert.equal(s.tiles.length, 16);
  }
});

test('code breaker: scoring handles repeated colors', () => {
  assert.deepEqual(Code.score([0, 0, 1, 2], [0, 1, 0, 0]), { exact: 1, near: 2 });
  assert.deepEqual(Code.score([0, 1, 2, 3], [3, 2, 1, 0]), { exact: 0, near: 4 });
  assert.deepEqual(Code.score([0, 0, 0, 0], [1, 1, 1, 1]), { exact: 0, near: 0 });
});

test('code breaker: winning, running out, and setting a code for a friend', () => {
  let s = Code.newGame(2);
  assert.equal(Code.guess(s, [0, 0, 0, 0]), null);
  assert.equal(Code.setCode(s, [0, 1, 2]), null);
  s = Code.setCode(s, [0, 1, 2, 3]);
  assert.equal(Code.guess(s, [0, 1, 2, 3]).phase, 'won');
  for (let i = 0; i < 10; i++) s = Code.guess(s, [5, 5, 5, 5]);
  assert.equal(s.phase, 'lost');
  assert.equal(Code.guess(s, [0, 1, 2, 3]), null);
});

test('forehead: every deck has plenty of words and no repeats', () => {
  for (const [name, words] of Object.entries(DECKS)) {
    assert.ok(words.length >= 40, `${name} has ${words.length}`);
    assert.equal(new Set(words).size, words.length, name);
    assert.ok(words.every(w => w && !w.includes('\n')), name);
  }
});

test('forehead: floor is right, ceiling is a pass, and the phone must come back up between words', () => {
  // [beta, gamma] as a phone reports them: held sideways either way round, and upright
  for (const [level, floor, ceiling] of [[[0, -90], [180, -40], [0, -40]], [[0, 90], [180, 40], [0, 40]], [[90, 0], [140, 0], [40, 0]]]) {
    assert.deepEqual(readTilt(false, ...level), { ready: true, answer: null });
    assert.deepEqual(readTilt(true, ...floor), { ready: false, answer: true });
    assert.deepEqual(readTilt(true, ...ceiling), { ready: false, answer: false });
    assert.deepEqual(readTilt(false, ...floor), { ready: false, answer: null });
  }
  assert.deepEqual(readTilt(true, 65, 0), { ready: true, answer: null }); // a small nod is not an answer
  assert.deepEqual(readTilt(true, null, null), { ready: true, answer: null }); // no sensor
});
