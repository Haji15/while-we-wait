// Squares are 0-63 from a8 to h1. Pieces are FEN letters, with capitals for white (player 0).
const WAYS = {
  N: [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]],
  B: [[-1, -1], [-1, 1], [1, -1], [1, 1]],
  R: [[-1, 0], [1, 0], [0, -1], [0, 1]],
};
WAYS.Q = WAYS.K = [...WAYS.B, ...WAYS.R];
const SLIDES = 'BRQ';
// Moving from or to these squares ends the right to castle there.
const CORNERS = { 60: 'KQ', 56: 'Q', 63: 'K', 4: 'kq', 0: 'q', 7: 'k' };

export const colour = piece => (piece === piece.toUpperCase() ? 0 : 1);
const square = (row, col) => (row >= 0 && row < 8 && col >= 0 && col < 8 ? row * 8 + col : null);

export function fromFen(fen) {
  const [rows, turn, castle, ep, half] = fen.split(' ');
  const board = [...rows.replaceAll('/', '')].flatMap(c => (c > '0' && c < '9' ? Array(Number(c)).fill(null) : [c]));
  const s = {
    board, turn: turn === 'w' ? 0 : 1, castle: castle.replace('-', ''),
    ep: ep === '-' ? null : (8 - Number(ep[1])) * 8 + 'abcdefgh'.indexOf(ep[0]),
    half: Number(half), seen: {}, last: null, winner: null, why: '',
  };
  s.seen[key(s)] = 1;
  return s;
}

export const newGame = () => fromFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');

const key = s => [s.board.map(p => p ?? '.').join(''), s.turn, s.castle, s.ep].join(' ');

// Every square a piece bears on, stopping at the first piece in the way.
function reach(board, from, kind) {
  const out = [];
  for (const [dy, dx] of WAYS[kind]) {
    for (let y = (from >> 3) + dy, x = (from % 8) + dx; square(y, x) !== null; y += dy, x += dx) {
      out.push(square(y, x));
      if (board[square(y, x)] || !SLIDES.includes(kind)) break;
    }
  }
  return out;
}

function attacked(board, target, by) {
  const has = (i, kinds) => board[i] && colour(board[i]) === by && kinds.includes(board[i].toUpperCase());
  const row = (target >> 3) + (by ? -1 : 1), col = target % 8;
  return reach(board, target, 'N').some(i => has(i, 'N')) || reach(board, target, 'K').some(i => has(i, 'K'))
    || reach(board, target, 'B').some(i => has(i, 'BQ')) || reach(board, target, 'R').some(i => has(i, 'RQ'))
    || [-1, 1].some(dx => square(row, col + dx) !== null && has(square(row, col + dx), 'P'));
}

export const inCheck = (s, player = s.turn) => attacked(s.board, s.board.indexOf(player ? 'k' : 'K'), 1 - player);

function candidates(s, from) {
  const { board, turn } = s, kind = board[from].toUpperCase(), row = from >> 3, col = from % 8;
  if (kind !== 'P') {
    const out = reach(board, from, kind).filter(to => !board[to] || colour(board[to]) !== turn).map(to => ({ from, to }));
    if (kind === 'K') {
      for (const [right, step] of [[turn ? 'k' : 'K', 1], [turn ? 'q' : 'Q', -1]]) {
        const between = step === 1 ? [1, 2] : [-1, -2, -3];
        if (s.castle.includes(right) && between.every(d => !board[from + d])
          && [0, step, 2 * step].every(d => !attacked(board, from + d, 1 - turn))) out.push({ from, to: from + 2 * step, castle: step });
      }
    }
    return out;
  }
  const dy = turn ? 1 : -1, out = [], one = square(row + dy, col), two = square(row + 2 * dy, col);
  if (!board[one]) {
    out.push({ from, to: one });
    if (row === (turn ? 1 : 6) && !board[two]) out.push({ from, to: two, double: one });
  }
  for (const dx of [-1, 1]) {
    const to = square(row + dy, col + dx);
    if (to === null) continue;
    if (board[to] ? colour(board[to]) !== turn : to === s.ep) out.push({ from, to, ...(to === s.ep && { ep: to - dy * 8 }) });
  }
  return out.flatMap(m => (m.to < 8 || m.to > 55 ? [...'QRBN'].map(promote => ({ ...m, promote })) : [m]));
}

function apply(s, m) {
  const board = [...s.board], piece = board[m.from];
  const taken = board[m.to] || m.ep !== undefined;
  board[m.from] = null;
  board[m.to] = m.promote ? (s.turn ? m.promote.toLowerCase() : m.promote) : piece;
  if (m.ep !== undefined) board[m.ep] = null;
  if (m.castle) {
    const rook = m.castle === 1 ? m.from + 3 : m.from - 4;
    board[m.from + m.castle] = board[rook];
    board[rook] = null;
  }
  const lost = (CORNERS[m.from] ?? '') + (CORNERS[m.to] ?? '');
  // En passant only counts when a pawn stands ready to use it.
  const ready = m.double !== undefined && [-1, 1].some(dx => {
    const i = square(m.to >> 3, (m.to % 8) + dx);
    return i !== null && board[i] === (s.turn ? 'P' : 'p');
  });
  return {
    ...s, board, turn: 1 - s.turn, castle: [...s.castle].filter(c => !lost.includes(c)).join(''),
    ep: ready ? m.double : null, half: taken || piece.toUpperCase() === 'P' ? 0 : s.half + 1, last: { from: m.from, to: m.to },
  };
}

export function moves(s) {
  if (s.winner !== null) return [];
  return s.board.flatMap((piece, i) => (piece && colour(piece) === s.turn ? candidates(s, i) : []))
    .filter(m => !inCheck(apply(s, m), s.turn));
}

// promote is Q, R, B or N, and only matters for a pawn reaching the last row.
export function move(s, from, to, promote = 'Q') {
  const m = moves(s).find(o => o.from === from && o.to === to && (!o.promote || o.promote === promote));
  if (!m) return null;
  const next = apply(s, m);
  next.seen = next.half ? { ...s.seen } : {}; // a pawn move or capture can never be repeated
  next.seen[key(next)] = (next.seen[key(next)] ?? 0) + 1;
  const pieces = next.board.filter(p => p && p.toUpperCase() !== 'K').map(p => p.toUpperCase());
  if (!moves(next).length) [next.winner, next.why] = inCheck(next) ? [s.turn, 'Checkmate'] : ['draw', 'Stalemate'];
  else if (next.half >= 100) [next.winner, next.why] = ['draw', '50 moves each without a capture or pawn move'];
  else if (next.seen[key(next)] >= 3) [next.winner, next.why] = ['draw', 'The same position came up three times'];
  else if (!pieces.length || (pieces.length === 1 && 'BN'.includes(pieces[0]))) [next.winner, next.why] = ['draw', 'Not enough pieces left to win'];
  return next;
}
