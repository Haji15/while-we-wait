import { suit, rank, shortName } from '../../js/cards.js';
import { shuffled } from '../../js/shuffled.js';

export const TARGET = 500;
export const IDLE = 3; // with the deck empty, how many turns each can pass with nothing played before the hand ends

// Lowest first. An ace beside a king goes last, so it counts as high.
function inOrder(cards) {
  const row = [...cards].sort((a, b) => a - b);
  return rank(row[0]) === 0 && rank(row.at(-1)) === 12 ? [...row.slice(1), row[0]] : row;
}

// Three or four of a kind, or three or more in a row in one suit. Aces are low or high, but a run can't go around the corner.
export function isMeld(cards) {
  if (cards.length < 3) return false;
  if (cards.every(card => rank(card) === rank(cards[0]))) return true;
  const row = inOrder(cards);
  return row.every((card, i) => suit(card) === suit(row[0]) && rank(card) === (rank(row[0]) + i) % 13);
}

export const points = card => (rank(card) === 0 ? 15 : Math.min(rank(card) + 1, 10));
export const total = cards => cards.reduce((sum, card) => sum + points(card), 0);
// What a card counts for in a set or run. A low ace, next to a two, is only 1.
export const worth = (card, row) => (rank(card) === 0 && row.includes(card + 1) && !row.includes(card + 12) ? 1 : points(card));
// The points a player has put on the table.
export const down = (s, i) => s.melds.reduce((sum, row) => sum + row.reduce((n, card) => n + (s.owner[card] === i ? worth(card, row) : 0), 0), 0);

export function newGame(names, rng = Math.random) {
  return deal({ players: names.map(name => ({ name, score: 0 })), starter: 0, winners: null }, rng);
}

function deal(s, rng) {
  const deck = shuffled(Array.from({ length: 52 }, (_, i) => i), rng), size = s.players.length === 2 ? 13 : 7;
  const players = s.players.map(p => ({ ...p, hand: deck.splice(0, size) }));
  // owner: who played each card on the table. fresh: the cards just drawn. must: a card that has to be played before anything else.
  return { ...s, players, discard: deck.splice(0, 1), stock: deck, melds: [], owner: {}, turn: s.starter, drawn: false, fresh: [], must: null, taken: null, did: [], news: '', covered: true, result: null };
}

// The next hand, once one is over. The player after the last starter goes first.
export const next = (s, rng = Math.random) => (s.result && !s.winners ? deal({ ...s, starter: (s.starter + 1) % s.players.length }, rng) : null);

export const reveal = s => ({ ...s, covered: false });
export const cover = s => (s.result ? s : { ...s, covered: true });

const ready = (s, drawn) => !s.result && !s.covered && s.drawn === drawn;
const withHand = (s, hand) => ({ ...s, players: s.players.with(s.turn, { ...s.players[s.turn], hand }) });
const names = cards => cards.map(shortName).join(' ');

// Everyone scores what they put down, less what they still hold. The game goes on while the lead is shared.
function finish(s, news) {
  const gained = s.players.map((p, i) => down(s, i) - total(p.hand)), players = s.players.map((p, i) => ({ ...p, score: p.score + gained[i] }));
  const best = Math.max(...players.map(p => p.score)), first = players.flatMap((p, i) => (p.score === best ? [i] : []));
  return { ...s, players, news, result: { gained }, winners: best >= TARGET && first.length === 1 ? first : null };
}

// Adds what a player just did to the story of their turn. An empty hand ends it on the spot.
function after(s, did) {
  const now = { ...s, did: [...s.did, did] }, { name, hand } = s.players[s.turn];
  return hand.length ? now : finish(now, `${name} went out.`);
}

// Everyone has to draw, so with the deck empty the only way on is to take from the discards. There is always at least one.
export function draw(s) {
  if (!ready(s, false) || !s.stock.length) return null;
  const card = s.stock.at(-1);
  return { ...withHand(s, [...s.players[s.turn].hand, card]), stock: s.stock.slice(0, -1), drawn: true, fresh: [card], did: [] };
}

