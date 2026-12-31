import { UPPER, LOWER, BONUS_AT, totals } from './rules.js';

const ROWS = [...UPPER, ...LOWER];
// About what each row brings in with good play. Hard only takes a row when it beats this, so it doesn't waste good rows.
const PAR = { ones: 2, twos: 5, threes: 8.5, fours: 12, fives: 15.5, sixes: 19, three: 21, four: 13, house: 21, small: 28, large: 31, five: 14, chance: 22 };

// Every set of up to five dice, sorted, with the smaller sets last.
const SETS = [[]];
for (const set of SETS) if (set.length < 5) for (let d = set.at(-1) ?? 1; d <= 6; d++) SETS.push([...set, d]);
SETS.reverse();
const key = dice => [...dice].sort().join('');
const FULL = SETS.filter(set => set.length === 5);
const WITH = new Map(SETS.filter(set => set.length < 5).map(set => [key(set), [1, 2, 3, 4, 5, 6].map(d => key([...set, d]))]));
const keeps = dice => Array.from({ length: 32 }, (_, bits) => dice.map((_, i) => Boolean(bits >> i & 1)));

function worth(row, dice, player, level) {
  const points = row.score(dice);
  if (level !== 'hard') return points;
  const face = UPPER.indexOf(row) + 1, needed = totals(player).top < BONUS_AT;
  // Three of each number earns the bonus, so upper rows count for more above that and less below it.
  return points - PAR[row.id] + (face && needed ? (points - 3 * face) * 0.45 : 0);
}

// Gives { roll: true }, { hold: [five true or false] } to roll again, or { score: row id }.
export function choose(s, level, rng = Math.random) {
  if (!s.dice) return { roll: true };
  const player = s.players[s.turn], open = ROWS.filter(row => !(row.id in player.card));
  const best = dice => open.map(row => [worth(row, dice, player, level), row.id]).sort((a, b) => b[0] - a[0])[0];
  const stop = { score: best(s.dice)[1] };
  if (!s.rolls) return stop;
  if (level === 'easy') {
    // Collects the number it has the most of, and sometimes settles too early.
    if (rng() < 0.2 || best(s.dice)[0] >= 25) return stop;
    const most = [1, 2, 3, 4, 5, 6].map(d => [s.dice.filter(x => x === d).length, d]).sort((a, b) => b[0] - a[0] || b[1] - a[1])[0][1];
    const hold = s.dice.map(d => d === most);
    return hold.every(Boolean) ? stop : { hold };
  }
  // Works out what each set of kept dice is worth on average, one roll at a time from the last roll back.
  let after = new Map(FULL.map(dice => [key(dice), best(dice)[0]])), kept;
  for (let roll = level === 'hard' ? s.rolls : 1; roll > 0; roll--) {
    kept = new Map(after);
    for (const set of SETS) if (set.length < 5) kept.set(key(set), WITH.get(key(set)).reduce((sum, next) => sum + kept.get(next), 0) / 6);
    if (roll > 1) after = new Map(FULL.map(dice => [key(dice), Math.max(...keeps(dice).map(hold => kept.get(key(dice.filter((_, i) => hold[i])))))]));
  }
  const [value, hold] = keeps(s.dice).map(hold => [kept.get(key(s.dice.filter((_, i) => hold[i]))), hold]).sort((a, b) => b[0] - a[0])[0];
  return hold.every(Boolean) || value <= best(s.dice)[0] ? stop : { hold };
}
