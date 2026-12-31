import { move as playRule } from './rules.js';

// The same rules as rules.js, written to be quick. Pieces are 1-6 for pawn, knight, bishop, rook, queen and king,
// negative for black. Squares are 0-63 from a8. The board is changed in place and put back after each look.
const LEVELS = { easy: { depth: 1, slip: 0.35 }, medium: { depth: 2, slip: 0.12, settle: true }, hard: { depth: 3, nodes: 120000, slip: 0.1, settle: true }, expert: { depth: 8, nodes: 120000, settle: true } };
const LETTERS = '.PNBRQK', WORTH = [0, 100, 320, 330, 500, 900, 0], MATE = 100000, OUT = Symbol('out of nodes');
const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;

const go = (i, dy, dx) => {
  const y = (i >> 3) + dy, x = i % 8 + dx;
  return y >= 0 && y < 8 && x >= 0 && x < 8 ? y * 8 + x : -1;
};
const each = fn => Array.from({ length: 64 }, (_, i) => fn(i));
const STRAIGHT = [[-1, 0], [1, 0], [0, -1], [0, 1]], SLANT = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const LEAPS = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const HOPS = each(i => LEAPS.map(([dy, dx]) => go(i, dy, dx)).filter(to => to >= 0));
const NEAR = each(i => [...STRAIGHT, ...SLANT].map(([dy, dx]) => go(i, dy, dx)).filter(to => to >= 0));
// Four straight rays, then four slanted ones.
const RAYS = each(i => [...STRAIGHT, ...SLANT].map(([dy, dx]) => {
  const ray = [];
  for (let to = go(i, dy, dx); to >= 0; to = go(to, dy, dx)) ray.push(to);
  return ray;
}));
// Castling rights as bits: white king side 1, queen side 2, black 4 and 8. Touching these squares ends them.
const RIGHTS = Array(64).fill(15);
Object.assign(RIGHTS, { 60: 12, 63: 14, 56: 13, 4: 3, 7: 11, 0: 7 });

// How good each square is, seen from white's side with row 8 first.
const middle = i => 3.5 - Math.max(Math.abs((i >> 3) - 3.5), Math.abs(i % 8 - 3.5)); // 0 at the rim to 3 in the middle
const PLACE = [
  [],
  each(i => { const up = 6 - (i >> 3), col = i % 8; return up * up * 2 + (col > 2 && col < 5 ? [-12, 4, 18, 14, 10, 10, 0][up] ?? 0 : 0); }),
  each(i => middle(i) * 14 - 25 - (i >> 3 === 7 ? 8 : 0)),
  each(i => middle(i) * 7 - 8 - (i >> 3 === 7 ? 8 : 0)),
  each(i => (i >> 3 === 1 ? 18 : 0) + (i >> 3 === 7 && i % 8 > 2 && i % 8 < 5 ? 8 : 0)),
  each(i => middle(i) * 3 - 3),
  each(i => (i >> 3 === 7 ? [18, 28, 8, 0, 0, 8, 30, 18][i % 8] : -15 * (7 - (i >> 3)))),
];

