import { el, button, say, redraw, pauseTaps } from '../../js/ui.js';
import { play as sound } from '../../js/sound.js';
import { computer, chooseFoe, outcome, THINKING } from '../../js/computer.js';
import { COLS, newGame, drop } from './rules.js';

const SIDES = ['Red', 'Yellow'];

export function mount(root, ctx) {
  let s, foe; // foe is the computer's level, or nothing for two people
  const bot = computer('fourinarow'), theirs = () => Boolean(foe) && s.turn === 1 && s.winner === null;
  const askComputer = () => theirs() && bot.ask(s, foe, play);

  function play(col) {
    const next = drop(s, col);
    if (!next) return;
    s = next;
    ctx.keep({ ...s, foe }, s.winner !== null);
    render(true);
    sound('wood');
    if (s.winner === null) pauseTaps(root); // the same column is still under the finger
    askComputer();
  }

  function render(falling = false) {
    const over = s.winner !== null;
    const board = el('div', { class: 'four' }, s.board.map((player, i) => {
      const row = Math.floor(i / COLS), col = i % COLS;
      return el('button', {
        'data-k': i, disabled: over || s.board[col] !== null, onclick: () => theirs() || play(col), tabindex: row ? -1 : 0,
        'aria-label': row ? `Row ${row + 1}, column ${col + 1}, ${player === null ? 'empty' : SIDES[player]}` : `Drop in column ${col + 1}`,
      }, player !== null && el('span', {
        class: `disc side${player}${s.line.includes(i) ? ' win' : ''}${i === s.last ? ' last' : ''}${falling && i === s.last ? ' fall' : ''}`, style: `--rows:${row + 1}`,
      }, SIDES[player][0]));
    }));
    const status = s.winner === 'draw' ? 'A draw. The board is full.' : over ? outcome(foe, s.winner, SIDES) : theirs() ? THINKING : foe ? 'Your turn. Tap a column' : `${SIDES[s.turn]}: tap a column`;
    redraw(root, say(status), board, el('div', { class: 'bar' }, over && button('Play again', ctx.restart)));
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