// Every pair of cards that would make a set or run with this one.
export function partners(card) {
  const others = [1, 2, 3].map(n => (card + n * 13) % 52), at = n => suit(card) * 13 + n % 13, r = rank(card);
  const runs = [r, ...(r ? [] : [13])].flatMap(n => [[n - 2, n - 1], [n - 1, n + 1], [n + 1, n + 2]]).filter(([a, b]) => a >= 0 && b <= 13);
  return [[others[0], others[1]], [others[0], others[2]], [others[1], others[2]], ...runs.map(pair => pair.map(at))];
}

// The cards that would join this one onto a set or run on the table, using cards in hand to fill the gap. Null if none do.
export function reach(row, card, hand) {
  for (const way of [1, 12]) {
    for (const group = [card]; ;) {
      if (isMeld([...row, ...group])) return group;
      const beside = suit(card) * 13 + (rank(group.at(-1)) + way) % 13;
      if (!hand.includes(beside) || group.includes(beside)) break;
      group.push(beside);
    }
  }
  return null;
}

// The top discard is always free to take. One further down has to be playable straight away.
export function canTake(s, i) {
  if (!ready(s, false) || !(i in s.discard)) return false;
  const card = s.discard[i], held = [...s.players[s.turn].hand, ...s.discard.slice(i + 1)];
  return i === s.discard.length - 1 || partners(card).some(pair => pair.every(c => held.includes(c))) || s.melds.some(row => reach(row, card, held));
}

// Takes a discard and everything on top of it.
export function take(s, i = s.discard.length - 1) {
  if (!canTake(s, i)) return null;
  const fresh = s.discard.slice(i), [card] = fresh, one = fresh.length === 1;
  const did = [one ? `took the ${shortName(card)}` : `took ${fresh.length} cards from the ${shortName(card)} up`];
  return { ...withHand(s, [...s.players[s.turn].hand, ...fresh]), discard: s.discard.slice(0, i), drawn: true, fresh, must: one ? null : card, taken: one ? card : null, did };
}

const holds = (s, cards) => cards.length > 0 && new Set(cards).size === cards.length && cards.every(card => s.players[s.turn].hand.includes(card));
const without = (s, cards) => withHand(s, s.players[s.turn].hand.filter(card => !cards.includes(card)));
const canPlay = (s, cards) => ready(s, true) && holds(s, cards) && (s.must === null || cards.includes(s.must));
const place = (s, cards, melds, did) => after({ ...without(s, cards), melds, owner: { ...s.owner, ...Object.fromEntries(cards.map(card => [card, s.turn])) }, must: null, idle: 0 }, did);

export const canMeld = (s, cards) => canPlay(s, cards) && isMeld(cards);
export function meld(s, cards) {
  if (!canMeld(s, cards)) return null;
  const row = inOrder(cards);
  return place(s, cards, [...s.melds, row], `put down ${names(row)}`);
}

// Adds cards to a set or run already on the table, whoever put it there.
export const canAdd = (s, cards, i) => canPlay(s, cards) && i in s.melds && isMeld([...s.melds[i], ...cards]);
export function add(s, cards, i) {
  if (!canAdd(s, cards, i)) return null;
  return place(s, cards, s.melds.with(i, inOrder([...s.melds[i], ...cards])), `added ${names(cards)}`);
}

// The top discard, taken alone, can't go straight back unless it is the only card left.
export const canDiscard = (s, card) => ready(s, true) && s.must === null && holds(s, [card]) && (card !== s.taken || s.players[s.turn].hand.length === 1);

export function discard(s, card) {
  if (!canDiscard(s, card)) return null;
  const now = after({ ...without(s, [card]), discard: [...s.discard, card] }, `discarded ${shortName(card)}`);
  if (now.result) return now;
  const idle = s.stock.length ? 0 : (s.idle ?? 0) + 1;
  if (idle === IDLE * s.players.length) return finish(now, 'The deck is empty and nobody can play.');
  const news = `${s.players[s.turn].name} ${[now.did.slice(0, -1).join(', '), now.did.at(-1)].filter(Boolean).join(' and ')}.`;
  return { ...now, turn: (s.turn + 1) % s.players.length, drawn: false, fresh: [], taken: null, did: [], covered: true, news, idle };
}
