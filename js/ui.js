import { soundOn, setSound, play } from './sound.js';

export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else if (name === 'style') node.style.cssText = value;
    else node.setAttribute(name, value === true ? '' : value);
  }
  node.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
  return node;
}

export function openDialog(title, ...body) {
  const dialog = el('dialog', { 'aria-label': title }, el('h2', {}, title), ...body);
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

export function ask(title, text, yes, no = 'Cancel') {
  return new Promise(resolve => {
    const dialog = openDialog(title,
      el('p', {}, text),
      el('div', { class: 'row end' },
        el('button', { class: 'btn', onclick: () => dialog.close() }, no),
        el('button', { class: 'btn primary', onclick: () => dialog.close('yes') }, yes)));
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'));
  });
}

export const button = (text, onclick, props = {}) => el('button', { class: 'btn primary', onclick, ...props }, ...[text].flat());
export const say = text => el('p', { class: 'say', role: 'status' }, text);

// Ignores taps for a moment, so a double tap can't hit whatever has just appeared.
export function pauseTaps(node, ms = 400) {
  node.style.pointerEvents = 'none';
  setTimeout(() => { node.style.pointerEvents = ''; }, ms);
}

// Replaces what is on screen and puts keyboard focus back on the same thing, found by its data-k.
export function redraw(root, ...nodes) {
  const k = root.contains(document.activeElement) ? document.activeElement.dataset.k : undefined;
  root.replaceChildren(...nodes.flat().filter(Boolean));
  if (k !== undefined) root.querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true });
}

export const LEVELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

// Asks how many are playing, their names, and which of them are computers. start gets the names and a level or null for each.
export function seats(min, max, start, { bots = true, note } = {}) {
  const counts = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  const inputs = Array.from({ length: max }, (_, i) => el('input', {
    class: 'field', maxlength: 12, placeholder: `Player ${i + 1}`, 'aria-label': `Name of player ${i + 1}`, autocomplete: 'off',
  }));
  const kinds = inputs.map((input, i) => bots && i > 0 && el('select', { class: 'field', 'aria-label': `Who plays seat ${i + 1}`, onchange: relabel },
    el('option', { value: '' }, 'Person'), el('optgroup', { label: 'Computer' }, Object.entries(LEVELS).map(([level, name]) => el('option', { value: level }, name)))));
  const rows = inputs.map((input, i) => el('div', { class: 'seat' }, input, kinds[i]));
  const level = i => kinds[i]?.value || null;
  // One computer is just "Computer", and more get numbers.
  function relabel() {
    const bots = inputs.map((_, i) => i).filter(i => i < seated && level(i));
    inputs.forEach((input, i) => { input.placeholder = !bots.includes(i) ? `Player ${i + 1}` : bots.length > 1 ? `Computer ${bots.indexOf(i) + 1}` : 'Computer'; });
  }
  const choices = counts.map(n => el('button', { type: 'button', class: 'btn', onclick: () => choose(n), 'aria-label': `${n} ${n === 1 ? 'player' : 'players'}` }, n));
  let seated;
  function choose(n) {
    seated = n;
    rows.forEach((row, i) => { row.hidden = i >= n; });
    relabel();
    choices.forEach((choice, i) => {
      choice.classList.toggle('primary', counts[i] === n);
      choice.setAttribute('aria-pressed', counts[i] === n);
    });
  }
  choose(Math.max(min, 2));
  return el('form', {
    class: 'panel',
    onsubmit: event => {
      event.preventDefault();
      start(inputs.slice(0, seated).map(input => input.value.trim() || input.placeholder), inputs.slice(0, seated).map((_, i) => level(i)));
    },
  }, el('h2', {}, 'Who’s playing?'), note && el('p', { class: 'muted' }, note), el('div', { class: 'row' }, choices), rows, el('button', { class: 'btn primary' }, 'Start'));
}

// The screen between two players who must not see each other's things.
export function handOver(name, note, go) {
  const mine = button(`I’m ${name}`, () => { pauseTaps(mine.closest('.stage')); go(); }, { disabled: true });
  // A double tap on the last button must not open the next player's screen.
  setTimeout(() => { mine.disabled = false; }, 500);
  return el('div', { class: 'panel' }, el('h2', {}, `${name}’s turn`), note && el('p', {}, note),
    el('p', { class: 'muted' }, `Hand the screen to ${name}. No peeking.`), mine);
}

// Runs fn when the phone locks or the player switches away. Returns the way to stop.
export function whenHidden(fn) {
  const check = () => document.hidden && fn();
  document.addEventListener('visibilitychange', check);
  return () => document.removeEventListener('visibilitychange', check);
}

// Turns sound on and off. In words on the menu, a small speaker inside a game.
export function soundSwitch(small = false) {
  const button = el('button', { class: small ? 'speaker' : 'quiet', onclick: () => { setSound(!soundOn()); play('wood'); show(); } });
  const show = () => {
    const text = soundOn() ? 'Sound on' : 'Sound off';
    button.classList.toggle('on', soundOn());
    if (small) button.setAttribute('aria-label', text);
    else button.textContent = text;
  };
  show();
  return button;
}
