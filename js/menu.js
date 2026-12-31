import { el, soundSwitch } from './ui.js';
import { shareButton } from './share.js';
import { play } from './sound.js';
import * as store from './store.js';
import { mount as solitaire } from '../games/solitaire/view.js';
import { mount as freecell } from '../games/freecell/view.js';
import { mount as dungeondeck } from '../games/dungeondeck/view.js';
import { mount as minesweeper } from '../games/minesweeper/view.js';
import { mount as sudoku } from '../games/sudoku/view.js';
import { mount as numberslide } from '../games/numberslide/view.js';
import { mount as codebreaker } from '../games/codebreaker/view.js';
import { mount as seabattle } from '../games/seabattle/view.js';
import { mount as checkers } from '../games/checkers/view.js';
import { mount as chess } from '../games/chess/view.js';
import { mount as fourinarow } from '../games/fourinarow/view.js';
import { mount as reversi } from '../games/reversi/view.js';
import { mount as mancala } from '../games/mancala/view.js';
import { mount as dotsandboxes } from '../games/dotsandboxes/view.js';
import { mount as harborrow } from '../games/harborrow/view.js';
import { mount as fivedice } from '../games/fivedice/view.js';
import { mount as liarsdice } from '../games/liarsdice/view.js';
import { mount as crazyeights } from '../games/crazyeights/view.js';
import { mount as rummy } from '../games/rummy/view.js';
import { mount as forehead } from '../games/forehead/view.js';
import { mount as oddoneout } from '../games/oddoneout/view.js';

// crowd says how many can play, shown when three or more are.
const SOLO = [
  { id: 'solitaire', name: 'Solitaire', mount: solitaire },
  { id: 'freecell', name: 'FreeCell', mount: freecell },
  { id: 'dungeondeck', name: 'Blade and Bottle', mount: dungeondeck }, // keeps its first id, so saved games still open
  { id: 'minesweeper', name: 'Minesweeper', mount: minesweeper },
  { id: 'sudoku', name: 'Sudoku', mount: sudoku },
  { id: 'numberslide', name: 'Number Slide', mount: numberslide },
];
const CODE = { id: 'codebreaker', name: 'Code Breaker', mount: codebreaker }; // a puzzle for one, or two taking turns
const PAIR = [
  { id: 'chess', name: 'Chess', mount: chess },
  { id: 'checkers', name: 'Checkers', mount: checkers },
  { id: 'fourinarow', name: 'Four in a Row', mount: fourinarow },
  { id: 'reversi', name: 'Reversi', mount: reversi },
  { id: 'seabattle', name: 'Sea Battle', mount: seabattle },
  { id: 'mancala', name: 'Mancala', mount: mancala },
  { id: 'dotsandboxes', name: 'Dots and Boxes', mount: dotsandboxes },
];
const TABLE = [
  { id: 'harborrow', name: 'Harbor Row', crowd: 'Up to 4', mount: harborrow },
  { id: 'crazyeights', name: 'Crazy Eights', crowd: 'Up to 4', mount: crazyeights },
  { id: 'rummy', name: 'Rummy', crowd: 'Up to 4', mount: rummy },
  { id: 'liarsdice', name: 'Liar’s Dice', crowd: 'Up to 6', mount: liarsdice },
  { id: 'fivedice', name: 'Five Dice', crowd: 'Up to 6', mount: fivedice },
];
const FOREHEAD = { id: 'forehead', name: 'Forehead', crowd: 'Any number', mount: forehead };
const ODD = { id: 'oddoneout', name: 'Odd One Out', crowd: '3 to 10', mount: oddoneout }; // needs three
export const GAMES = [...SOLO, CODE, ...PAIR, ...TABLE, FOREHEAD, ODD];

// What to lay out for one player, two, and three or more.
const SEATS = [
  { seat: '1', label: 'Just me', groups: { 'On your own': [...SOLO, CODE], 'Against the computer': [...PAIR, ...TABLE] } },
  { seat: '2', label: '2 players', groups: { 'For two': [...PAIR, CODE], 'Table games': [...TABLE, FOREHEAD] } },
  { seat: '3+', label: '3 or more', groups: { 'For the whole table': [...TABLE, FOREHEAD, ODD] } },
];

// load(id) finds a saved game. link(game) gives the attributes that open it.
export function menu(load, link) {
  let players = Math.min(Number(store.load('menu-players')) || 2, SEATS.length);
  for (const g of GAMES) new Image().src = `art/menu-${g.id}.webp`; // so another seat's pictures are ready at once
  const games = el('div'), top = el('div', { class: 'tabletop', role: 'status' });
  const tile = (g, crowd) => el('a', { class: 'tile', ...link(g) },
    el('img', { src: `art/menu-${g.id}.webp`, alt: '', width: 320, height: 240 }), el('strong', {}, g.name), crowd && el('span', { class: 'muted' }, g.crowd));
  const group = (name, list, crowd) => list.length > 0 && el('section', { 'aria-label': name }, el('h2', {}, name), el('div', { class: 'tiles' }, list.map(g => tile(g, crowd))));
  const started = GAMES.filter(g => load(g.id));
  const seats = SEATS.map(({ seat, label }, i) => el('button', {
    class: `seat${i + 1}`, 'aria-label': label,
    onclick: () => { players = i + 1; store.save('menu-players', players); play('tap'); show(); },
  }, seat));

  function show() {
    const { label, groups } = SEATS[players - 1];
    seats.forEach((seat, i) => { seat.classList.toggle('filled', i < players); seat.setAttribute('aria-pressed', i + 1 === players); });
    top.replaceChildren(el('strong', {}, label), el('span', {}, `${Object.values(groups).flat().length} games`));
    games.replaceChildren(...[group('Keep playing', started),
      ...Object.entries(groups).map(([name, list]) => group(name, list.filter(g => !started.includes(g)), players === 3))].filter(Boolean));
  }
  show();
  return el('main', { class: 'menu' },
    el('div', { class: 'party' },
      el('div', { class: 'title' }, el('h1', {}, 'While We Wait'), soundSwitch()),
      el('p', { class: 'ask' }, 'How many are playing?'),
      el('div', { class: 'round', role: 'group', 'aria-label': 'How many are playing?' }, top, seats),
      shareButton()),
    el('div', {}, games, el('p', { class: 'muted promise' }, 'No ads, and it works without Wi-Fi.')));
}
