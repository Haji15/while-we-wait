export const DICE = 5;

// phase: 'bid' -> 'reveal' (everyone looks) -> 'bid' or 'over'. covered hides the dice between players.
export const newGame = (names, rng = Math.random) => deal({ players: names.map(name => ({ name, dice: Array(DICE).fill(0) })) }, 0, rng);

function deal(s, turn, rng) {
  const players = s.players.map(p => ({ ...p, dice: p.dice.map(() => 1 + Math.floor(rng() * 6)) }));
  return { players, turn, bid: null, result: null, phase: 'bid', covered: true };
}

export const inPlay = s => s.players.reduce((n, p) => n + p.dice.length, 0);
export const reveal = s => ({ ...s, covered: false });
export const cover = s => (s.phase === 'bid' ? { ...s, covered: true } : s);

function after(s, turn) {
  do turn = (turn + 1) % s.players.length; while (!s.players[turn].dice.length);
  return turn;
}

// A bid goes up in number, or keeps the number and goes up in face.
export function canBid(s, count, face) {
  if (s.phase !== 'bid' || ![count, face].every(Number.isInteger) || count < 1 || count > inPlay(s) || face < 1 || face > 6) return false;
  return !s.bid || count > s.bid.count || (count === s.bid.count && face > s.bid.face);
}

export function bid(s, count, face) {
  if (s.covered || !canBid(s, count, face)) return null;
  return { ...s, bid: { count, face, by: s.turn }, turn: after(s, s.turn), covered: true };
}

export function call(s) {
  if (s.covered || s.phase !== 'bid' || !s.bid) return null;
  const actual = s.players.reduce((n, p) => n + p.dice.filter(d => d === s.bid.face).length, 0);
  return { ...s, phase: 'reveal', result: { actual, caller: s.turn, loser: actual >= s.bid.count ? s.turn : s.bid.by } };
}

// The loser drops a die and starts the next round.
export function next(s, rng = Math.random) {
  if (s.phase !== 'reveal') return null;
  const { loser } = s.result;
  const left = { ...s, players: s.players.with(loser, { ...s.players[loser], dice: s.players[loser].dice.slice(1) }) };
  if (left.players.filter(p => p.dice.length).length === 1) return { ...left, phase: 'over', turn: after(left, loser) };
  return deal(left, left.players[loser].dice.length ? loser : after(left, loser), rng);
}
