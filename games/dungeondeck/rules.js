import { suit, rank, isRed } from '../../js/cards.js';
import { shuffled } from '../../js/shuffled.js';

// Based on Scoundrel by Zach Gage and Kurt Bieg.
export const FULL = 20;
export const value = card => (rank(card) ? rank(card) + 1 : 14);
export const kind = card => (!isRed(card) ? 'monster' : suit(card) === 3 ? 'weapon' : 'potion');

// Black cards are monsters. Red aces and red face cards stay in the box, which leaves 44 cards.
// The top of the deck is its end. A room keeps four places, and an empty one is null.
export function newGame(rng = Math.random) {
  const deck = shuffled(Array.from({ length: 52 }, (_, i) => i).filter(card => !isRed(card) || (rank(card) > 0 && rank(card) < 10)), rng);
  return deal({ deck, room: [null, null, null, null], health: FULL, weapon: null, slain: [], ran: false, news: '', score: null });
}

function deal(s) {
  const deck = [...s.deck], room = s.room.map(card => card ?? deck.pop() ?? null);
  return { ...s, deck, room, faced: 0, drank: false };
}

export const monstersLeft = s => [...s.deck, ...s.room].filter(card => card !== null && kind(card) === 'monster');

// A weapon that has killed only works on weaker monsters after that.
export const canUse = (s, card) => s.weapon !== null && (!s.slain.length || value(card) < value(s.slain.at(-1)));
export const harm = (card, weapon) => Math.max(0, value(card) - (weapon === null ? 0 : value(weapon)));

// Deals with one card in the room. armed says whether to use the weapon on a monster.
export function face(s, i, armed = false) {
  const card = s.room[i] ?? null;
  if (s.score !== null || card === null) return null;
  const what = kind(card), next = { ...s, room: s.room.with(i, null), faced: s.faced + 1 };
  if (what === 'weapon') Object.assign(next, { weapon: card, slain: [], news: `You picked up a ${value(card)} weapon.` });
  if (what === 'potion') {
    const health = s.drank ? s.health : Math.min(FULL, s.health + value(card));
    Object.assign(next, { health, drank: true, news: s.drank ? 'A second potion in the same room does nothing.' : health === s.health ? 'You were already at full health.' : `The potion gave you ${health - s.health} health.` });
  }
  if (what === 'monster') {
    if (armed && !canUse(s, card)) return null;
    const lost = harm(card, armed ? s.weapon : null);
    Object.assign(next, { health: Math.max(0, s.health - lost), slain: armed ? [...s.slain, card] : s.slain, news: lost ? `You beat the ${value(card)} and lost ${lost} health.` : `You beat the ${value(card)} without a scratch.` });
    if (!next.health) return { ...next, score: -monstersLeft(next).reduce((sum, left) => sum + value(left), 0) };
  }
  const left = next.room.filter(c => c !== null).length;
  if (!left && !next.deck.length) return { ...next, score: next.health + (next.health === FULL && what === 'potion' ? value(card) : 0) };
  return left === 1 && next.deck.length ? { ...deal(next), ran: false } : next;
}

// Only from a room nobody has touched, and never twice in a row.
export const canRun = s => s.score === null && !s.ran && !s.faced && s.deck.length > 0;
export const run = s => (canRun(s) ? { ...deal({ ...s, deck: [...s.room, ...s.deck], room: [null, null, null, null] }), ran: true, news: 'You ran. Those four cards are now at the bottom of the deck.' } : null);
