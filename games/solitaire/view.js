import { el, redraw } from '../../js/ui.js';
import { undo } from '../../js/cards.js';
import { tableCard, suitIcon, redrawCards, burst } from '../../js/cardview.js';
import { newGame, draw, move, autoMove, finish, isWon } from './rules.js';

export function mount(root, ctx) {
  let s = ctx.saved ?? newGame(), timer, clear;
  const board = el('div', { class: 'solitaire' });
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
    board, top, run: from.pile === 'tableau', commit, redraw: () => render(),
    // Taps on a foundation do nothing, so a finished card is never pulled back by accident.
    tap: from.pile !== 'foundation' && (() => autoMove(s, from)),
    move: (pile, i) => move(s, from, { pile, i }),
  });

  function render(sound) {
    if (isWon(s)) {
      clear = burst(board);
      root.replaceChildren(el('div', { class: 'panel' },
        el('h2', {}, 'You won!'),
        el('p', {}, `All 52 cards home in ${s.moves} moves.`),
        el('button', { class: 'btn primary', onclick: ctx.restart }, 'Deal again')));
      return;
    }
    const foundations = s.foundations.map((cards, i) => el('div', { class: 'pile', 'data-pile': 'foundation', 'data-i': i },
      el('span', { class: 'ghost', 'aria-hidden': 'true' }, suitIcon(i)),
      cards.slice(-2).map(card => face(card, { pile: 'foundation', i }))));
    const waste = el('div', { class: 'pile waste' }, s.waste.slice(-2).map(card => face(card, { pile: 'waste' })));
    const stock = el('div', { class: 'pile stock' },
      el('button', {
        class: s.stock.length ? 'card back' : 'ghost', style: s.stock.length ? undefined : 'width:100%;background:none;border:0',
        'data-k': 'stock', onclick: () => commit(draw(s)),
        'aria-label': s.stock.length ? `Draw a card, ${s.stock.length} left` : 'Turn the deck over',
      }, s.stock.length ? '' : '↻'));
    const columns = s.tableau.map(({ down, up }, i) => el('div', { class: 'pile', 'data-pile': 'tableau', 'data-i': i },
      down.map((_, k) => el('div', { class: 'card back', style: `top:calc(var(--ch) * ${k * 0.14})` })),
      up.map((card, n) => face(card, { pile: 'tableau', i, n }, down.length * 0.14 + n * 0.32))));
    redrawCards(board, () => redraw(board, foundations, waste, stock, columns), sound);
    // Columns hang below their slot, so the board needs the height of the longest one.
    const longest = Math.max(...s.tableau.map(({ down, up }) => down.length * 0.14 + up.length * 0.32 + 0.7));
    board.style.minHeight = `calc(var(--ch) * ${longest + 1} + 16px)`;
    bar.replaceChildren(
      el('button', { class: 'btn', disabled: !s.history.length, onclick: () => commit(undo(s)) }, 'Undo'),
      el('span', { class: 'muted' }, `${s.moves} ${s.moves === 1 ? 'move' : 'moves'}`));
  }

  render();
  if (!ctx.saved) {
    board.classList.add('dealing');
    setTimeout(() => board.classList.remove('dealing'), 900);
  }
  sortHome(900);
  return () => {
    clearTimeout(timer);
    clear?.();
  };
}
