// The computer player of each game that has one.
import { choose as checkers } from '../games/checkers/bot.js';
import { choose as chess } from '../games/chess/bot.js';
import { choose as crazyeights } from '../games/crazyeights/bot.js';
import { choose as dotsandboxes } from '../games/dotsandboxes/bot.js';
import { choose as fivedice } from '../games/fivedice/bot.js';
import { choose as fourinarow } from '../games/fourinarow/bot.js';
import { choose as harborrow } from '../games/harborrow/bot.js';
import { choose as liarsdice } from '../games/liarsdice/bot.js';
import { choose as mancala } from '../games/mancala/bot.js';
import { choose as reversi } from '../games/reversi/bot.js';
import { choose as rummy } from '../games/rummy/bot.js';
import { choose as seabattle } from '../games/seabattle/bot.js';

export const BOTS = { checkers, chess, crazyeights, dotsandboxes, fivedice, fourinarow, harborrow, liarsdice, mancala, reversi, rummy, seabattle };
