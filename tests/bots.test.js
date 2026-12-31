import test from 'node:test';
import assert from 'node:assert/strict';
import * as chess from '../games/chess/rules.js';
import * as chessBot from '../games/chess/bot.js';
import { seeded } from './helpers.js';

const spelled = moves => moves.map(({ from, to, promote = '' }) => `${from}-${to}${promote}`).sort();

test('the chess computer knows exactly the moves the rules allow', () => {
  const games = ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 'n1n5/PPPk4/8/8/8/8/4Kppp/5N1N b - - 0 1'].map(chess.fromFen);
  for (let seed = 0; seed < 24; seed++) {
    const rng = seeded(seed);
    let s = games[seed] ?? (seed % 2 ? games[seed % 3] : chess.newGame());
    for (let k = 0; k < 70 && s.winner === null; k++) {
      const moves = chess.moves(s);
      assert.deepEqual(chessBot.legal(s), spelled(moves), `seed ${seed}, move ${k}`);
      const m = moves[Math.floor(rng() * moves.length)];
      s = chess.move(s, m.from, m.to, m.promote);
    }
  }
});

test('the chess computer finds a mate, and every level takes a free one', () => {
  const s = chess.fromFen('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1');
  for (const level of ['easy', 'medium', 'hard', 'expert']) for (let seed = 0; seed < 5; seed++) assert.deepEqual(chessBot.choose(s, level, seeded(seed)), { from: 59, to: 3 });
  let two = chess.fromFen('7k/8/8/8/8/8/R7/1R4K1 w - - 0 1');
  for (let k = 0; k < 3 && two.winner === null; k++) { const m = chessBot.choose(two, 'expert', seeded(k)); two = chess.move(two, m.from, m.to, m.promote); }
  assert.equal(two.winner, 0);
});