function engine(s) {
  const board = Int8Array.from(s.board, p => (p ? LETTERS.indexOf(p.toUpperCase()) * (p === p.toUpperCase() ? 1 : -1) : 0));
  let side = s.turn ? -1 : 1, ep = s.ep ?? -1;
  let rights = [...s.castle].reduce((bits, c) => bits | { K: 1, Q: 2, k: 4, q: 8 }[c], 0);
  const kings = { 1: board.indexOf(KING), [-1]: board.indexOf(-KING) };

  function attacked(target, by) {
    for (const from of HOPS[target]) if (board[from] === KNIGHT * by) return true;
    for (const from of NEAR[target]) if (board[from] === KING * by) return true;
    const row = (target >> 3) + by, col = target % 8; // white pawns attack up the board, so look one row below
    if (row >= 0 && row < 8 && ((col && board[row * 8 + col - 1] === PAWN * by) || (col < 7 && board[row * 8 + col + 1] === PAWN * by))) return true;
    for (let way = 0; way < 8; way++) {
      for (const from of RAYS[target][way]) {
        const piece = board[from] * by;
        if (piece === QUEEN || piece === (way < 4 ? ROOK : BISHOP)) return true;
        if (piece) break;
      }
    }
    return false;
  }

  // A move is from + to * 64 + promotion * 4096. With takes, only captures and promotions.
  function list(takes) {
    const out = [];
    const add = (from, to) => {
      if (!board[to] ? !takes : board[to] * side < 0) out.push(from + to * 64);
      return board[to];
    };
    for (let from = 0; from < 64; from++) {
      const kind = board[from] * side;
      if (kind <= 0) continue;
      if (kind === PAWN) {
        const col = from % 8, one = from - 8 * side, last = one < 8 || one > 55;
        const push = to => { if (last) for (let p = QUEEN; p >= KNIGHT; p--) out.push(from + to * 64 + p * 4096); else out.push(from + to * 64); };
        if (!board[one] && (last || !takes)) {
          push(one);
          if (from >> 3 === (side > 0 ? 6 : 1) && !board[one - 8 * side]) push(one - 8 * side);
        }
        if (col && (board[one - 1] * side < 0 || one - 1 === ep)) push(one - 1);
        if (col < 7 && (board[one + 1] * side < 0 || one + 1 === ep)) push(one + 1);
      } else if (kind === KNIGHT) for (const to of HOPS[from]) add(from, to);
      else if (kind === KING) {
        for (const to of NEAR[from]) add(from, to);
        const [short, long] = side > 0 ? [1, 2] : [4, 8];
        if (!takes && rights & (short | long) && !attacked(from, -side)) {
          if (rights & short && !board[from + 1] && !board[from + 2] && !attacked(from + 1, -side)) out.push(from + (from + 2) * 64);
          if (rights & long && !board[from - 1] && !board[from - 2] && !board[from - 3] && !attacked(from - 1, -side)) out.push(from + (from - 2) * 64);
        }
      } else {
        for (let way = kind === BISHOP ? 4 : 0; way < (kind === ROOK ? 4 : 8); way++) for (const to of RAYS[from][way]) if (add(from, to)) break;
      }
    }
    return out;
  }

  // Makes a move and gives back how to undo it, or null when it would leave the king in check.
  function make(m) {
    const from = m & 63, to = m >> 6 & 63, piece = board[from], kind = piece * side, was = { rights, ep, to: board[to] };
    const passed = kind === PAWN && to === ep, castled = kind === KING && Math.abs(to - from) === 2;
    board[from] = 0;
    board[to] = m >> 12 ? (m >> 12) * side : piece;
    if (passed) board[to + 8 * side] = 0;
    if (castled) { board[to > from ? to + 1 : to - 2] = 0; board[(from + to) / 2] = ROOK * side; }
    if (kind === KING) kings[side] = to;
    rights &= RIGHTS[from] & RIGHTS[to];
    ep = kind === PAWN && Math.abs(to - from) === 16 ? (from + to) / 2 : -1;
    side = -side;
    const undo = () => {
      side = -side;
      ({ rights, ep } = was);
      board[from] = piece;
      board[to] = was.to;
      if (passed) board[to + 8 * side] = -PAWN * side;
      if (castled) { board[to > from ? to + 1 : to - 2] = ROOK * side; board[(from + to) / 2] = 0; }
      if (kind === KING) kings[side] = from;
    };
    if (!attacked(kings[-side], side)) return undo;
    undo();
    return null;
  }

  // How good the position looks for the player to move.
  function score() {
    let total = 0, white = 0, black = 0;
    for (let i = 0; i < 64; i++) {
      const piece = board[i];
      if (piece > 0) { total += WORTH[piece] + (piece === KING ? 0 : PLACE[piece][i]); white += WORTH[piece]; }
      else if (piece < 0) { total -= WORTH[-piece] + (piece === -KING ? 0 : PLACE[-piece][i ^ 56]); black += WORTH[-piece]; }
    }
    // Kings hide while there are many pieces, and come out once few are left.
    const w = kings[1], b = kings[-1];
    total += black > 1500 ? PLACE[KING][w] : middle(w) * 10;
    total -= white > 1500 ? PLACE[KING][b ^ 56] : middle(b) * 10;
    // To finish a won game, push the lone king to the rim and bring yours close.
    if (Math.abs(white - black) > 350 && Math.min(white, black) < 400) {
      const ahead = white > black ? 1 : -1, apart = Math.abs((w >> 3) - (b >> 3)) + Math.abs(w % 8 - b % 8);
      total += ahead * ((3 - middle(ahead > 0 ? b : w)) * 25 + (14 - apart) * 6);
    }
    return total * side;
  }

  // Biggest captures by the smallest pieces first, which cuts the search down the most.
  const order = (moves, first) => {
    const key = m => (m === first ? 1e6 : (board[m >> 6 & 63] ? 1000 + 10 * WORTH[Math.abs(board[m >> 6 & 63])] - WORTH[Math.abs(board[m & 63])] : 0) + (m >> 12 === QUEEN ? 5000 : 0) + (heat[m & 4095] ?? 0));
    return moves.map(m => [key(m), m]).sort((a, b) => b[0] - a[0]).map(pair => pair[1]);
  };
  let left = Infinity;
  const heat = {}; // quiet moves that worked well before

  // Plays out captures until things are calm, so it never stops halfway through a trade.
  function settle(alpha, beta) {
    if (--left < 0) throw OUT;
    const still = score();
    if (still >= beta) return still;
    alpha = Math.max(alpha, still);
    for (const m of order(list(true))) {
      const undo = make(m);
      if (!undo) continue;
      let worth;
      try { worth = -settle(-beta, -alpha); } finally { undo(); }
      if (worth >= beta) return worth;
      alpha = Math.max(alpha, worth);
    }
    return alpha;
  }

  function value(deep, alpha, beta, calm) {
    const check = attacked(kings[side], -side);
    if (deep <= 0 && !(check && calm)) return calm ? settle(alpha, beta) : score();
    if (--left < 0) throw OUT;
    let best = -Infinity;
    for (const m of order(list(false))) {
      const undo = make(m);
      if (!undo) continue;
      let worth;
      try { worth = -value(deep - 1, -beta, -Math.max(alpha, best), calm); } finally { undo(); }
      if (worth > best) best = worth;
      if (best >= beta) {
        if (!board[m >> 6 & 63]) heat[m & 4095] = Math.min(900, (heat[m & 4095] ?? 0) + deep * deep);
        break;
      }
    }
    return best > -Infinity ? best : check ? -MATE - deep : 0; // sooner mates score higher
  }

  return {
    legal: () => list(false).filter(m => { const undo = make(m); undo?.(); return undo; }),
    try: (m, deep, alpha, calm) => {
      const undo = make(m);
      try { return -value(deep - 1, -Infinity, -alpha, calm); } finally { undo(); }
    },
    limit: nodes => { left = nodes; },
  };
}

