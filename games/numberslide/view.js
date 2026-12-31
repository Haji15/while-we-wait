import { el, button, say } from '../../js/ui.js';
import { newGame, slide, best } from './rules.js';

const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };

export function mount(root, ctx) {
  let s = ctx.saved ?? newGame(), timer;
  const nodes = new Map(); // tile id to its element, kept between moves so tiles slide
  const status = say(''), bar = el('div', { class: 'bar' });
  const board = el('div', { class: 'slide', role: 'img' }, Array.from({ length: 16 }, () => el('i')));
  root.append(status, board, bar);

  function go(way) {
    const next = slide(s, way);
    if (!next) return;
    s = next;
    ctx.keep(s, s.over);
    render();
  }

  function render() {
    clearTimeout(timer);
    board.querySelectorAll('.gone').forEach(node => node.remove());
    const place = (node, at) => { node.style.left = `${(at % 4) * 25}%`; node.style.top = `${(at >> 2) * 25}%`; };
    for (const { id, at } of s.gone) {
      const node = nodes.get(id);
      if (!node) continue;
      place(node, at);
      node.classList.add('gone');
      nodes.delete(id);
    }
    timer = setTimeout(() => board.querySelectorAll('.gone').forEach(node => node.remove()), 150);
    for (const { id, value, at } of s.tiles) {
      if (!nodes.has(id)) {
        nodes.set(id, el('span', { class: 'tile2' }, el('b')));
        board.append(nodes.get(id));
      }
      const node = nodes.get(id), step = Math.log2(value);
      place(node, at);
      node.firstChild.textContent = value;
      node.firstChild.style.cssText = `--step:${Math.min(step, 11)};font-size:${value > 999 ? 0.75 : value > 99 ? 0.95 : 1.2}em`;
    }
    const top = best(s);
    status.textContent = s.over ? `No moves left. You scored ${s.score}.` : `Score ${s.score}${top >= 2048 ? `, and you made ${top}!` : ''}`;
    const rows = [0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => s.tiles.find(t => t.at === r * 4 + c)?.value ?? 'blank').join(' '));
    board.setAttribute('aria-label', `Board, top row first: ${rows.join('; ')}`);
    bar.replaceChildren(s.over ? button('Play again', ctx.restart) : el('span', { class: 'muted' }, 'Swipe or use the arrow keys. Matching tiles merge. Aim for 2048.'));
  }

  let start = null;
  board.addEventListener('pointerdown', event => {
    start = event.isPrimary ? [event.clientX, event.clientY] : null;
    board.setPointerCapture(event.pointerId);
  });
  board.addEventListener('pointerup', event => {
    if (!start) return;
    const x = event.clientX - start[0], y = event.clientY - start[1];
    start = null;
    if (Math.max(Math.abs(x), Math.abs(y)) < 24) return;
    go(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up'));
  });
  const onKey = event => {
    if (!KEYS[event.key] || document.querySelector('dialog')) return;
    event.preventDefault();
    go(KEYS[event.key]);
  };
  document.addEventListener('keydown', onKey);

  render();
  return () => {
    clearTimeout(timer);
    document.removeEventListener('keydown', onKey);
  };
}
