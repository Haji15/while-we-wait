import { inPlay } from './rules.js';

const TRIES = 60; // how many ways hard imagines the hidden dice for each choice

// The chance that at least `need` of n hidden dice show one number.
export function chance(need, n) {
  if (need <= 0) return 1;
  let total = 0, term = (5 / 6) ** n;
  for (let k = 0; k <= n; k++) {
    if (k >= need) total += term;
    term *= (n - k) / (k + 1) / 5;
  }
  return total;
}

// All the computer may know: its own dice, how many everyone has, and the bid.
export const seen = s => ({ mine: s.players[s.turn].dice, sizes: s.players.map(p => p.dice.length), turn: s.turn, total: inPlay(s), bid: s.bid });

const have = (dice, face) => dice.filter(d => d === face).length;

function higher(bid, total, reach) {
  const out = [];
  for (let count = bid?.count ?? 1; count <= Math.min(total, (bid?.count ?? 0) + reach); count++) {
    for (let face = 1; face <= 6; face++) if (!bid || count > bid.count || face > bid.face) out.push([count, face]);
  }
  return out;
}

// Weighs the chance the bid is true against its own safest higher bid.
function steady({ mine, total, bid }, rng) {
  const hidden = total - mine.length, truth = (count, face) => chance(count - have(mine, face), hidden);
  if (!bid) {
    const face = [1, 2, 3, 4, 5, 6].map(f => [have(mine, f) + rng(), f]).sort((a, b) => b[0] - a[0])[0][1];
    return { bid: [Math.min(total, Math.max(1, Math.round(hidden / 6)) + Math.max(0, have(mine, face) - (rng() < 0.5 ? 1 : 0))), face] };
  }
  const [best] = higher(bid, total, 2).map(b => [(1 - truth(...b)) * 0.75 + rng() * 0.1, b]).sort((a, b) => a[0] - b[0]);
  return !best || truth(bid.count, bid.face) < best[0] ? { call: true } : { bid: best[1] };
}

// Gives { bid: [count, face] } or { call: true }.
export function choose(s, level, rng = Math.random) {
  const know = seen(s), { mine, total, bid } = know;
  if (level === 'medium') return steady(know, rng);
  if (level === 'easy') {
    const bids = higher(bid, total, 2), fair = bids.filter(([count, face]) => count === (bid?.count ?? 1) || have(mine, face) > 0);
    if (bid && (!bids.length || chance(bid.count - have(mine, bid.face), total - mine.length) + (rng() - 0.5) * 0.5 < 0.35)) return { call: true };
    return { bid: (fair.length ? fair : bids)[Math.floor(rng() * (fair.length || bids.length))] };
  }
  // Imagines the hidden dice many times, plays out the round after each choice, and takes the one that loses least.
  const options = [...(bid ? [{ call: true }] : []), ...higher(bid, total, bid ? 2 : Math.max(2, Math.ceil(total / 3))).map(b => ({ bid: b }))], lost = options.map(() => 0);
  for (let n = 0; n < TRIES; n++) {
    const hands = imagine(know, rng);
    options.forEach((option, i) => { lost[i] += round(know, hands, option, rng); });
  }
  return options[lost.indexOf(Math.min(...lost))];
}

// Rolls dice for the others. Whoever bid most likely holds that number, so rolls without it are often thrown again.
function imagine({ mine, sizes, turn, bid }, rng) {
  return sizes.map((size, i) => {
    if (i === turn) return mine;
    let dice;
    do dice = Array.from({ length: size }, () => 1 + Math.floor(rng() * 6)); while (bid?.by === i && !dice.includes(bid.face) && rng() < 0.75);
    return dice;
  });
}

// 1 if this player loses the round, and a little less than 0 if the player they can beat does.
function round({ sizes, turn: me, total, bid }, hands, option, rng) {
  let turn = me;
  while (true) {
    if (option.call) {
      const loser = hands.flat().filter(d => d === bid.face).length >= bid.count ? turn : bid.by;
      return loser === me ? 1 : -1 / (sizes.filter(Boolean).length - 1);
    }
    bid = { count: option.bid[0], face: option.bid[1], by: turn };
    do turn = (turn + 1) % sizes.length; while (!sizes[turn]);
    option = steady({ mine: hands[turn], total, bid }, rng);
  }
}
