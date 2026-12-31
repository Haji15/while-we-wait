import { el } from './ui.js';

// A solid die showing n. CSS turns the cube so that face is in front.
export const cube = (n, rolling = false) => el('span', { class: `cube${rolling ? ' rolling' : ''}`, 'data-n': n, 'aria-hidden': 'true', style: rolling ? `--spin:${Math.round(500 + Math.random() * 500)}deg;animation-duration:${(0.55 + Math.random() * 0.25).toFixed(2)}s` : undefined },
  [1, 2, 3, 4, 5, 6].map(k => el('i', { class: `f${k}` })));
