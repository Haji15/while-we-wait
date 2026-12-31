import { suit, rank, shortName, SUIT_NAMES } from '../../js/cards.js';
import { shuffled } from '../../js/shuffled.js';

export const isEight = card => rank(card) === 7;

// suit is the one to follow, which an eight can change. idle counts turns in a row with nothing to play or draw.
export function newGame(names, rng = Math.random) {
  const deck = shuffled(Array.from({ length: 52 }, (_, i) => i), rng);
  const players = names.map(name => ({ name, hand: deck.splice(0, names.length === 2 ? 7 : 5) }));
  const discard = deck.splice(0, 1);
  return { players, stock: deck, discard, suit: suit(discard[0]), turn: 0, drawn: false, idle: 0, covered: true, news: '', winners: null };
}

export const reveal = s => ({ ...s, covered: false });
export const cover = s => (s.winners ? s : { ...s, covered: true });
export const canPlay = (s, card) => isEight(card) || suit(card) === s.suit || rank(card) === rank(s.discard.at(-1));

const withHand = (s, hand) => ({ ...s, players: s.players.with(s.turn, { ...s.players[s.turn], hand }) });
const pass = (s, news) => ({ ...s, turn: (s.turn + 1) % s.players.length, drawn: false, covered: true, news });

export function play(s, card, newSuit) {
  const { name, hand } = s.players[s.turn];
  if (s.winners || s.covered || !hand.includes(card) || !canPlay(s, card)) return null;
  if (isEight(card) && ![0, 1, 2, 3].includes(newSuit)) return null;
  const next = { ...withHand(s, hand.filter(c => c !== card)), discard: [...s.discard, card], suit: isEight(card) ? newSuit : suit(card), idle: 0 };
  const news = `${name} played ${shortName(card)}${isEight(card) ? ` and chose ${SUIT_NAMES[newSuit]}` : ''}.`;
  return hand.length === 1 ? { ...next, news, winners: [s.turn] } : pass(next, news);
}

export const canDraw = s => !s.winners && !s.drawn && s.stock.length + s.discard.length > 1;

export function draw(s, rng = Math.random) {
  if (s.covered || !canDraw(s)) return null;
  const refill = !s.stock.length;
  const stock = refill ? shuffled(s.discard.slice(0, -1), rng) : [...s.stock];
  const next = withHand(s, [...s.players[s.turn].hand, stock.pop()]);
  return { ...next, stock, discard: refill ? s.discard.slice(-1) : s.discard, drawn: true, idle: 0 };
}

// Only after drawing, or when there is nothing left to draw.
export function skip(s) {
  if (s.winners || s.covered || canDraw(s)) return null;
  const { name } = s.players[s.turn];
  const next = { ...pass(s, `${name} ${s.drawn ? 'drew a card' : 'could not go'}.`), idle: s.drawn ? 0 : s.idle + 1 };
  if (next.idle < s.players.length) return next;
  const fewest = Math.min(...s.players.map(p => p.hand.length));
  return { ...next, covered: false, news: 'Nobody can go, so the fewest cards wins.', winners: s.players.flatMap((p, i) => (p.hand.length === fewest ? [i] : [])) };
}
