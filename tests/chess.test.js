import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, fromFen, moves, move, inCheck } from '../games/chess/rules.js';

const at = name => (8 - Number(name[1])) * 8 + 'abcdefgh'.indexOf(name[0]);
const play = (s, line) => line.split(' ').reduce((g, m) => {
  const next = move(g, at(m.slice(0, 2)), at(m.slice(2, 4)), m[4]);
  assert.ok(next, `${m} should be legal`);
  return next;
}, s);
const walk = (s, depth) => {
  const list = moves(s);
  return depth === 1 ? list.length : list.reduce((n, m) => n + walk(move(s, m.from, m.to, m.promote), depth - 1), 0);
};

// Published counts of legal games, from positions chosen to stress castling, en passant, pins and promotion.
for (const [name, fen, counts] of [
  ['start', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [20, 400, 8902]],
  ['castling and pins', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039]],
  ['en passant', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812]],
  ['promotion', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
  ['mixed', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486]],
]) {
  test(`legal moves match the published counts: ${name}`, () => {
    assert.deepEqual(counts.map((_, d) => walk(fromFen(fen), d + 1)), counts);
  });
}

test('checkmate ends the game', () => {
  const s = play(newGame(), 'f2f3 e7e5 g2g4 d8h4');
  assert.deepEqual([s.winner, s.why, inCheck(s), moves(s)], [1, 'Checkmate', true, []]);
});

test('draws: stalemate, repetition, bare kings and 50 quiet moves', () => {
  assert.equal(play(fromFen('k7/8/1K6/8/8/8/8/2Q5 w - - 0 1'), 'c1c7').why, 'Stalemate');
  const again = 'g1f3 g8f6 f3g1 f6g8';
  assert.equal(play(newGame(), again).winner, null);
  assert.match(play(newGame(), `${again} ${again}`).why, /three times/);
  assert.match(play(fromFen('k7/8/8/8/8/8/1r6/K7 w - - 0 1'), 'a1b2').why, /Not enough/);
  assert.match(play(fromFen('k7/8/8/8/8/8/8/KR6 w - - 99 80'), 'b1b2').why, /50/);
});

test('a pawn becomes the piece that was chosen', () => {
  const s = fromFen('8/P6k/8/8/8/8/8/K7 w - - 0 1');
  assert.equal(play(s, 'a7a8N').board[0], 'N');
  assert.equal(play(s, 'a7a8').board[0], 'Q');
});
