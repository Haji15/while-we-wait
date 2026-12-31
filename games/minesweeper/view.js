import { el } from '../../js/ui.js';
import { SIZES, MIN_SIDE, MAX_SIDE, maxMines, customSize, newGame, open, flag, count, allFlagged, openRest } from './rules.js';

const HOLD_MS = 350;
const FLAG = '⚑\uFE0E';

export function mount(root, ctx) {
  if (ctx.saved) play(ctx.saved);
  else {
    root.append(el('div', { class: 'panel' },
      el('h2', {}, 'Pick a size'),
      Object.values(SIZES).map(size => el('button', { class: 'btn choice', onclick: () => play(newGame(size)) },
        el('span', {}, size.name),
        el('span', { class: 'muted' }, `${size.w} × ${size.h}, ${size.mines} mines`))),
      el('button', { class: 'btn choice', onclick: customForm }, el('span', {}, 'Custom'), el('span', { class: 'muted' }, 'Choose size and mines'))));
  }

  function customForm() {
    const field = (label, value) => {
      const input = el('input', { class: 'field', type: 'number', inputmode: 'numeric', value, oninput: () => explain() });
      return { input, row: el('label', { class: 'number' }, label, input) };
    };
    const across = field('Squares across', 12), down = field('Squares down', 16), mines = field('Mines', 32);
    const hint = el('p', { class: 'muted' }), error = el('p', { class: 'error', role: 'alert' });
    const read = () => [across, down, mines].map(({ input }) => input.valueAsNumber);
    const explain = () => {
      const [w, h] = read(), ok = customSize(w, h, 1);
      hint.textContent = `Each side can be ${MIN_SIDE} to ${MAX_SIDE}.${ok ? ` This size holds up to ${maxMines(w, h)} mines.` : ''} About 1 mine for every 6 squares is a fair challenge. Wide boards scroll sideways on a phone.`;
      error.textContent = '';
    };
    explain();
    root.replaceChildren(el('form', {
      class: 'panel', novalidate: true,
      onsubmit: event => {
        event.preventDefault();
        const spec = customSize(...read());
        if (spec) play(newGame(spec));
        else error.textContent = 'Those numbers won’t work. Check the limits above.';
      },
    }, el('h2', {}, 'Custom board'), across.row, down.row, mines.row, hint, error, el('button', { class: 'btn primary' }, 'Start')));
  }

  function play(s) {
    let touch = false, held = false, timer;
    const say = el('p', { class: 'say', role: 'status' });
    const cells = s.opened.map((_, i) => el('button', { 'data-i': i, tabindex: i ? -1 : 0 }));
    const grid = el('div', { class: 'mines', style: `--w:${s.w};--h:${s.h}` }, cells);
    const bar = el('div', { class: 'bar' });
    root.replaceChildren(say, el('div', { class: 'minefield' }, grid), bar);

    const act = next => {
      if (!next) return;
      s = next;
      ctx.keep(s, s.status !== 'playing');
      render();
    };
    const cellOf = event => event.target.closest('[data-i]');
    const toggle = cell => act(flag(s, Number(cell.dataset.i)));

    grid.addEventListener('pointerdown', event => {
      touch = event.pointerType !== 'mouse';
      held = false;
      clearTimeout(timer);
      const cell = cellOf(event);
      if (!touch || !cell) return;
      const { clientX, clientY } = event;
      const stop = e => {
        if (e.type === 'pointermove' && Math.hypot(e.clientX - clientX, e.clientY - clientY) < 10) return;
        clearTimeout(timer);
        for (const type of ['pointermove', 'pointerup', 'pointercancel']) grid.removeEventListener(type, stop);
      };
      for (const type of ['pointermove', 'pointerup', 'pointercancel']) grid.addEventListener(type, stop);
      timer = setTimeout(() => {
        held = true;
        navigator.vibrate?.(20);
        toggle(cell);
      }, HOLD_MS);
    });
    grid.addEventListener('contextmenu', event => {
      event.preventDefault();
      // Android also sends this for a long press, which the timer above already handled.
      if (!touch && cellOf(event)) toggle(cellOf(event));
    });
    grid.addEventListener('click', event => {
      const cell = cellOf(event);
      if (cell && !held) act(open(s, Number(cell.dataset.i)));
      held = false;
    });
    grid.addEventListener('keydown', event => {
      const cell = cellOf(event);
      if (!cell) return;
      const i = Number(cell.dataset.i), x = i % s.w;
      if (event.key === 'f' || event.key === 'F') return toggle(cell);
      const to = { ArrowLeft: x > 0 && i - 1, ArrowRight: x < s.w - 1 && i + 1, ArrowUp: i - s.w, ArrowDown: i + s.w }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      if (to === false || !cells[to]) return;
      cell.tabIndex = -1;
      cells[to].tabIndex = 0;
      cells[to].focus();
    });

    function render() {
      const over = s.status !== 'playing', done = allFlagged(s);
      cells.forEach((cell, i) => {
        let text = '', label = 'closed', look = '', colour = '';
        if (s.opened[i]) {
          const n = count(s, i);
          [text, label, look, colour] = [n || '', n ? `${n} nearby` : 'empty', 'open', n ? `var(--n${n})` : ''];
        } else if (over && s.mine[i] && !s.flagged[i]) {
          [text, label, look] = ['✹', 'mine', i === s.hit ? 'boom' : 'open'];
        } else if (s.flagged[i]) {
          [text, label, look, colour] = [FLAG, 'flag', over && !s.mine[i] ? 'wrong' : '', 'var(--red)'];
        }
        cell.textContent = text;
        cell.className = look;
        cell.style.color = colour;
        cell.setAttribute('aria-label', `Row ${Math.floor(i / s.w) + 1}, column ${(i % s.w) + 1}, ${label}`);
      });
      say.textContent = { won: 'Cleared! You found every mine.', lost: 'Boom. That was a mine.' }[s.status]
        ?? (done ? 'Every mine flagged?' : `${s.mines - s.flagged.filter(Boolean).length} mines left`);
      bar.replaceChildren(...(over
        ? [el('button', { class: 'btn primary', onclick: () => play(newGame(s)) }, 'Play again')]
        : done ? [el('button', { class: 'btn primary', onclick: () => act(openRest(s)) }, 'Open the rest')]
        : [el('span', { class: 'muted touch-hint' }, 'Tap to open, hold to flag'),
          el('span', { class: 'muted mouse-hint' }, 'Click to open, right-click or F to flag')]));
    }
    render();
  }
}
