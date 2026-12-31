import { el, button, say, redraw, handOver } from '../../js/ui.js';
import { PEGS, TRIES, newGame, setCode, guess } from './rules.js';

// Each color has its own shape too, for anyone who can't tell the colors apart.
const COLORS = [['Red', '●'], ['Blue', '■'], ['Green', '▲'], ['Yellow', '★'], ['Purple', '◆'], ['Orange', '✚']];
const peg = (c, props = {}, tag = 'span') => el(tag, { 'aria-label': c === null ? 'empty' : COLORS[c][0], ...props, class: `peg${c === null ? '' : ` c${c}`}` }, c === null ? '' : COLORS[c][1]);

export function mount(root, ctx) {
  let s = ctx.saved, draft = [], passing = false;

  function chooseMode() {
    root.append(el('div', { class: 'panel' }, el('h2', {}, 'Who picks the code?'),
      [[1, 'The phone', 'You crack it alone'], [2, 'A friend', 'Then you swap places']].map(([players, name, note]) =>
        el('button', { class: 'btn choice', onclick: () => { s = newGame(players); render(); } }, el('span', {}, name), el('span', { class: 'muted' }, note)))));
  }

  function done() {
    const setting = s.phase === 'set', next = (setting ? setCode : guess)(s, draft);
    if (!next) return;
    s = next;
    draft = [];
    passing = setting;
    ctx.keep(s, s.phase === 'won' || s.phase === 'lost');
    render();
  }

  function render() {
    if (passing) {
      return redraw(root, handOver('Player 2', `Crack the code in ${TRIES} tries.`, () => { passing = false; render(); }));
    }
    const over = s.phase === 'won' || s.phase === 'lost', left = TRIES - s.guesses.length;
    const status = {
      set: 'Player 1: pick a secret code while Player 2 looks away', guess: `${left} ${left === 1 ? 'try' : 'tries'} left`,
      won: `Cracked it in ${s.guesses.length}!`, lost: 'Out of tries. The code was:',
    }[s.phase];
    redraw(root, say(status),
      s.phase === 'lost' && el('div', { class: 'code' }, s.secret.map(c => peg(c))),
      s.guesses.length > 0 && el('ol', { class: 'guesses' }, s.guesses.map(({ code, exact, near }) => el('li', {}, el('div', { class: 'code' }, code.map(c => peg(c))),
        el('span', { class: 'hint-pegs', 'aria-label': `${exact} in the right spot, ${near} in the wrong spot` }, '●'.repeat(exact) + '○'.repeat(near) || 'none')))),
      !over && el('div', { class: 'try' },
        el('div', { class: 'code' }, Array.from({ length: PEGS }, (_, i) => peg(draft[i] ?? null, { 'data-k': `slot${i}`, disabled: i >= draft.length, onclick: () => { draft.splice(i, 1); render(); } }, 'button')),
          el('button', { class: 'btn primary', 'data-k': 'done', disabled: draft.length < PEGS, onclick: done }, s.phase === 'set' ? 'Set code' : 'Check')),
        el('div', { class: 'code palette' }, COLORS.map((_, c) => peg(c, { 'data-k': `c${c}`, disabled: draft.length === PEGS, onclick: () => { draft.push(c); render(); } }, 'button'))),
        el('p', { class: 'muted note' }, s.phase === 'set' ? 'Colors can repeat.' : '● right color, right spot. ○ right color, wrong spot. Colors can repeat. Tap a peg to take it out.')),
      over && el('div', { class: 'bar' }, button('Play again', ctx.restart)));
  }

  if (s) render();
  else chooseMode();
}
