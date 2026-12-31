import { el, button, say, redraw } from '../../js/ui.js';
import { play } from '../../js/sound.js';
import { computer, chooseFoe, outcome, THINKING } from '../../js/computer.js';
import { newGame, moves, place, count } from './rules.js';

const SIDES = ['Black', 'White'];

export function mount(root, ctx) {
  let s, foe; // foe is the computer's level, or nothing for two people
  const bot = computer('reversi'), theirs = () => Boolean(foe) && s.turn === 1 && s.winner === null;
  const askComputer = () => theirs() && bot.ask(s, foe, put);

  function put(i) {
    const next = place(s, i);
    if (!next) return;
    const before = s.board;
    s = next;
    ctx.keep({ ...s, foe }, s.winner !== null);
    render(before);
    play('wood');
    askComputer();
  }

  function render(before = s.board) {
    const open = theirs() ? [] : moves(s), over = s.winner !== null;
    const board = el('div', { class: 'eight felt' }, s.board.map((player, i) => el('button', {
      'data-k': i, class: open.includes(i) ? 'target' : '', 'aria-disabled': !open.includes(i), disabled: over,
      'aria-label': `Row ${(i >> 3) + 1}, column ${(i % 8) + 1}, ${player === null ? (open.includes(i) ? 'can play here' : 'empty') : SIDES[player]}`,
      onclick: () => theirs() || put(i),
    }, player !== null && el('span', { class: `piece disc stone${player}${i === s.last ? ' latest' : ''}${before[i] !== null && before[i] !== player ? ' flipped' : ''}` }))));
    const status = s.winner === 'draw' ? 'A tie!' : over ? outcome(foe, s.winner, SIDES)
      : foe ? `${s.skipped ? (theirs() ? 'You can’t move. ' : 'The computer can’t move. ') : ''}${theirs() ? THINKING : 'Your turn'}`
      : `${s.skipped ? `${SIDES[1 - s.turn]} can’t move. ` : ''}${SIDES[s.turn]}${s.skipped ? ' goes again' : ' to move'}`;
    redraw(root, say(status), board,
      el('p', { class: 'score' }, SIDES.map((name, player) => el('span', {}, `${foe ? ['You', 'Computer'][player] : name} ${count(s, player)}`))),
      el('div', { class: 'bar' }, over && button('Play again', ctx.restart)));
  }

  function begin(state, level) {
    s = state;
    foe = level;
    render();
    askComputer();
  }

  if (ctx.saved) begin(ctx.saved, ctx.saved.foe);
  else chooseFoe(root, level => begin(newGame(), level), true);
  return bot.stop;
}
