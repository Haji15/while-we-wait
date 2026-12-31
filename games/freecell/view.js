import { el, button, redraw } from '../../js/ui.js';
import { undo } from '../../js/cards.js';
import { tableCard, suitIcon, redrawCards, burst } from '../../js/cardview.js';
import { newGame, move, autoMove, finish, isWon } from './rules.js';

export function mount(root, ctx) {
  let s = ctx.saved ?? newGame(), timer, clear;
  const board = el('div', { class: 'solitaire freecell' });
  const bar = el('div', { class: 'bar' });
  root.append(board, bar);

  function commit(next, sound) {
    if (!next) return false;
    s = next;
    ctx.keep(s, isWon(s));
    render(sound);
    sortHome(sound ? 55 : 450);
    return true;
  }

  // Nothing is left to work out, so the rest of the cards go home by themselves.
  function sortHome(pause) {
    const next = finish(s);
    if (!next) return;
    board.inert = bar.inert = true;
    timer = setTimeout(() => commit(next, 'riffle'), pause);
  }

  const face = (card, from, top) => tableCard(card, {
    board, top, run: from.pile === 'column', commit, redraw: () => render(),
    tap: from.pile !== 'foundation' && (() => autoMove(s, from)),
    move: (pile, i) => move(s, from, { pile, i }),
  });
  const pile = (kind, i, ...inside) => el('div', { class: 'pile', 'data-pile': kind, 'data-i': i }, ...inside);

  function render(sound) {
    if (isWon(s)) {
      clear = burst(board);
      root.replaceChildren(el('div', { class: 'panel' }, el('h2', {}, 'You won!'), el('p', {}, `All 52 cards home in ${s.moves} moves.`), button('Deal again', ctx.restart)));
      return;
    }
    redrawCards(board, () => redraw(board,
      s.cells.map((card, i) => pile('cell', i, card !== null && face(card, { pile: 'cell', i }))),
      s.foundations.map((cards, i) => pile('foundation', i, el('span', { class: 'ghost', 'aria-hidden': 'true' }, suitIcon(i)), cards.slice(-2).map(card => face(card, { pile: 'foundation', i })))),
      s.columns.map((cards, i) => pile('column', i, cards.map((card, n) => face(card, { pile: 'column', i, n }, n * 0.32))))), sound);
    board.style.minHeight = `calc(var(--ch) * ${Math.max(...s.columns.map(cards => cards.length)) * 0.32 + 1.7} + 16px)`;
    bar.replaceChildren(
      el('button', { class: 'btn', disabled: !s.history.length, onclick: () => commit(undo(s)) }, 'Undo'),
      el('span', { class: 'muted' }, `${s.moves} ${s.moves === 1 ? 'move' : 'moves'}. The four spaces top left hold any card.`));
  }

  render();
  sortHome(900);
  return () => {
    clearTimeout(timer);
    clear?.();
  };
}
