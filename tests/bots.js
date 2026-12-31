// Plays each game with computers, for the tests.
import * as checkers from '../games/checkers/rules.js';
import * as reversi from '../games/reversi/rules.js';
import * as fourinarow from '../games/fourinarow/rules.js';
import * as mancala from '../games/mancala/rules.js';
import * as dots from '../games/dotsandboxes/rules.js';
import * as sea from '../games/seabattle/rules.js';
import * as eights from '../games/crazyeights/rules.js';
import * as liars from '../games/liarsdice/rules.js';
import * as five from '../games/fivedice/rules.js';
import * as rummy from '../games/rummy/rules.js';
import { act as playRummy } from '../games/rummy/bot.js';
import * as harbor from '../games/harborrow/rules.js';
import { act as playCard } from '../games/crazyeights/bot.js';

export const LEVELS = ['easy', 'medium', 'hard'], EXPERT = ['checkers', 'reversi']; // chess too, which has its own tests
export const seat = (s, levels) => ({ ...s, players: s.players.map((p, i) => ({ ...p, bot: levels[i] })) });

// One turn for the computer in each game, as its screen plays it. Gives null if the rules refuse.
export const STEP = {
  checkers: (s, m) => checkers.move(s, m.from, m.to), reversi: reversi.place, fourinarow: fourinarow.drop, mancala: mancala.sow, dotsandboxes: dots.draw,
  seabattle: (s, cell) => { const next = sea.fire(s, cell); return next && (next.phase === 'over' ? next : sea.reveal(sea.pass(next))); },
  crazyeights: (s, choice, rng) => { const next = playCard(s, choice, rng); return next && eights.reveal(next); },
  liarsdice: (s, choice, rng) => { const next = choice.call ? liars.call(s) : liars.bid(s, ...choice.bid); return next && liars.reveal(next.phase === 'reveal' ? liars.next(next, rng) : next); },
  rummy: (s, choice, rng) => { const now = playRummy(s, choice); return now && rummy.reveal(rummy.next(now, rng) ?? now); },
  fivedice: (s, choice, rng) => (choice.score ? five.score(s, choice.score) : five.roll(choice.hold ? { ...s, held: choice.hold } : s, rng)),
  harborrow: (s, [rule, ...args], rng) => (rule === 'roll' ? harbor.roll(s, rng) : harbor[rule](s, ...args)),
};
export const NEW = {
  checkers: () => checkers.newGame(), reversi: () => reversi.newGame(), fourinarow: () => fourinarow.newGame(), mancala: () => mancala.newGame(), dotsandboxes: () => dots.newGame(),
  seabattle: rng => sea.reveal({ ...sea.newGame(rng), phase: 'play' }), crazyeights: rng => eights.reveal(eights.newGame(LEVELS, rng)),
  liarsdice: rng => liars.reveal(liars.newGame(LEVELS, rng)), fivedice: () => five.newGame(LEVELS), rummy: rng => rummy.reveal(rummy.newGame(LEVELS, rng)), harborrow: rng => harbor.newGame(LEVELS, rng),
};
export const done = s => s.phase === 'over' || Boolean(s.winners) || (s.winner !== undefined && s.winner !== null);
