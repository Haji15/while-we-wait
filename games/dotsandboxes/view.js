import { el, button, say, redraw } from '../../js/ui.js';
import { play as sound } from '../../js/sound.js';
import { computer, chooseFoe, outcome, THINKING } from '../../js/computer.js';
import { SIDE, newGame, draw, count } from './rules.js';

const SIDES = ['Blue', 'Red'];

export function mount(root, ctx) {
  let s, foe; // foe is the computer's level, or nothing for two people
  const bot = computer('dotsandboxes'), theirs = () => Boolean(foe) && s.turn === 1 && s.winner === null;
  const askComputer = () => theirs() && bot.ask(s, foe, play, 550);

  function play(line) {
    const next = draw(s, line);
    if (!next) return;
    s = next;
    ctx.keep({ ...s, foe }, s.winner !== null);
    render();
    sound('wood');
    askComputer();
  }

  function render() {
    const over = s.winner !== null, parts = [];
    const line = (k, row, col, way) => el('button', {
      class: `line ${way}${s.lines[k] === null ? '' : ` p${s.lines[k]}`}${k === s.last ? ' last' : ''}`, 'data-k': k, disabled: over || s.lines[k] !== null, onclick: () => theirs() || play(k),
      'aria-label': `${way === 'across' ? 'Line across' : 'Line down'}, row ${(row >> 1) + 1}, column ${(col >> 1) + 1}${s.lines[k] === null ? '' : `, drawn by ${SIDES[s.lines[k]]}`}`,
    });
    // Odd grid tracks are dots, even ones are the gaps between them.
    for (let row = 0; row <= SIDE * 2; row++) {
      for (let col = 0; col <= SIDE * 2; col++) {
        const r = row >> 1, c = col >> 1;
        if (row % 2 === 0) parts.push(col % 2 === 0 ? el('i', { class: 'dot' }) : line(r * SIDE + c, row, col, 'across'));
        else if (col % 2 === 0) parts.push(line(SIDE * (SIDE + 1) + r * (SIDE + 1) + c, row, col, 'down'));
        else {
          const player = s.boxes[r * SIDE + c];
          parts.push(el('span', { class: `box${player === null ? '' : ` p${player}`}` }, player === null ? '' : (foe ? 'YC' : 'BR')[player]));
        }
      }
    }
    redraw(root, say(over ? outcome(foe, s.winner, SIDES) : theirs() ? THINKING : foe ? 'Your turn. Draw a line' : `${SIDES[s.turn]}: draw a line`), el('div', { class: 'dots', style: `--n:${SIDE}` }, parts),
      el('p', { class: 'score' }, SIDES.map((name, player) => el('span', { class: `p${player}` }, `${foe ? ['You', 'Computer'][player] : name} ${count(s, player)}`))),
      over ? el('div', { class: 'bar' }, button('Play again', ctx.restart)) : el('p', { class: 'muted' }, 'Close a box to score it and go again.'));
  }

  function begin(state, level) {
    s = state;
    foe = level;
    render();
    askComputer();
  }

  if (ctx.saved) begin(ctx.saved, ctx.saved.foe);
  else chooseFoe(root, level => begin(newGame(), level));
  return bot.stop;
}
