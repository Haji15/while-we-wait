export const COLS = 7;
export const ROWS = 6;

export const newGame = () => ({ board: Array(COLS * ROWS).fill(null), turn: 0, last: null, line: [], winner: null });

function lineThrough(board, i) {
  const row = Math.floor(i / COLS), col = i % COLS, player = board[i];
  for (const [dy, dx] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const line = [i];
    for (const way of [1, -1]) {
      for (let k = way; ; k += way) {
        const y = row + k * dy, x = col + k * dx;
        if (y < 0 || y >= ROWS || x < 0 || x >= COLS || board[y * COLS + x] !== player) break;
        line.push(y * COLS + x);
      }
    }
    if (line.length >= 4) return line;
  }
  return [];
}

export function drop(s, col) {
  if (s.winner !== null) return null;
  let i = (ROWS - 1) * COLS + col;
  while (i >= 0 && s.board[i] !== null) i -= COLS;
  if (i < 0) return null;
  const board = s.board.with(i, s.turn), line = lineThrough(board, i);
  const winner = line.length ? s.turn : board.includes(null) ? null : 'draw';
  return { board, turn: winner === null ? 1 - s.turn : s.turn, last: i, line, winner };
}
