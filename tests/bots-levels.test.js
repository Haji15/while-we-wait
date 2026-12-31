import test from 'node:test';
import assert from 'node:assert/strict';
import { BOTS } from '../js/bots.js';
import { STEP, NEW, done } from './bots.js';
import { seeded } from './helpers.js';

test('hard beats easy, and expert beats medium', () => {
  for (const [id, games, top = 'hard', low = 'easy'] of [['checkers', 2, 'expert', 'medium'], ['reversi', 2, 'expert', 'medium'], ['fourinarow', 4], ['mancala', 4], ['checkers', 2], ['reversi', 2], ['dotsandboxes', 4], ['seabattle', 20]]) {
    let won = 0;
    for (let g = 0; g < games; g++) {
      const rng = seeded(g + 50), hard = g % 2;
      let s = NEW[id](rng);
      while (!done(s)) s = STEP[id](s, BOTS[id](s, s.turn === hard ? top : low, rng), rng);
      if ((s.winner ?? s.turn) === hard) won++;
    }
    assert.ok(won >= games * 0.75, `${id} ${won} of ${games}`);
  }
});
