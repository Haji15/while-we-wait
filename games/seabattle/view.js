import { el, button, handOver, whenHidden } from '../../js/ui.js';
import { computer, chooseFoe } from '../../js/computer.js';
import { SHIPS, SIZE, newGame, reveal, cover, shuffle, place, ready, fire, pass, isAcross, isSunk, cellsFor } from './rules.js';

const name = player => `Player ${player + 1}`;
const where = cell => `row ${Math.floor(cell / SIZE) + 1}, column ${(cell % SIZE) + 1}`;

export function mount(root, ctx) {
  // A reopened game always starts covered, so it never shows a fleet to the wrong person.
  let s, level; // level is the computer's, or nothing for two people
  const bot = computer('seabattle');
  let picked = null, aim = null, hint = '', dragging = false;

  function commit(next) {
    // Against the computer nothing needs covering, so its turns pass by themselves.
    if (level && next.phase === 'place' && next.turn) next = ready(next);
    if (level && next.phase === 'play' && next.fired) next = pass(next);
    s = level ? reveal(next) : next;
    ctx.keep({ ...s, level }, s.phase === 'over');
    render();
    askComputer();
  }

  const askComputer = () => level && s.phase === 'play' && s.turn === 1 && bot.ask(s, level, cell => commit(fire(s, cell)), 1300);

  const stop = whenHidden(() => {
    if (!s || s.covered || level) return;
    picked = aim = null;
    dragging = false;
    s = cover(s);
    render();
  });

  const grid = (size, cell) => el('div', { class: `sea ${size}` }, Array.from({ length: SIZE * SIZE }, (_, i) => cell(i)));

  // Rounds off the two ends of a ship.
  const hull = cells => i => ` ship ${isAcross(cells) ? 'across' : 'down'}${i === Math.min(...cells) ? ' bow' : ''}${i === Math.max(...cells) ? ' stern' : ''}`;

  const coverScreen = () => [handOver(name(s.turn), s.phase === 'place' && 'Time to place your ships.', () => commit(reveal(s)))];

  // Puts the ship on the tapped cell, sliding it back if it would hang over the edge.
  function put(ship, cell, across) {
    const room = across ? cell % SIZE : Math.floor(cell / SIZE);
    for (let back = 0; back < SHIPS[ship].size && back <= room; back++) {
      const next = place(s, ship, cell - back * (across ? 1 : SIZE), across);
      if (next) return next;
    }
    return null;
  }

  function tapPlacement(cell) {
    const fleet = s.fleets[s.turn];
    const ship = fleet.findIndex(cells => cells.includes(cell));
    hint = '';
    if (ship >= 0 && ship !== picked) {
      picked = ship;
      return render();
    }
    if (picked === null) return;
    const across = isAcross(fleet[picked]);
    const next = ship === picked ? put(picked, fleet[picked][0], !across) : put(picked, cell, across);
    if (next) return commit(next);
    hint = 'It doesn’t fit there.';
    render();
  }

  // Lifts a copy of the ship under the finger and marks the squares it would land on.
  function startDrag(event, ship) {
    if (event.button !== 0 || !event.isPrimary) return;
    dragging = false;
    const node = event.currentTarget, squares = [...node.parentElement.children], cells = s.fleets[s.turn][ship], across = isAcross(cells);
    const start = squares[cells[0]].getBoundingClientRect(), end = squares[cells.at(-1)].getBoundingClientRect();
    const pitch = squares[1].getBoundingClientRect().left - squares[0].getBoundingClientRect().left;
    const inside = (n, along) => Math.min(SIZE - (along ? cells.length : 1), Math.max(0, n));
    let lifted, spot = [], next = null;
    const onMove = e => {
      const x = e.clientX - event.clientX, y = e.clientY - event.clientY;
      if (!dragging) {
        if (Math.hypot(x, y) < 8) return;
        dragging = true;
        picked = ship;
        lifted = el('div', { class: `sea lifted ${across ? 'across' : 'down'}`, 'aria-hidden': 'true', style: `left:${start.left}px;top:${start.top}px;width:${end.right - start.left}px;height:${end.bottom - start.top}px` },
          cells.map(i => el('span', { class: `${hull(cells)(i)} picked` }, cells.length)));
        for (const i of cells) { squares[i].className = ''; squares[i].textContent = ''; }
        root.append(lifted);
      }
      lifted.style.translate = `${x}px ${y}px`;
      const cell = inside(Math.floor(cells[0] / SIZE) + Math.round(y / pitch), !across) * SIZE + inside(cells[0] % SIZE + Math.round(x / pitch), across);
      next = place(s, ship, cell, across);
      spot.forEach(i => squares[i].classList.remove('fits'));
      spot = cellsFor(ship, cell, across);
      spot.forEach(i => squares[i].classList.toggle('fits', Boolean(next)));
      lifted.classList.toggle('blocked', !next);
    };
    const onEnd = e => {
      node.removeEventListener('pointermove', onMove);
      node.removeEventListener('pointerup', onEnd);
      node.removeEventListener('pointercancel', onEnd);
      if (!dragging) return;
      hint = next || e.type === 'pointercancel' ? '' : 'It doesn’t fit there.';
      if (next && e.type === 'pointerup') commit(next);
      else render();
      setTimeout(() => { dragging = false; }); // after the click that ends a drag
    };
    node.setPointerCapture(event.pointerId);
    node.addEventListener('pointermove', onMove);
    node.addEventListener('pointerup', onEnd);
    node.addEventListener('pointercancel', onEnd);
  }

  function placeScreen() {
    const fleet = s.fleets[s.turn];
    return [
      el('p', { class: 'say', role: 'status' }, hint || (picked === null ? 'Drag your ships into place' : 'Drag to move, tap the ship to turn it')),
      grid('big', i => {
        const ship = fleet.findIndex(cells => cells.includes(i));
        return el('button', {
          class: ship < 0 ? '' : `${hull(fleet[ship])(i)} movable${ship === picked ? ' picked' : ''}`,
          'aria-label': `${where(i)}, ${ship < 0 ? 'water' : SHIPS[ship].name}`, onclick: () => dragging || tapPlacement(i), onpointerdown: ship < 0 ? undefined : event => startDrag(event, ship),
        }, ship < 0 ? '' : SHIPS[ship].size); // the size tells touching ships apart
      }),
      el('div', { class: 'bar' },
        el('button', { class: 'btn', onclick: () => { picked = null; hint = ''; commit(shuffle(s)); } }, 'Shuffle'),
        button('Ships are ready', () => { picked = null; hint = ''; commit(ready(s)); })),
    ];
  }

  function marked(i, owner, showShips) {
    const ship = s.fleets[owner].findIndex(cells => cells.includes(i));
    const shot = s.shots[1 - owner].includes(i);
    const latest = s.last?.by === 1 - owner && s.last.cell === i ? ' latest' : '';
    if (shot && ship >= 0) return { look: (isSunk(s, owner, ship) ? 'sunk' : 'hit') + latest, text: '✕', label: isSunk(s, owner, ship) ? 'sunk' : 'hit' };
    if (shot) return { look: 'miss' + latest, text: '•', label: 'miss' };
    if (ship >= 0 && showShips) return { look: hull(s.fleets[owner][ship])(i), text: SHIPS[ship].size, label: 'ship' };
    return { look: '', text: '', label: 'not tried' };
  }

  function report() {
    const { last } = s;
    if (s.phase === 'over') return level ? (s.turn ? 'The computer wins! Your whole fleet is sunk.' : 'You win! Their whole fleet is sunk.') : `${name(s.turn)} wins! The whole fleet is sunk.`;
    if (level && s.turn) return `${last.sunk !== null ? `You sank their ${SHIPS[last.sunk].name}!` : last.hit ? 'Hit!' : 'Miss.'} The computer is aiming`;
    if (!last) return 'Pick a spot to fire at';
    const mine = last.by === s.turn;
    if (last.sunk !== null) return mine ? `You sank their ${SHIPS[last.sunk].name}!` : `They sank your ${SHIPS[last.sunk].name}. Your turn.`;
    if (last.hit) return mine ? 'Hit!' : 'They hit you. Your turn.';
    return mine ? 'Miss.' : 'They missed. Your turn.';
  }

  function playScreen() {
    const me = level ? 0 : s.turn, foe = 1 - me, over = s.phase === 'over';
    let action;
    if (over) action = button('Play again', ctx.restart);
    else if (s.fired) {
      action = button(`Pass to ${name(foe)}`, () => commit(pass(s)), { disabled: true });
      // A double tap on Fire must not skip past the result.
      setTimeout(() => { action.disabled = false; }, 700);
    } else {
      action = button('Fire', () => {
        const cell = aim;
        aim = null;
        commit(fire(s, cell));
      }, { disabled: aim === null || s.turn !== me });
    }
    return [
      el('p', { class: 'say', role: 'status' }, report()),
      el('div', { class: 'battle' },
        grid('big', i => {
          const { look, text, label } = marked(i, foe, over);
          const open = !over && !s.fired && s.turn === me && !s.shots[me].includes(i);
          return el('button', {
            class: look + (aim === i ? ' aim' : ''), disabled: !open, 'data-aim': i, 'aria-label': `${where(i)}, ${aim === i ? 'aiming' : label}`,
            onclick: () => { aim = i; render(); root.querySelector(`[data-aim="${i}"]`)?.focus({ preventScroll: true }); },
          }, text);
        }),
        el('aside', {},
          el('ul', { class: 'ships', 'aria-label': 'Their ships' }, SHIPS.map((ship, i) =>
            el('li', { class: isSunk(s, foe, i) ? 'gone' : '' }, `${ship.name} ${ship.size}`))),
          el('div', { class: 'bar' }, action),
          grid('small', i => {
            const { look, text } = marked(i, me, true);
            return el('span', { class: look }, text);
          }),
          el('span', { class: 'muted' }, over && !level ? `${name(s.turn)}’s ships` : 'Your ships'))),
    ];
  }

  function render() {
    root.replaceChildren(...(s.covered ? coverScreen() : s.phase === 'place' ? placeScreen() : playScreen()));
  }

  function begin(state, foe) {
    level = foe;
    s = level ? reveal(state) : cover(state);
    render();
    askComputer();
  }

  if (ctx.saved) begin(ctx.saved, ctx.saved.level);
  else chooseFoe(root, foe => begin(newGame(), foe));
  return () => {
    stop();
    bot.stop();
  };
}
