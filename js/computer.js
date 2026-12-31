import { el, LEVELS } from './ui.js';

let worker, tickets = 0;
const waiting = new Map(); // ticket to { ask, resolve }

const here = async ({ id, state, level }) => (await import('./bots.js')).BOTS[id](state, level);

// Some browsers and previews don't allow background work. Then the page thinks for itself.
function giveUp() {
  worker = null;
  for (const { ask, resolve } of waiting.values()) resolve(here(ask));
  waiting.clear();
}

function think(ask) {
  if (worker === undefined) {
    try {
      worker = new Worker(new URL('thinker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => { waiting.get(data.ticket)?.resolve(data.choice); waiting.delete(data.ticket); };
      worker.onerror = giveUp;
    } catch { worker = null; }
  }
  if (!worker) return here(ask);
  return new Promise(resolve => {
    const ticket = ++tickets;
    waiting.set(ticket, { ask, resolve });
    worker.postMessage({ ticket, ...ask });
  });
}

// A computer player for one screen. ask() calls back with its choice after a natural pause, unless the game has moved on.
export function computer(id) {
  let turn = 0, hurry;
  return {
    async ask(state, level, act, pause = 700) {
      const mine = ++turn;
      const [choice] = await Promise.all([think({ id, state, level }), new Promise(done => { hurry = done; setTimeout(done, pause); })]);
      if (mine === turn) act(choice);
    },
    hurry() { hurry?.(); }, // ends the pause early
    stop() { turn++; },
  };
}

// The first screen of a two player game. start gets a level, or null for two people.
// Games where looking far ahead makes the computer very hard to beat have a fourth level, Expert.
export function chooseFoe(root, start, expert = false) {
  const choice = (name, note, foe) => el('button', { class: 'btn choice', onclick: () => { root.replaceChildren(); start(foe); } }, el('span', {}, name), el('span', { class: 'muted' }, note));
  root.append(el('div', { class: 'panel' }, el('h2', {}, 'Who’s playing?'), choice('Two players', 'Share the screen', null),
    Object.entries({ ...LEVELS, ...(expert && { expert: 'Expert' }) }).map(([level, name]) => choice(`Computer, ${name.toLowerCase()}`, { easy: 'Makes mistakes', medium: 'A fair match', hard: 'Plays to win', expert: 'Rarely loses' }[level], level)),
    el('p', { class: 'muted' }, 'Against the computer, you go first.')));
}

export const THINKING = 'The computer is thinking';
export const outcome = (foe, winner, sides) => (foe ? (winner ? 'The computer wins!' : 'You win!') : `${sides[winner]} wins!`);

// Marks which players at the table are computers.
export const seatBots = (s, bots) => ({ ...s, players: s.players.map((p, i) => (bots[i] ? { ...p, bot: bots[i] } : p)) });
