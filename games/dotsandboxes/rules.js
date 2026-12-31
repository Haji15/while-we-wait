// Lines 0-29 run across (6 rows of 5). Lines 30-59 run down (5 rows of 6).
export const SIDE = 5;
const ACROSS = SIDE * (SIDE + 1);

export const newGame = () => ({
  lines: Array(ACROSS * 2).fill(null), boxes: Array(SIDE * SIDE).fill(null), turn: 0, last: null, winner: null,
});

export function sides(box) {
  const row = Math.floor(box / SIDE), col = box % SIDE, left = ACROSS + row * (SIDE + 1) + col;
  return [box, box + SIDE, left, left + 1];
}

export const count = (s, player) => s.boxes.filter(owner => owner === player).length;

// Closing a box earns another turn.
export function draw(s, line) {
  if (s.winner !== null || s.lines[line] !== null) return null;
  const lines = s.lines.with(line, s.turn);
  const boxes = s.boxes.map((owner, box) => owner ?? (sides(box).every(k => lines[k] !== null) ? s.turn : null));
  const closed = count({ boxes }, null) < count(s, null);
  const next = { lines, boxes, turn: closed ? s.turn : 1 - s.turn, last: line, winner: null };
  if (!boxes.includes(null)) next.winner = count(next, 0) > count(next, 1) ? 0 : 1; // 25 boxes, so never a tie
  return next;
}
