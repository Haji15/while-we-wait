import { PACKS } from './words.js';

const ALL = Object.entries(PACKS).flatMap(([pack, words]) => words.map(word => ({ pack, word })));

function deal(players, used, rng) {
  const pick = n => Math.floor(rng() * n);
  let fresh = ALL.filter(({ word }) => !used.includes(word));
  if (!fresh.length) [fresh, used] = [ALL, []];
  const { pack, word } = fresh[pick(fresh.length)];
  // The odd one out may have to give the first clue. If they never did, going first would clear you.
  return { players, used: [...used, word], pack, word, odd: pick(players.length), first: pick(players.length), phase: 'look', turn: 0, covered: true };
}

export const newGame = (names, rng = Math.random) => deal(names.map(name => ({ name, score: 0 })), [], rng);
export const nextRound = (s, rng = Math.random) => deal(s.players, s.used, rng);

export const look = s => (s.phase === 'look' && s.covered ? { ...s, covered: false } : null);
export const cover = s => (s.phase === 'look' ? { ...s, covered: true } : s);

export function pass(s) {
  if (s.phase !== 'look' || s.covered) return null;
  return s.turn + 1 < s.players.length ? { ...s, turn: s.turn + 1, covered: true } : { ...s, phase: 'clues', covered: true };
}

export const vote = s => (s.phase === 'clues' ? { ...s, phase: 'vote' } : null);

// Beating the table is harder than catching one player, so it is worth more.
function end(s, oddWon) {
  return { ...s, phase: 'end', oddWon, players: s.players.map((p, i) => ({ ...p, score: p.score + (i === s.odd ? (oddWon ? 2 : 0) : (oddWon ? 0 : 1)) })) };
}

// picked is null when the table couldn't agree.
export function accuse(s, picked) {
  if (s.phase !== 'vote') return null;
  return picked === s.odd ? { ...s, picked, phase: 'guess' } : end({ ...s, picked }, true);
}

export const showWord = s => (s.phase === 'guess' ? { ...s, phase: 'judge' } : null);
export const judge = (s, right) => (s.phase === 'judge' ? end(s, right) : null);
