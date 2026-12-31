const WAYS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

export function newGame() {
  const board = Array(64).fill(null);
  board[27] = board[36] = 1;
  board[28] = board[35] = 0;
  return { board, turn: 0, last: null, skipped: false, winner: null };
}

function flips(board, player, i) {
  if (board[i] !== null) return [];
  return WAYS.flatMap(([dy, dx]) => {
    const line = [];
    for (let y = (i >> 3) + dy, x = (i % 8) + dx; y >= 0 && y < 8 && x >= 0 && x < 8; y += dy, x += dx) {
      const owner = board[y * 8 + x];
      if (owner === null) return [];
      if (owner === player) return line;
      line.push(y * 8 + x);
    }
    return [];
  });
}

const open = (board, player) => board.flatMap((_, i) => (flips(board, player, i).length ? [i] : []));
export const moves = s => (s.winner === null ? open(s.board, s.turn) : []);
export const count = (s, player) => s.board.filter(owner => owner === player).length;

export function place(s, i) {
  const turned = s.winner === null ? flips(s.board, s.turn, i) : [];
  if (!turned.length) return null;
  const board = [...s.board];
  for (const k of [i, ...turned]) board[k] = s.turn;
  const next = { board, turn: 1 - s.turn, last: i, skipped: false, winner: null };
  if (open(board, next.turn).length) return next;
  if (open(board, s.turn).length) return { ...next, turn: s.turn, skipped: true };
  const lead = count(next, 0) - count(next, 1);
  return { ...next, winner: lead > 0 ? 0 : lead < 0 ? 1 : 'draw' };
}