const spell = m => ({ from: m & 63, to: m >> 6 & 63, ...(m >> 12 && { promote: LETTERS[m >> 12] }) });

export function choose(s, level, rng = Math.random) {
  const { depth, nodes = Infinity, slip = 0, settle = false } = LEVELS[level], look = engine(s);
  look.limit(nodes);
  // Moves that end the game in a draw, such as a third repeat, are worth nothing to either side.
  let ranked = look.legal().map(m => {
    const { from, to, promote } = spell(m), { winner } = playRule(s, from, to, promote);
    return { m, worth: 0, tie: rng(), mates: winner === s.turn, drawn: winner === 'draw' };
  }).sort((a, b) => a.tie - b.tie);
  const mate = ranked.find(entry => entry.mates);
  if (mate) return spell(mate.m);
  for (let deep = 1; deep <= depth && ranked.length > 1; deep++) {
    try {
      let best = -Infinity;
      ranked = ranked.map(entry => {
        const worth = entry.drawn ? 0 : look.try(entry.m, deep, slip ? -Infinity : best, settle);
        best = Math.max(best, worth);
        return { ...entry, worth };
      }).sort((a, b) => b.worth - a.worth);
    } catch (error) {
      if (error !== OUT) throw error;
      break; // keeps the answer from the last full look
    }
    if (Math.abs(ranked[0].worth) >= MATE) break;
  }
  const lesser = ranked.slice(1, 4);
  return spell((lesser.length && ranked[0].worth < MATE && rng() < slip ? lesser[Math.floor(rng() * lesser.length)] : ranked[0]).m);
}

// Every move it thinks it has, as text, to check against rules.js.
export const legal = s => engine(s).legal().map(spell).map(({ from, to, promote = '' }) => `${from}-${to}${promote}`).sort();
