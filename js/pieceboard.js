import { el, button, say, redraw } from './ui.js';
import { play } from './sound.js';
import { computer, chooseFoe, THINKING } from './computer.js';

// Checkers and chess share this screen: drag a piece, or tap it and then tap where it goes.
// look(piece) gives { glyph, name, side, kind }, where kind picks the picture. status(s, options, foe) gives the line above the board.
// choose(moves) settles which move was meant when a tap fits several, or gives null to cancel.
export function pieceBoard(root, ctx, { id, rules, look, status, forced = () => false, choose = () => undefined, taken = () => null }) {
  let s, foe; // foe is the computer's level, or nothing for two people
  const bot = computer(id), theirs = () => Boolean(foe) && s.turn === 1 && s.winner === null;
  const options = () => (theirs() ? [] : rules.moves(s)), askComputer = () => theirs() && bot.ask(s, foe, m => act(m.from, m.to, m.promote));
  let picked = null, dragging = false;

  function act(from, to, extra, dropped = false) {
    s = rules.move(s, from, to, extra);
    picked = theirs() ? null : s.chain ?? null;
    ctx.keep({ ...s, foe }, s.winner !== null);
    render(!dropped);
    play('wood');
    askComputer();
  }

  async function tap(i, dropped = false) {
    const open = options(), found = open.filter(m => m.from === picked && m.to === i);
    if (!found.length) {
      picked = i !== picked && open.some(m => m.from === i) ? i : s.chain ?? null;
      return render();
    }
    const extra = await choose(found);
    if (extra === null) return render();
    act(picked, i, extra, dropped);
  }

  const marks = (i, open) => [((i >> 3) + i) % 2 ? 'dark' : 'light', i === picked && 'picked', open.some(m => m.from === i) && 'movable',
    open.some(m => m.from === picked && m.to === i) && 'target', forced(open) && open.some(m => m.from === i) && 'must',
    s.last && (s.last.from === i || s.last.to === i) && 'last'].filter(Boolean).join(' ');

  function startDrag(event, i) {
    const node = event.currentTarget, open = options();
    if (dragging || event.button !== 0 || !event.isPrimary || !open.some(m => m.from === i)) return;
    const board = node.parentElement, piece = node.firstElementChild, area = board.getBoundingClientRect(), size = area.width / 8;
    let to = -1;
    node.setPointerCapture(event.pointerId);
    const onMove = e => {
      if (!dragging) {
        if (Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) < 8) return;
        dragging = true;
        picked = i;
        // Marks the squares in place: redrawing here would remove the piece being held.
        [...board.children].forEach((square, k) => { square.className = marks(k, open); });
        piece.classList.add('drag');
      }
      const x = (e.clientX - area.left) / size, y = (e.clientY - area.top) / size;
      piece.style.translate = `${(x - i % 8 - .5) * size}px ${(y - (i >> 3) - .5) * size}px`;
      board.children[to]?.classList.remove('under');
      to = x >= 0 && x < 8 && y >= 0 && y < 8 ? Math.floor(y) * 8 + Math.floor(x) : -1;
      board.children[to]?.classList.add('under');
    };
    const onEnd = e => {
      node.removeEventListener('pointermove', onMove);
      node.removeEventListener('pointerup', onEnd);
      node.removeEventListener('pointercancel', onEnd);
      if (!dragging) return;
      if (e.type === 'pointerup' && open.some(m => m.from === i && m.to === to)) tap(to, true);
      else render(); // back to its square, still picked up
      setTimeout(() => { dragging = false; }); // after the click that ends a drag
    };
    node.addEventListener('pointermove', onMove);
    node.addEventListener('pointerup', onEnd);
    node.addEventListener('pointercancel', onEnd);
  }

  function render(moved = false) {
    const open = options(), over = s.winner !== null;
    const board = el('div', { class: 'eight' }, s.board.map((piece, i) => {
      const { glyph, name, side, kind = '' } = piece ? look(piece) : { name: 'empty' };
      const target = open.some(m => m.from === picked && m.to === i);
      return el('button', {
        class: marks(i, open), 'data-k': i, disabled: over, onclick: () => dragging || tap(i), onpointerdown: event => startDrag(event, i),
        'aria-label': `${'abcdefgh'[i % 8]}${8 - (i >> 3)}, ${name}${target ? ', can move here' : ''}${i === picked ? ', picked up' : ''}`,
      }, piece && el('span', {
        class: `piece side${side} ${kind}${moved && s.last.to === i ? ' moved' : ''}`, 'aria-hidden': 'true',
        // Starts on the square it came from and slides home.
        style: moved && s.last.to === i ? `--dx:${(s.last.from % 8 - i % 8) * 12.5}cqi;--dy:${((s.last.from >> 3) - (i >> 3)) * 12.5}cqi` : undefined,
      }, glyph));
    }));
    redraw(root, say(theirs() ? THINKING : status(s, open, foe)), taken(s, 0), el('div', { class: 'boardframe' }, board), taken(s, 1), el('div', { class: 'bar' }, over && button('Play again', ctx.restart)));
  }

  function begin(state, level) {
    s = state;
    foe = level;
    picked = theirs() ? null : s.chain ?? null;
    render();
    askComputer();
  }

  if (ctx.saved) begin(ctx.saved, ctx.saved.foe);
  else chooseFoe(root, level => begin(rules.newGame(), level), true);
  return bot.stop;
}
