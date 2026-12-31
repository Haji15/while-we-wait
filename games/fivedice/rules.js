const sum = dice => dice.reduce((a, b) => a + b, 0);
const most = dice => Math.max(...dice.map(d => dice.filter(x => x === d).length));
const run = (dice, length) => [1, 2, 3].some(from => Array.from({ length }, (_, k) => from + k).every(n => n < 7 && dice.includes(n)));

const upper = (name, n) => ({ id: name.toLowerCase(), name, score: dice => n * dice.filter(d => d === n).length });
export const UPPER = ['Ones', 'Twos', 'Threes', 'Fours', 'Fives', 'Sixes'].map((name, i) => upper(name, i + 1));
export const LOWER = [
  { id: 'three', name: '3 of a kind', score: dice => (most(dice) >= 3 ? sum(dice) : 0) },
  { id: 'four', name: '4 of a kind', score: dice => (most(dice) >= 4 ? sum(dice) : 0) },
  { id: 'house', name: 'Full house', score: dice => (most(dice) === 3 && new Set(dice).size === 2 ? 25 : 0) },
  { id: 'small', name: 'Run of 4', score: dice => (run(dice, 4) ? 30 : 0) },
  { id: 'large', name: 'Run of 5', score: dice => (run(dice, 5) ? 40 : 0) },
  { id: 'five', name: '5 of a kind', score: dice => (most(dice) === 5 ? 50 : 0) },
  { id: 'chance', name: 'Chance', score: sum },
];
const ROWS = [...UPPER, ...LOWER];
export const BONUS_AT = 63;
export const BONUS = 35;

const freshTurn = { dice: null, held: [false, false, false, false, false], rolls: 3 };
export const newGame = names => ({ players: names.map(name => ({ name, card: {} })), turn: 0, ...freshTurn, winners: null });

export function roll(s, rng = Math.random) {
  if (s.winners || !s.rolls || (s.dice && s.held.every(Boolean))) return null;
  return { ...s, rolls: s.rolls - 1, dice: s.held.map((held, i) => (held ? s.dice[i] : 1 + Math.floor(rng() * 6))) };
}

export const hold = (s, i) => (s.dice && s.rolls && !s.winners ? { ...s, held: s.held.with(i, !s.held[i]) } : null);

export function totals({ card }) {
  const add = rows => sum(rows.map(row => card[row.id] ?? 0));
  const top = add(UPPER), bonus = top >= BONUS_AT ? BONUS : 0;
  return { top, bonus, total: top + bonus + add(LOWER) };
}

export function score(s, id) {
  const row = ROWS.find(r => r.id === id), player = s.players[s.turn];
  if (s.winners || !s.dice || !row || id in player.card) return null;
  const players = s.players.with(s.turn, { ...player, card: { ...player.card, [id]: row.score(s.dice) } });
  const next = { ...s, players, turn: (s.turn + 1) % players.length, ...freshTurn };
  if (players.every(p => Object.keys(p.card).length === ROWS.length)) {
    const best = Math.max(...players.map(p => totals(p).total));
    next.winners = players.flatMap((p, i) => (totals(p).total === best ? [i] : []));
  }
  return next;
}
