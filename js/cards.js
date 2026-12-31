// A card is 0-51: suit = floor(card / 13), rank = card % 13 with 0 as the ace. Odd suits are red.
export const suit = card => Math.floor(card / 13);
export const rank = card => card % 13;
export const isRed = card => suit(card) % 2 === 1;

export const SUITS = ['♠', '♥', '♣', '♦'].map(c => c + '\uFE0E');
export const SUIT_NAMES = ['spades', 'hearts', 'clubs', 'diamonds'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RANK_NAMES = ['Ace', ...RANKS.slice(1, 10), 'Jack', 'Queen', 'King'];
export const shortName = card => RANKS[rank(card)] + SUITS[suit(card)];
export const fullName = card => `${RANK_NAMES[rank(card)]} of ${SUIT_NAMES[suit(card)]}`;

const MAX_UNDO = 500;

// The start of every move in a solitaire game: a copy to change, with the old position kept for undo.
export function step(s) {
  const { history, ...now } = s;
  return { ...structuredClone(now), moves: s.moves + 1, history: [...history, JSON.stringify(now)].slice(-MAX_UNDO) };
}

export function undo(s) {
  if (!s.history.length) return null;
  return { ...JSON.parse(s.history.at(-1)), history: s.history.slice(0, -1) };
}

// Sends the lowest loose card that fits to its foundation. ends are { from, card }, with no card for an empty place.
export function lowestHome(s, ends, move) {
  for (const { from, card } of ends.filter(end => end.card !== undefined).sort((a, b) => rank(a.card) - rank(b.card))) {
    const next = move(s, from, { pile: 'foundation', i: suit(card) });
    if (next) return next;
  }
  return null;
}
