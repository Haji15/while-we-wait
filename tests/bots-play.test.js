import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, existsSync } from 'node:fs';
import { BOTS } from '../js/bots.js';
import * as checkers from '../games/checkers/rules.js';
import * as reversi from '../games/reversi/rules.js';
import * as sea from '../games/seabattle/rules.js';
import * as harbor from '../games/harborrow/rules.js';
import { accepts } from '../games/harborrow/bot.js';
import { legal as checkersMoves } from '../games/checkers/bot.js';
import { legal as reversiMoves } from '../games/reversi/bot.js';
import { seeded } from './helpers.js';
import { LEVELS, EXPERT, STEP, NEW, seat, done } from './bots.js';

test('every computer player is ready to use', () => {
  const made = readdirSync(new URL('../games', import.meta.url)).filter(id => existsSync(new URL(`../games/${id}/bot.js`, import.meta.url)));
  assert.deepEqual(Object.keys(BOTS).sort(), made.sort());
});

for (const [id, step] of Object.entries(STEP)) {
  const levels = EXPERT.includes(id) ? [...LEVELS, 'expert'] : LEVELS;
  test(`${id}: every level plays to the end within the rules, without changing the game it was shown`, () => {
    for (let seed = 0; seed < 2; seed++) {
      const rng = seeded(seed), many = Array.isArray(NEW[id](rng).players);
      let s = NEW[id](rng);
      if (many) s = seat(s, LEVELS);
      let turns = 0;
      for (; !done(s) && turns < 4000; turns++) {
        const level = many ? LEVELS[s.turn] : levels[(s.turn * 2 + seed) % levels.length], before = JSON.stringify(s), choice = BOTS[id](s, level, rng);
        assert.equal(JSON.stringify(s), before);
        const next = step(s, structuredClone(choice), rng); // a choice crosses from the background, so it must survive copying
        assert.ok(next, `${level} tried ${JSON.stringify(choice)} in ${before}`);
        s = next;
      }
      assert.ok(done(s), `still going after ${turns} turns`);
    }
  });
}

test('the quick checkers and reversi rules match the real ones', () => {
  for (let seed = 0; seed < 40; seed++) {
    const rng = seeded(seed);
    for (let s = checkers.newGame(); s.winner === null;) {
      const moves = checkers.moves(s), m = moves[Math.floor(rng() * moves.length)];
      assert.deepEqual(checkersMoves(s), moves.map(({ from, to }) => `${from}-${to}`).sort());
      s = checkers.move(s, m.from, m.to);
    }
    for (let s = reversi.newGame(); s.winner === null;) {
      const moves = reversi.moves(s);
      assert.deepEqual(reversiMoves(s), moves);
      s = reversi.place(s, moves[Math.floor(rng() * moves.length)]);
    }
  }
});

test('the computer never peeks: changing what it can’t see never changes its choice', () => {
  for (let seed = 0; seed < 30; seed++) {
    for (const level of LEVELS) {
      const rng = seeded(seed), same = (id, a, b) => assert.deepEqual(BOTS[id](a, level, seeded(9)), BOTS[id](b, level, seeded(9)), `${id} ${level} ${seed}`);
      let s = NEW.seabattle(rng);
      for (let k = 0; k < 24; k++) s = STEP.seabattle(s, BOTS.seabattle(s, 'easy', rng));
      // Moves the enemy ships nobody has touched yet to other open water.
      const foe = 1 - s.turn, shots = s.shots[s.turn], other = sea.newGame(rng).fleets[0];
      const moved = s.fleets[foe].map((cells, i) => (cells.some(c => shots.includes(c)) || other[i].some(c => shots.includes(c)) ? cells : other[i]));
      same('seabattle', s, { ...s, fleets: s.fleets.with(foe, moved) });

      s = NEW.crazyeights(rng);
      for (let k = 0; k < 5 && !s.winners; k++) s = STEP.crazyeights(s, BOTS.crazyeights(s, 'medium', rng), rng);
      const hidden = [...s.stock, ...s.players.flatMap((p, i) => (i === s.turn ? [] : p.hand))].reverse();
      if (!s.winners) same('crazyeights', s, { ...s, players: s.players.map((p, i) => (i === s.turn ? p : { ...p, hand: hidden.splice(0, p.hand.length) })), stock: hidden });

      if (!s.winners) same('crazyeights', s, { ...s, covered: true }); // the table may still be covered when it is asked

      s = NEW.rummy(rng);
      for (let k = 0; k < 9; k++) s = STEP.rummy(s, BOTS.rummy(s, 'medium', rng), rng);
      const unseen = [...s.stock, ...s.players.flatMap((p, i) => (i === s.turn ? [] : p.hand))].reverse();
      if (seed < 6) same('rummy', s, { ...s, players: s.players.map((p, i) => (i === s.turn ? p : { ...p, hand: unseen.splice(0, p.hand.length) })), stock: unseen, covered: true });

      s = STEP.liarsdice(NEW.liarsdice(rng), { bid: [1 + seed % 4, 1 + seed % 6] }, rng);
      same('liarsdice', s, { ...s, players: s.players.map((p, i) => (i === s.turn ? p : { ...p, dice: p.dice.map(() => 1 + Math.floor(rng() * 6)) })) });
    }
  }
});

test('Harbor Row computers turn down bad trades and take good ones', () => {
  let s = harbor.newGame(['a', 'b']);
  s = { ...s, owner: s.owner.with(1, 0).with(3, 1) }; // each holds one of the two brown places
  for (const level of LEVELS) {
    assert.equal(accepts(s, { to: 1, give: [], get: [3], pay: 1, ask: 0 }, level), false);
    assert.equal(accepts(s, { to: 1, give: [], get: [3], pay: 400, ask: 0 }, level), true);
  }
});
