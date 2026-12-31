import { search } from '../../js/search.js';

const LEVELS = { easy: { depth: 1, slip: 0.35 }, medium: { depth: 2, slip: 0.12 }, hard: { depth: 5, nodes: 30000, slip: 0.04 }, expert: { depth: 12, nodes: 30000 } };
// Corners are gold, and the squares beside them give corners away.
const WORTH = [
  100, -20, 10, 5, 5, 10, -20, 100, -20, -50, -2, -2, -2, -2, -50, -20, 10, -2, 1, 1, 1, 1, -2, 10, 5, -2, 1, 0, 0, 1, -2, 5,
  5, -2, 1, 0, 0, 1, -2, 5, 10, -2, 1, 1, 1, 1, -2, 10, -20, -50, -2, -2, -2, -2, -50, -20, 100, -20, 10, 5, 5, 10, -20, 100,
];

// The same rules as rules.js, written to be quick: for each square, the lines of squares leading away from it.
const RAYS = Array.from({ length: 64 }, (_, i) => [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => {
  const ray = [];
  if (dy || dx) for (let y = (i >> 3) + dy, x = (i % 8) + dx; y >= 0 && y < 8 && x >= 0 && x < 8; y += dy, x += dx) ray.push(y * 8 + x);
  return ray;
})).filter(ray => ray.length > 1));
const SQUARES = WORTH.map((_, i) => i).sort((a, b) => WORTH[b] - WORTH[a]);

// How many discs along the ray would flip.
function run(board, player, ray) {
  let n = 0;
  while (n < ray.length && board[ray[n]] === 1 - player) n++;
  return n < ray.length && board[ray[n]] === player ? n : 0;
}
const open = (board, player) => SQUARES.filter(i => board[i] === null && RAYS[i].some(ray => run(board, player, ray)));

const game = {
  moves: s => s.open ?? open(s.board, s.turn),
  play({ board: old, turn }, i) {
    const board = [...old];
    for (const ray of RAYS[i]) for (let n = run(old, turn, ray) - 1; n >= 0; n--) board[ray[n]] = turn;
    board[i] = turn;
    for (const player of [1 - turn, turn]) {
      const moves = open(board, player);
      if (moves.length) return { board, turn: player, open: moves, winner: null };
    }
    const lead = board.reduce((sum, owner) => sum + (owner === null ? 0 : owner ? -1 : 1), 0);
    return { board, turn, winner: lead > 0 ? 0 : lead < 0 ? 1 : 'draw' };
  },
  score({ board, turn, open: moves }) {
    let total = 4 * (moves.length - open(board, 1 - turn).length);
    for (let i = 0; i < 64; i++) if (board[i] !== null) total += board[i] === turn ? WORTH[i] : -WORTH[i];
    return total;
  },
};

export const choose = (s, level, rng) => search(game, s, LEVELS[level], rng);

// Every move it thinks it has, to check against rules.js.
export const legal = s => open(s.board, s.turn).sort((a, b) => a - b);
