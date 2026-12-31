import { suit, rank } from '../../js/cards.js';
import { shuffled } from '../../js/shuffled.js';
import { isEight, canPlay, canDraw, play, draw, skip, reveal } from './rules.js';

const DEALS = 300; // how many ways hard imagines the hidden cards for each choice

// All the computer may know: its own cards, the played cards, and how many cards everyone holds.
// The hidden cards are dealt out again at random, so nothing in here gives them away.
export function guess(s, rng) {
  const { hand } = s.players[s.turn], known = new Set([...hand, ...s.discard]);
  const unseen = shuffled(Array.from({ length: 52 }, (_, i) => i).filter(card => !known.has(card)), rng);
  const players = s.players.map((p, i) => (i === s.turn ? p : { ...p, hand: unseen.splice(0, p.hand.length) }));
  return { ...s, players, stock: unseen, covered: false };
}

const most = (hand, without) => [0, 1, 2, 3].map(of => [hand.filter(card => card !== without && !isEight(card) && suit(card) === of).length, of])
  .sort((a, b) => b[0] - a[0])[0][1];

// Gives { play: card, suit }, { draw: true } or { skip: true }.
export function choose(s, level, rng = Math.random) {
  const { hand } = s.players[s.turn], pick = list => list[Math.floor(rng() * list.length)];
  const able = hand.filter(card => canPlay(s, card)), plain = able.filter(card => !isEight(card)), other = canDraw(s) ? { draw: true } : { skip: true };
  if (!able.length) return other;
  if (level === 'easy') {
    const card = pick(able);
    return { play: card, suit: isEight(card) ? pick([0, 1, 2, 3]) : undefined };
  }
  if (level === 'medium') return plain.length ? { play: pick(plain) } : { play: able[0], suit: most(hand, able[0]) }; // keeps its 8s for when it's stuck
  const options = plain.length ? plain.map(card => ({ play: card })) : [other];
  if (able.length > plain.length) for (const of of [0, 1, 2, 3]) options.push({ play: able.find(isEight), suit: of });
  // Tries every choice on the same imagined deals, plays each to the end, and takes the one that wins most.
  const wins = options.map(() => 0);
  for (let n = 0; n < DEALS; n++) {
    const deal = guess(s, rng);
    options.forEach((option, i) => { wins[i] += finish(act(deal, option, rng), s.turn, rng); });
  }
  return options[wins.indexOf(Math.max(...wins))];
}

export const act = (s, choice, rng) => (choice.draw ? draw(s, rng) : choice.skip ? skip(s) : play(s, choice.play, choice.suit));

function finish(s, me, rng) {
  for (let turns = 0; turns < 300 && !s.winners; turns++) {
    s = reveal(s);
    s = act(s, choose(s, 'medium', rng), rng);
  }
  return s.winners?.includes(me) ? 1 / s.winners.length : 0;
}
