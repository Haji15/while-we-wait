// Player 0 starts at the bottom and moves up. Squares are 0-63 from the top left.
// chain is the square of a piece that must keep jumping.
const at = (row, col) => (row >= 0 && row < 8 && col >= 0 && col < 8 ? row * 8 + col : null);

export function newGame() {
  const board = Array.from({ length: 64 }, (_, i) => {
    const row = i >> 3, dark = (row + i) % 2 === 1;
    return !dark || (row > 2 && row < 5) ? null : { player: row < 3 ? 1 : 0, king: false };
  });
  return { board, turn: 0, chain: null, quiet: 0, last: null, winner: null };
}

function options(board, from, jumps) {
  const { player, king } = board[from], row = from >> 3, col = from % 8;
  return (king ? [-1, 1] : [player ? 1 : -1]).flatMap(dy => [-1, 1].flatMap(dx => {
    const near = at(row + dy, col + dx), far = at(row + 2 * dy, col + 2 * dx);
    if (!jumps) return near !== null && !board[near] ? [{ from, to: near }] : [];
    return far !== null && !board[far] && board[near] && board[near].player !== player ? [{ from, to: far, over: near }] : [];
  }));
}

// A jump must be taken when there is one.
export function moves(s) {
  if (s.winner !== null) return [];
  const mine = s.chain !== null ? [s.chain] : s.board.flatMap((piece, i) => (piece?.player === s.turn ? [i] : []));
  const jumps = mine.flatMap(i => options(s.board, i, true));
  return jumps.length || s.chain !== null ? jumps : mine.flatMap(i => options(s.board, i, false));
}

export function move(s, from, to) {
  const m = moves(s).find(o => o.from === from && o.to === to);
  if (!m) return null;
  const board = [...s.board], piece = board[from];
  const crowned = !piece.king && (to >> 3) === (piece.player ? 7 : 0);
  board[from] = null;
  board[to] = { ...piece, king: piece.king || crowned };
  if (m.over !== undefined) board[m.over] = null;
  const next = { ...s, board, last: { from, to }, chain: null, quiet: piece.king && m.over === undefined ? s.quiet + 1 : 0 };
  if (m.over !== undefined && !crowned && options(board, to, true).length) return { ...next, chain: to };
  next.turn = 1 - s.turn;
  if (!moves(next).length) next.winner = s.turn;
  else if (next.quiet >= 80) next.winner = 'draw'; // 40 king moves each with nothing taken
  return next;
}
