import { search } from '../../js/search.js';
import { COLS, ROWS, drop } from './rules.js';

const LEVELS = { easy: { depth: 1, slip: 0.3 }, medium: { depth: 3, slip: 0.12 }, hard: { depth: 12, nodes: 50000 } };
const ORDER = [3, 2, 4, 1, 5, 0, 6]; // the middle columns are worth the most, so try them first
const WORTH = [0, 1, 5, 25];

// Every run of four squares on the board.
const LINES = [];
for (let y = 0; y < ROWS; y++) {
  for (let x = 0; x < COLS; x++) {
    for (const [dy, dx] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      if (y + 3 * dy < ROWS && x + 3 * dx < COLS && x + 3 * dx >= 0) LINES.push([0, 1, 2, 3].map(k => (y + k * dy) * COLS + x + k * dx));
    }
  }
}

const game = {
  moves: s => ORDER.filter(col => s.board[col] === null),
  play: drop,
  score({ board, turn }) {
    let total = 0;
    for (const line of LINES) {
      let mine = 0, theirs = 0;
      for (const i of line) {
        if (board[i] === turn) mine++;
        else if (board[i] !== null) theirs++;
      }
      if (!theirs) total += WORTH[mine];
      else if (!mine) total -= WORTH[theirs];
    }
    return total;
  },
};

export const choose = (s, level, rng) => search(game, s, LEVELS[level], rng);
