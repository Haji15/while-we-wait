import { el, button, say, redraw } from '../../js/ui.js';
import { LEVELS, PEERS, newGame, put, note, clashes, isSolved } from './rules.js';

export function mount(root, ctx) {
  let s = ctx.saved, picked = null, noting = false;

  function chooseLevel() {
    root.append(el('div', { class: 'panel' }, el('h2', {}, 'Pick a level'), Object.entries(LEVELS).map(([id, { name, clues }]) =>
      el('button', { class: 'btn choice', onclick: () => { s = newGame(id); render(); } }, el('span', {}, name), el('span', { class: 'muted' }, `${clues} numbers to start`)))));
  }

  function enter(n) {
    if (picked === null || isSolved(s)) return;
    const next = noting && n ? note(s, picked, n) : put(s, picked, n);
    if (!next) return;
    s = next;
    ctx.keep(s, isSolved(s));
    render();
  }

  function pick(i) {
    picked = i;
    render();
    root.querySelector(`[data-k="${i}"]`)?.focus({ preventScroll: true });
  }

  function onKey(event) {
    if (!s || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog')) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[event.key];
    if (step) {
      const to = picked === null ? 40 : picked + step;
      if (to >= 0 && to < 81 && (Math.abs(step) === 9 || picked === null || Math.floor(to / 9) === Math.floor(picked / 9))) pick(to);
      event.preventDefault();
    } else if (event.key >= '1' && event.key <= '9') enter(Number(event.key));
    else if (['Backspace', 'Delete', '0'].includes(event.key)) enter(0);
    else if (event.key.toLowerCase() === 'n') toggleNotes();
  }

  function toggleNotes() {
    noting = !noting;
    render();
  }

  function render() {
    const solved = isSolved(s), same = picked !== null && s.cells[picked], bad = s.cells.some((_, i) => clashes(s, i));
    const grid = el('div', { class: 'sudoku' }, s.cells.map((n, i) => {
      const marks = [s.given[i] && 'given', clashes(s, i) && 'clash', i === picked && 'picked', picked !== null && PEERS[picked].includes(i) && 'peer', same && n === same && 'same'];
      const notes = !n && s.notes[i].length > 0;
      return el('button', {
        class: marks.filter(Boolean).join(' '), 'data-k': i, disabled: solved, onclick: () => pick(i),
        'aria-label': `Row ${Math.floor(i / 9) + 1}, column ${(i % 9) + 1}, ${n || (notes ? `notes ${[...s.notes[i]].sort().join(' ')}` : 'empty')}${clashes(s, i) ? ', repeated' : ''}`,
      }, n || (notes ? el('span', { class: 'notes' }, [1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => el('i', {}, s.notes[i].includes(k) ? k : ''))) : ''));
    }));
    const pad = el('div', { class: 'pad' }, [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => el('button', {
      class: 'btn', 'data-k': `n${n}`, disabled: s.cells.filter(x => x === n).length >= 9 && s.cells[picked] !== n, onclick: () => enter(n), 'aria-label': noting ? `Note ${n}` : `Enter ${n}`,
    }, n)),
    el('button', { class: `btn wide${noting ? ' primary' : ''}`, 'data-k': 'notes', 'aria-pressed': noting, onclick: toggleNotes }, noting ? 'Notes on' : 'Notes off'),
    el('button', { class: 'btn wide', 'data-k': 'erase', onclick: () => enter(0) }, 'Erase'));
    redraw(root, say(solved ? 'Solved! Nicely done.' : bad ? 'A number repeats' : picked === null ? 'Tap a square to start' : noting ? 'Jot down what might fit' : 'Fill every row, column and box with 1 to 9'),
      grid, solved ? el('div', { class: 'bar' }, button('Play again', ctx.restart)) : pad);
  }

  if (s) render();
  else chooseLevel();
  document.addEventListener('keydown', onKey);
  return () => document.removeEventListener('keydown', onKey);
}
