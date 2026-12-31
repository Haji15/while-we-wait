import { rank } from '../../js/cards.js';
import { points, total, worth, isMeld, partners, reach, canDiscard, draw, take, meld, add, discard } from './rules.js';

const value = row => row.reduce((sum, card) => sum + worth(card, row), 0);

// Every set and run that can be made from these cards.
function melds(cards) {
  const found = [], held = new Set(cards);
  for (let r = 0; r < 13; r++) {
    const same = [0, 1, 2, 3].map(of => of * 13 + r).filter(card => held.has(card));
    if (same.length >= 3) found.push(same);
    if (same.length === 4) found.push(...same.map(card => same.filter(c => c !== card)));
  }
  for (const first of cards) {
    const row = [first];
    while (rank(row.at(-1)) !== 0 || row.length === 1) { // an ace can start a run or end it
      const above = rank(row.at(-1)) === 12 ? row.at(-1) - 12 : row.at(-1) + 1;
      if (!held.has(above)) break;
      row.push(above);
      if (row.length >= 3) found.push([...row]);
    }
  }
  return found;
}

// The sets and runs worth the most points, without using a card twice.
function plan(cards) {
  const search = options => {
    let best = { out: [], won: 0 };
    options.forEach((one, i) => {
      const rest = search(options.slice(i + 1).filter(other => !other.some(card => one.includes(card)))), won = rest.won + value(one);
      if (won > best.won) best = { out: [one, ...rest.out], won };
    });
    return best;
  };
  return search(melds(cards));
}

const without = (cards, gone) => cards.filter(card => !gone.includes(card));
const spot = (s, card) => s.melds.findIndex(row => isMeld([...row, card]));

// The ways to play one card: { meld: cards } or { add: cards, to }.
const uses = (s, card, hand) => [
  ...melds(hand).filter(row => row.includes(card)).map(cards => ({ meld: cards })),
  ...s.melds.flatMap((row, to) => { const cards = reach(row, card, hand); return cards ? [{ add: cards, to }] : []; }),
];

// What a hand could put down now, and what it would be left holding.
function outlook(s, hand) {
  const { out, won } = plan(hand), rest = without(hand, out.flat()), extra = rest.filter(card => spot(s, card) >= 0);
  return { won: won + total(extra), left: total(without(rest, extra)) };
}

function bestUse(s, card, hand) {
  let best = null;
  for (const use of uses(s, card, hand)) {
    const cards = use.meld ?? use.add, then = outlook(s, without(hand, cards)), won = then.won + (use.meld ? value(cards) : total(cards));
    if (!best || won - then.left > best.won - best.left) best = { use, won, left: then.left };
  }
  return best;
}

// How much a card is worth keeping: the ways it could still become part of a meld, leaving out cards known to be gone.
const hope = (card, hand, gone) => partners(card).filter(([a, b]) => (hand.includes(a) ? !hand.includes(b) && !gone.has(b) : hand.includes(b) && !gone.has(a))).length;

// Which discard to take, or -1 for the deck. With the deck empty it has to be a discard, so the top one if nothing is better.
// Points gained count in full. Cards left over count against it,
// though Hard isn't worried until the hand is nearly done.
function pick(s, level, rng) {
  const { hand } = s.players[s.turn], top = s.discard.length - 1, now = outlook(s, hand);
  const late = s.stock.length <= 4 || s.players.some((p, i) => i !== s.turn && p.hand.length <= 3), fear = level !== 'hard' || late ? 0.5 : 0;
  let best = s.stock.length ? -1 : top, most = level === 'hard' ? 2 : 4;
  for (let i = top; i >= 0; i--) {
    if (level === 'easy' && i < top && rng() < 0.8) continue;
    if (level === 'medium' && i < top - 7) break; // a big armful looks scary
    const got = [...hand, ...s.discard.slice(i)], then = bestUse(s, s.discard[i], got);
    if (!then) continue;
    const gain = then.won - now.won - fear * (then.left - now.left);
    if (gain > most) [best, most] = [i, gain];
  }
  return best;
}

// One step of a turn: { take: i }, { draw }, { meld: cards }, { add: cards, to } or { discard: card }.
export function choose(s, level, rng = Math.random) {
  const { hand } = s.players[s.turn], easy = level === 'easy', hard = level === 'hard';
  if (!s.drawn) {
    const i = pick(s, level, rng);
    return i >= 0 && (!easy || !s.stock.length || rng() < 0.5) ? { take: i } : { draw: true };
  }
  if (s.must !== null) return bestUse(s, s.must, hand).use;
  const [down] = plan(hand).out;
  if (down && (!easy || rng() < 0.8)) return { meld: down };
  const extra = hand.find(card => spot(s, card) >= 0);
  if (extra !== undefined && (!easy || rng() < 0.5)) return { add: [extra], to: spot(s, extra) };
  const able = hand.filter(card => canDiscard({ ...s, covered: false }, card));
  if (easy && rng() < 0.4) return { discard: able[Math.floor(rng() * able.length)] };
  // Easy and Medium give up big cards with no neighbors first, and sometimes just the biggest. Hard keeps big cards, since they
  // score most, and holds on to anything that would let the next player reach into the discards.
  const gone = new Set(hard ? [...s.discard, ...s.melds.flat()] : []), careless = !hard && rng() < 0.2;
  const unseen = card => !gone.has(card) && !hand.includes(card), feeds = (a, b) => s.discard.includes(a) && unseen(b);
  const keep = card => {
    const ways = careless ? 0 : hope(card, without(hand, [card]), gone);
    if (!hard) return (ways ? 25 : 0) - points(card);
    return (ways ? 25 : 0) + 3 * points(card) + 30 * partners(card).filter(([a, b]) => feeds(a, b) || feeds(b, a)).length;
  };
  return { discard: able.reduce((worst, card) => (keep(card) < keep(worst) ? card : worst)) };
}

export const act = (s, choice) => (choice.take !== undefined ? take(s, choice.take) : choice.draw ? draw(s) : choice.meld ? meld(s, choice.meld) : choice.add ? add(s, choice.add, choice.to) : discard(s, choice.discard));
