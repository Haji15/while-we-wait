import { search } from '../../js/search.js';
import { SIDE, sides, draw, count } from './rules.js';

const LEVELS = { easy: { slip: 0.3 }, medium: { slip: 0.05 }, hard: { depth: 40, nodes: 30000 } };
const BOXES = Array.from({ length: SIDE * SIDE }, (_, box) => sides(box));
// The one or two boxes each line belongs to.
const TOUCHES = Array.from({ length: SIDE * (SIDE + 1) * 2 }, (_, line) => BOXES.flatMap((lines, box) => (lines.includes(line) ? [box] : [])));

const drawn = (s, box) => BOXES[box].filter(line => s.lines[line] !== null).length;
const free = (s, box) => BOXES[box].filter(line => s.lines[line] === null);
const empty = s => s.lines.flatMap((owner, line) => (owner === null ? [line] : []));
const isSafe = (s, line) => TOUCHES[line].every(box => drawn(s, box) < 2);
const closes = (s, line) => TOUCHES[line].some(box => drawn(s, box) === 3);

// The lines worth thinking about. Boxes in a row fall together, so one line stands for the whole chain.
function worthwhile(s) {
  const ends = BOXES.flatMap((_, box) => (drawn(s, box) === 3 ? [box] : []));
  if (ends.length) {
    const out = [free(s, ends[0])[0]];
    // Or leave the last boxes of a chain, so the other player has to open the next one.
    for (const end of ends) {
      const [line] = free(s, end), next = TOUCHES[line].find(box => box !== end);
      if (next === undefined || drawn(s, next) !== 2) continue;
      const beyond = free(s, next).find(l => l !== line), last = TOUCHES[beyond].find(box => box !== next);
      if (last === undefined || drawn(s, last) < 2 || (drawn(s, last) === 2 && TOUCHES[free(s, last).find(l => l !== beyond)].some(box => ends.includes(box)))) out.push(beyond);
    }
    return [...new Set(out)];
  }
  const lines = empty(s), safe = lines.filter(line => isSafe(s, line));
  // With many safe lines left, any will do: nothing is decided yet.
  if (safe.length > 9) return safe;
  const seen = new Set(), openers = [];
  for (const line of lines) {
    if (seen.has(line) || isSafe(s, line)) continue;
    // Follows the chain through every box that already has two sides.
    const chain = new Set([line]), boxes = new Set(), queue = [line];
    while (queue.length) {
      for (const box of TOUCHES[queue.pop()]) {
        if (boxes.has(box) || drawn(s, box) !== 2) continue;
        boxes.add(box);
        for (const l of free(s, box)) if (!chain.has(l)) { chain.add(l); queue.push(l); }
      }
    }
    chain.forEach(l => seen.add(l));
    // Two boxes are given away by the line between them, which can't be turned into a trap.
    openers.push(boxes.size === 2 ? [...chain].find(l => TOUCHES[l].every(box => boxes.has(box)) && TOUCHES[l].length === 2) ?? line : line);
  }
  return [...safe, ...openers];
}

const game = {
  moves: worthwhile,
  play: draw,
  score: s => count(s, s.turn) - count(s, 1 - s.turn),
};

export function choose(s, level, rng = Math.random) {
  const pick = list => list[Math.floor(rng() * list.length)];
  const lines = empty(s), safe = lines.filter(line => isSafe(s, line)), { slip = 0, ...ahead } = LEVELS[level];
  if (rng() < slip) return pick(lines);
  const closing = lines.filter(line => closes(s, line));
  if (level === 'hard') return !closing.length && safe.length > 9 ? pick(safe) : search(game, s, ahead, rng);
  if (closing.length) return pick(closing);
  if (safe.length) return pick(safe);
  // Something has to be given away. Medium gives away the fewest boxes.
  return level === 'easy' ? pick(lines) : lines.map(line => [given(s, line), line]).sort((a, b) => a[0] - b[0])[0][1];
}

// How many boxes the other player can close in a row after this line.
function given(s, line) {
  let next = draw(s, line), boxes = 0;
  while (next.winner === null) {
    const close = empty(next).find(l => closes(next, l));
    if (close === undefined) break;
    const before = count(next, next.turn), player = next.turn;
    next = draw(next, close);
    boxes += count(next, player) - before;
  }
  return boxes;
}
