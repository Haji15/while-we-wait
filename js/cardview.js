import { el } from './ui.js';
import { suit, rank, isRed, shortName, fullName } from './cards.js';
import { play } from './sound.js';

export const suitIcon = i => el('i', { class: `suit s${i}`, 'aria-hidden': 'true' });

export const cardFace = (card, props = {}) => el('button', {
  ...props, class: `card${isRed(card) ? ' red' : ''}`, 'data-k': card, 'aria-label': fullName(card),
}, el('span', { class: 'index' }, shortName(card).replace(/[^\dAJQK]/gu, ''), suitIcon(suit(card))),
  el('span', { class: rank(card) > 9 ? 'pip court' : 'pip' }, rank(card) > 9 && el('i', { class: `crown r${rank(card)}` }), suitIcon(suit(card))));

// Redraws a table of cards, then slides each card from where it was to where it is now.
export function redrawCards(board, draw, sound = 'card') {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, before = new Map();
  for (const card of board.querySelectorAll('.card[data-k]')) before.set(card.dataset.k, card.getBoundingClientRect());
  draw();
  if (calm || !before.size) return;
  let moved = false;
  for (const card of board.querySelectorAll('.card[data-k]')) {
    const was = before.get(card.dataset.k), now = card.getBoundingClientRect();
    if (!was) {
      card.animate([{ transform: 'scaleX(.05)' }, { transform: 'none' }], { duration: 160, easing: 'ease-out' }); // turned face up
      moved = true;
    } else if (Math.hypot(was.x - now.x, was.y - now.y) > 2) {
      card.animate([{ transform: `translate(${was.x - now.x}px, ${was.y - now.y}px)`, zIndex: 9 }, { transform: 'none', zIndex: 9 }], { duration: 190, easing: 'cubic-bezier(.2, .8, .3, 1)' });
      card.parentElement.classList.add('arriving');
      moved = true;
    }
  }
  if (!moved) return;
  play(sound);
  setTimeout(() => board.querySelectorAll('.arriving').forEach(pile => pile.classList.remove('arriving')), 200);
}

// A won game: the finished piles fly up and tumble off the screen, over whatever is shown next. Returns what clears it away.
export function burst(board) {
  const piles = [...board.querySelectorAll('[data-pile=foundation]')].map(pile => pile.getBoundingClientRect());
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !piles[0]?.width) return () => {};
  const sky = el('div', { class: 'burst', 'aria-hidden': 'true', inert: true });
  for (let n = 0; n < 52; n++) { // aces first, so the kings lie on top and leave first
    const at = piles[n % 4], card = cardFace((n % 4) * 13 + Math.floor(n / 4), { style: `left:${at.x}px;top:${at.y}px;--cw:${at.width}px;--ch:${at.height}px` });
    const across = (Math.random() * 2 - 1) * innerWidth * 0.75 + (innerWidth / 2 - at.x) * 0.5, up = innerHeight * (0.1 + Math.random() * 0.4), spin = (Math.random() * 2 - 1) * 620;
    const fall = innerHeight - at.y + at.height * 2, steps = Array.from({ length: 13 }, (_, k) => {
      const t = k / 12;
      return { transform: `translate(${across * t}px, ${-4 * up * t * (1 - t) + fall * t * t}px) rotate(${spin * t}deg)` };
    });
    card.animate(steps, { duration: 1500 + Math.random() * 500, delay: 150 + (51 - n) * 30, fill: 'both' });
    sky.append(card);
  }
  document.body.append(sky);
  play('burst');
  const timer = setTimeout(() => sky.remove(), 3900);
  return () => {
    clearTimeout(timer);
    sky.remove();
  };
}

let dragged = false;

// A card on a solitaire table, to tap or drag. Piles on the board carry data-pile and data-i.
// tap() and move(pile, i) give the next state or null. run means the cards on top come along.
export function tableCard(card, { board, top, run, tap, move, commit, redraw }) {
  const node = cardFace(card, {
    style: top ? `top:calc(var(--ch) * ${top})` : undefined,
    onclick: () => {
      if (dragged || !tap || commit(tap())) return;
      node.classList.remove('nope');
      void node.offsetWidth; // restarts the shake
      node.classList.add('nope');
    },
    onpointerdown: startDrag,
  });

  function startDrag(event) {
    dragged = false;
    if (event.button !== 0 || !event.isPrimary) return;
    const group = [node];
    if (run) while (group.at(-1).nextElementSibling) group.push(group.at(-1).nextElementSibling);
    const { clientX, clientY, pointerId } = event;
    node.setPointerCapture(pointerId);
    const onMove = e => {
      const x = e.clientX - clientX, y = e.clientY - clientY;
      if (!dragged && Math.hypot(x, y) < 8) return;
      dragged = true;
      for (const one of group) {
        one.classList.add('drag');
        one.style.translate = `${x}px ${y}px`;
      }
    };
    const onEnd = e => {
      node.removeEventListener('pointermove', onMove);
      node.removeEventListener('pointerup', onEnd);
      node.removeEventListener('pointercancel', onEnd);
      if (!dragged) return;
      if (e.type === 'pointercancel' || !commit(dropped())) redraw();
      setTimeout(() => { dragged = false; }); // after the click that ends a drag
    };
    node.addEventListener('pointermove', onMove);
    node.addEventListener('pointerup', onEnd);
    node.addEventListener('pointercancel', onEnd);
  }

  // The legal pile that the dragged card covers most. Brushing past a pile doesn't count.
  function dropped() {
    const a = node.getBoundingClientRect();
    let best = null, most = a.width * a.height * 0.2;
    for (const pile of board.querySelectorAll('[data-pile]')) {
      const b = pile.getBoundingClientRect(), { bottom } = (pile.lastElementChild ?? pile).getBoundingClientRect();
      const area = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
        * Math.max(0, Math.min(a.bottom, bottom) - Math.max(a.top, b.top));
      if (area <= most) continue;
      const next = move(pile.dataset.pile, Number(pile.dataset.i));
      if (next) [best, most] = [next, area];
    }
    return best;
  }

  return node;
}
