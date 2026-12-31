import { search } from '../../js/search.js';

const LEVELS = { easy: { depth: 1, slip: 0.35 }, medium: { depth: 3, slip: 0.12 }, hard: { depth: 6, nodes: 60000, slip: 0.04 }, expert: { depth: 14, nodes: 60000 } };

// The same rules as rules.js, written to be quick. A square holds 0, 1 for a piece or 2 for a king, negative for player 1.
// STEPS[i] lists [next square, square beyond it] for the two ways up the board, then the two ways down.
const at = (row, col) => (row >= 0 && row < 8 && col >= 0 && col < 8 ? row * 8 + col : -1);
const STEPS = Array.from({ length: 64 }, (_, i) => [[-1, -1], [-1, 1], [1, -1], [1, 1]]
  .map(([dy, dx]) => [at((i >> 3) + dy, i % 8 + dx), at((i >> 3) + 2 * dy, i % 8 + 2 * dx)]));

function list(board, turn, chain) {
  const mine = turn ? -1 : 1, jumps = [], plain = [];
  for (let from = chain ?? 0; from <= (chain ?? 63); from++) {
    const piece = board[from] * mine;
    if (piece <= 0) continue;
    const first = piece === 2 || !turn ? 0 : 2, last = piece === 2 || turn ? 4 : 2;
    for (let way = first; way < last; way++) {
      const [near, far] = STEPS[from][way];
      if (near < 0) continue;
      if (!board[near]) plain.push({ from, to: near });
      else if (board[near] * mine < 0 && far >= 0 && !board[far]) jumps.push({ from, to: far, over: near });
    }
  }
  return jumps.length || chain !== null ? jumps : plain;
}

const game = {
  moves: s => s.moves,
  play({ board: old, turn, quiet }, { from, to, over }) {
    const board = [...old], piece = old[from], crowned = Math.abs(piece) === 1 && to >> 3 === (turn ? 7 : 0);
    board[from] = 0;
    board[to] = crowned ? piece * 2 : piece;
    if (over !== undefined) {
      board[over] = 0;
      const more = crowned ? [] : list(board, turn, to);
      if (more.length) return { board, turn, chain: to, quiet: 0, moves: more, winner: null };
    }
    const idle = Math.abs(piece) === 2 && over === undefined ? quiet + 1 : 0, moves = list(board, 1 - turn, null);
    return { board, turn: 1 - turn, chain: null, quiet: idle, moves, winner: !moves.length ? turn : idle >= 80 ? 'draw' : null };
  },
  noisy: s => s.moves[0].over !== undefined, // never stop in the middle of a trade
  score({ board, turn }) {
    let total = 0, pieces = 0;
    for (let i = 0; i < 64; i++) {
      const piece = board[i];
      if (!piece) continue;
      pieces++;
      const row = i >> 3, col = i % 8, gone = piece > 0 ? 7 - row : row, central = col > 1 && col < 6 && row > 1 && row < 6 ? 6 : 0;
      // Forward is good, but a guarded back row keeps kings out.
      const worth = (Math.abs(piece) === 2 ? 165 : 100 + 3 * gone + (gone ? 0 : 12)) + central;
      total += piece > 0 ? worth : -worth;
    }
    total += total * (24 - pieces) / 60; // when ahead, trading pieces brings the win closer
    return turn ? -total : total;
  },
};

const squares = s => s.board.map(piece => (piece ? (piece.king ? 2 : 1) * (piece.player ? -1 : 1) : 0));

export function choose(s, level, rng) {
  const board = squares(s);
  const { from, to } = search(game, { board, turn: s.turn, chain: s.chain, quiet: s.quiet, moves: list(board, s.turn, s.chain), winner: null }, LEVELS[level], rng);
  return { from, to };
}

// Every move it thinks it has, as text, to check against rules.js.
export const legal = s => list(squares(s), s.turn, s.chain).map(({ from, to }) => `${from}-${to}`).sort();
