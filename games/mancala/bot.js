import { search } from '../../js/search.js';
import { STORE, sow } from './rules.js';

const LEVELS = { easy: { depth: 1, slip: 0.35 }, medium: { depth: 3, slip: 0.12 }, hard: { depth: 14, nodes: 200000 } };

const game = {
  moves: ({ pits, turn }) => [5, 4, 3, 2, 1, 0].map(i => i + turn * 7).filter(i => pits[i]),
  play: sow,
  score: ({ pits, turn }) => pits[STORE[turn]] - pits[STORE[1 - turn]],
};

export const choose = (s, level, rng) => search(game, s, LEVELS[level], rng);
