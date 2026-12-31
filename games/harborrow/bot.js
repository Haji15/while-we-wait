import { BOARD, GROUPS } from './board.js';
import * as rules from './rules.js';

// keep: cash it likes to hold back. sets: how much it values a full color set. gain: the least it wants from a trade.
const LEVELS = {
  easy: { keep: 500, sets: 0.3, gain: 0 },
  medium: { keep: 350, sets: 1, gain: 30 },
  hard: { keep: 40, sets: 1.8, gain: 40 },
};
const GROUP_SQUARES = Object.fromEntries(Object.keys(GROUPS).map(g => [g, BOARD.flatMap((q, i) => (q.group === g ? [i] : []))]));
const sum = list => list.reduce((a, b) => a + b, 0);

// Roughly what a player's things are worth in dollars.
function wealth(s, player, { sets }) {
  let total = s.players[player].cash;
  for (const i of rules.owned(s, player)) total += s.mortgaged[i] ? BOARD[i].price * 0.45 : BOARD[i].price;
  for (const [g, squares] of Object.entries(GROUP_SQUARES)) {
    const mine = squares.filter(i => s.owner[i] === player).length, price = sum(squares.map(i => BOARD[i].price));
    total += mine === squares.length ? price * sets : mine > 1 ? price * sets * 0.15 : 0;
    total += sum(squares.map(i => (s.owner[i] === player ? s.houses[i] : 0))) * GROUPS[g].house;
  }
  const ferries = rules.owned(s, player).filter(i => BOARD[i].type === 'ferry').length;
  return total + [0, 0, 40, 120, 240][ferries];
}

// Whether a computer player says yes to a trade someone else offers.
export function accepts(s, offer, level) {
  const next = rules.trade(s, offer), like = LEVELS[level];
  if (!next) return false;
  const mine = wealth(next, offer.to, like) - wealth(s, offer.to, like), theirs = wealth(next, s.turn, like) - wealth(s, s.turn, like);
  return mine >= like.gain && (level === 'easy' || mine >= theirs * 0.45); // it won't hand over a much better deal than it gets
}

export const offerKey = ({ to, give, get, pay }) => [to, give, get, pay].join('|');

// A trade that finishes a color set and that the other player might want too.
function offer(s, level) {
  const me = s.turn, like = LEVELS[level], { cash, refused = [] } = s.players[me];
  const spare = rules.owned(s, me).filter(i => rules.canTrade(s, i) && !(BOARD[i].group && rules.hasSet(s, me, BOARD[i].group)));
  let best = null;
  for (const squares of Object.values(GROUP_SQUARES)) {
    const missing = squares.filter(i => s.owner[i] !== me);
    if (missing.length !== 1 || s.owner[missing[0]] === null || !rules.canTrade(s, missing[0])) continue;
    const [want] = missing, to = s.owner[want];
    for (const give of [[], ...spare.filter(i => !squares.includes(i)).map(i => [i])]) {
      for (const pay of [0, 0.5, 1, 1.5, 2, 3].map(times => Math.round(BOARD[want].price * times / 10) * 10)) {
        const deal = { to, give, get: [want], pay, ask: 0 };
        if (pay > cash - like.keep / 2 || refused.includes(offerKey(deal)) || !accepts(s, deal, s.players[to].bot ?? 'medium')) continue;
        const next = rules.trade(s, deal), gain = wealth(next, me, like) - wealth(s, me, like);
        if (gain > like.gain && (!best || gain > best.gain)) best = { gain, deal };
        break; // paying more for the same place is never better
      }
    }
  }
  return best?.deal;
}

// Gives [name of a rule, ...what to pass it], such as ['build', 5]. The rules decide if it is allowed.
export function choose(s, level, rng = Math.random) {
  const like = LEVELS[level], me = s.turn, { cash, pos, dock } = s.players[me], mine = rules.owned(s, me);
  const can = (rule, ...args) => rules[rule](s, ...args) !== null;
  const inSet = i => BOARD[i].group && rules.hasSet(s, me, BOARD[i].group);
  if (s.debt) {
    if (can('settle')) return ['settle'];
    // Mortgages loose places first, then sells houses, then breaks up sets.
    const loose = mine.filter(i => can('mortgage', i)).sort((a, b) => Boolean(inSet(a)) - Boolean(inSet(b)) || BOARD[a].price - BOARD[b].price);
    if (loose.length && !inSet(loose[0])) return ['mortgage', loose[0]];
    const house = mine.filter(i => can('sell', i)).sort((a, b) => BOARD[a].price - BOARD[b].price)[0];
    if (house !== undefined) return ['sell', house];
    return loose.length ? ['mortgage', loose[0]] : ['bankrupt'];
  }
  if (s.phase === 'buy') {
    const { price, group } = BOARD[pos], squares = GROUP_SQUARES[group] ?? [];
    const others = squares.filter(i => i !== pos).map(i => s.owner[i]);
    const matters = group && others.every(owner => owner !== null && owner === others[0]); // it finishes a set, or stops one
    const keep = level === 'easy' ? like.keep * rng() * 1.5 : matters && level === 'hard' ? 0 : like.keep / 2;
    return [can('buy') && cash - price >= keep ? 'buy' : 'skip'];
  }
  const spend = cash - like.keep;
  const sites = mine.filter(i => can('build', i) && GROUPS[BOARD[i].group].house <= spend);
  if (sites.length && (level !== 'easy' || rng() < 0.5)) {
    // The third house raises the rent the most, so finish one set before starting another.
    return ['build', sites.sort((a, b) => s.houses[b] - s.houses[a] || (level === 'easy' ? 0 : BOARD[b].price - BOARD[a].price))[0]];
  }
  const back = mine.filter(i => can('redeem', i) && rules.redeemCost(i) <= spend - 100).sort((a, b) => Boolean(inSet(b)) - Boolean(inSet(a)))[0];
  if (back !== undefined) return ['redeem', back];
  if (s.phase === 'end') {
    const deal = level !== 'easy' && rng() < (level === 'hard' ? 0.7 : 0.35) && offer(s, level);
    return deal ? ['trade', deal] : ['endTurn'];
  }
  // Early on it pays to get out and buy. Later the Dry Dock is a safe place to sit.
  const forSale = BOARD.filter((q, i) => q.price && s.owner[i] === null).length;
  if (dock && can('leaveDock') && forSale > (level === 'hard' ? 6 : 3) && cash > 200 && level !== 'easy') return ['leaveDock'];
  return ['roll'];
}
