// 300 random games, split across four test files so they run side by side.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARD, GROUPS } from '../games/harborrow/board.js';
import * as R from '../games/harborrow/rules.js';
import { seeded } from './helpers.js';

export function playGames(from, to) {
  test(`random full games ${from} to ${to - 1} keep every rule and never get stuck`, () => {
    let finished = 0;
    for (let seed = from; seed < to; seed++) {
      const rng = seeded(seed), pick = list => list[Math.floor(rng() * list.length)];
      let s = R.newGame(['a', 'b', 'c', 'd'].slice(0, 2 + (seed % 3)), rng);
      for (let k = 0; k < 6000 && s.phase !== 'over'; k++) {
        const before = JSON.stringify(s), all = R.owned(s, s.turn);
        const others = s.players.map((_, i) => i).filter(i => i !== s.turn && !s.players[i].out);
        let next = null;
        if (all.length && rng() < 0.4) next = pick([R.build, R.build, R.redeem])(s, pick(all));
        if (!next && rng() < 0.1) {
          const to = pick(others), theirs = R.owned(s, to);
          if (all.length && theirs.length) next = R.trade(s, { to, give: [pick(all)], get: [pick(theirs)], pay: Math.floor(rng() * 50), ask: 0 });
        }
        if (!next && s.debt) {
          next = R.settle(s);
          for (const i of all) next ??= R.sell(s, i) ?? R.mortgage(s, i);
          next ??= R.bankrupt(s);
        }
        next ??= R.buy(s) ?? R.skip(s) ?? R.roll(s, rng) ?? R.endTurn(s);
        assert.ok(next, `seed ${seed} is stuck in ${before}`);
        assert.equal(JSON.stringify(s), before, 'rules must not change their input');
        s = next;
        assert.ok(s.players.every(p => Number.isInteger(p.cash) && p.cash >= 0 && p.pos >= 0 && p.pos < 28));
        assert.ok(!s.players[s.turn].out);
        for (const [i, q] of BOARD.entries()) {
          if (s.owner[i] !== null) assert.ok(q.price && !s.players[s.owner[i]].out);
          if (s.houses[i]) assert.ok(R.hasSet(s, s.owner[i], q.group) && !s.mortgaged[i]);
        }
        for (const g of Object.keys(GROUPS)) {
          const h = BOARD.flatMap((q, i) => (q.group === g ? [s.houses[i]] : []));
          assert.ok(Math.max(...h) - Math.min(...h) <= 1);
        }
      }
      if (s.phase === 'over') finished++;
    }
    assert.ok(finished > (to - from) * 0.85);
  });
}
