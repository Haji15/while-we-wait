import { el, button, say, redraw } from '../../js/ui.js';
import { play as sound } from '../../js/sound.js';
import { computer, chooseFoe, outcome } from '../../js/computer.js';
import { STORE, newGame, owner, sow } from './rules.js';

const PACE = 260;

export function mount(root, ctx) {
  let timer;
  let s, foe; // foe is the computer's level, or nothing for two people
  const bot = computer('mancala'), theirs = () => Boolean(foe) && s.turn === 1 && s.winner === null;
  const askComputer = () => theirs() && bot.ask(s, foe, play);
  const name = player => (foe ? ['You', 'Computer'][player] : `Player ${player + 1}`);

  function land(next) {
    s = next;
    render();
    askComputer();
  }

  function play(pit) {
    const next = sow(s, pit);
    if (!next) return;
    ctx.keep({ ...next, foe }, next.winner !== null);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return land(next);
    // Shows each stone landing before anything is captured.
    const pits = s.pits.with(pit, 0), path = [...next.path];
    const step = () => {
      if (!path.length) return land(next);
      const at = path.shift();
      pits[at]++;
      render(pits, at);
      sound('wood');
      timer = setTimeout(step, PACE);
    };
    render(pits, pit);
    timer = setTimeout(step, PACE);
  }

  function status() {
    if (s.winner === 'draw') return 'A tie!';
    if (s.winner !== null) return outcome(foe, s.winner, ['Player 1', 'Player 2']);
    if (foe) {
      const turn = theirs() ? 'The computer’s turn' : 'Your turn';
      return s.news === 'again' ? `${theirs() ? 'The computer goes' : 'You go'} again` : `${s.news ? `${theirs() ? 'You' : 'The computer'} ${s.news} stones. ` : ''}${turn}`;
    }
    if (s.news === 'again') return `${name(s.turn)} goes again`;
    return `${s.news ? `${name(1 - s.turn)} ${s.news} stones. ` : ''}${name(s.turn)}’s turn`;
  }

  function render(pits = s.pits, moving = null) {
    const busy = moving !== null, over = s.winner !== null;
    const order = [13, 12, 11, 10, 9, 8, 7, 6, 0, 1, 2, 3, 4, 5];
    const board = el('div', { class: 'mancala' }, order.map(pit => {
      const player = owner(pit), store = STORE.includes(pit), mine = !busy && !over && !theirs() && player === s.turn && !store && pits[pit] > 0;
      const stones = el('span', { class: 'stones', 'aria-hidden': 'true' }, Array.from({ length: Math.min(pits[pit], store ? 0 : 12) }, () => el('i')));
      return el(store ? 'div' : 'button', {
        class: `${store ? 'store' : 'pit'} p${player}${mine ? ' mine' : ''}${pit === moving ? ' now' : ''}`, 'data-k': pit,
        style: store ? `grid-area:1/${pit === 6 ? 8 : 1}/3` : `grid-area:${player ? 1 : 2}/${player ? 14 - pit : pit + 2}`,
        disabled: !store && !mine, onclick: store ? undefined : () => play(pit), role: store ? 'img' : undefined,
        'aria-label': `${name(player)}${store ? '’s store' : `, pit ${(pit % 7) + 1}`}, ${pits[pit]} stones`,
      }, el('b', {}, pits[pit]), stones);
    }));
    redraw(root, say(busy ? foe ? `${theirs() ? 'The computer is' : 'You’re'} sowing` : `${name(s.turn)} is sowing` : status()),
      el('p', { class: `side p1${s.turn === 1 && !over ? ' turn' : ''}` }, `${name(1)} (top row, left store)`), board,
      el('p', { class: `side p0${s.turn === 0 && !over ? ' turn' : ''}` }, `${name(0)} (bottom row, right store)`),
      !busy && el('p', { class: 'muted note' }, 'Tap one of your pits to sow its stones. End in your store to go again. End in your own empty pit to capture the stones across from it.'),
      el('div', { class: 'bar' }, over && !busy && button('Play again', ctx.restart)));
  }

  function begin(state, level) {
    s = state;
    foe = level;
    render();
    askComputer();
  }

  if (ctx.saved) begin(ctx.saved, ctx.saved.foe);
  else chooseFoe(root, level => begin(newGame(), level));
  return () => {
    clearTimeout(timer);
    bot.stop();
  };
}
