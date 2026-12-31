import { el, button, openDialog } from '../../js/ui.js';
import { pieceBoard } from '../../js/pieceboard.js';
import { outcome } from '../../js/computer.js';
import * as rules from './rules.js';

const SIDES = ['White', 'Black'];
const PIECES = { K: ['♚', 'king'], Q: ['♛', 'queen'], R: ['♜', 'rook'], B: ['♝', 'bishop'], N: ['♞', 'knight'], P: ['♟', 'pawn'] };

function choose(found) {
  if (found.length === 1) return found[0].promote;
  return new Promise(resolve => {
    const dialog = openDialog('Your pawn made it across', el('p', {}, 'What should it become?'),
      el('div', { class: 'row' }, ['Q', 'R', 'B', 'N'].map(kind => button(`${PIECES[kind][0]}\uFE0E ${PIECES[kind][1]}`, () => dialog.close(kind)))));
    dialog.addEventListener('close', () => resolve(dialog.returnValue || null));
  });
}

// The pieces a side has lost, best first. A promoted pawn is not a lost one.
function taken(s, side) {
  const lost = [];
  let promoted = 0;
  for (const [kind, count] of [['Q', 1], ['R', 2], ['B', 2], ['N', 2], ['P', 8]]) {
    const gone = count - s.board.filter(p => p === (side ? kind.toLowerCase() : kind)).length;
    if (gone < 0) promoted -= gone;
    for (let i = kind === 'P' ? promoted : 0; i < gone; i++) lost.push(PIECES[kind][1]);
  }
  return el('div', { class: 'taken', role: 'img', 'aria-label': `${SIDES[side]} has lost ${lost.join(', ') || 'nothing'}` }, lost.map(kind => el('i', { class: `piece side${side} ${kind}` })));
}

export const mount = (root, ctx) => pieceBoard(root, ctx, {
  id: 'chess', rules, choose, taken,
  look: piece => {
    const [, name] = PIECES[piece.toUpperCase()], side = rules.colour(piece);
    return { glyph: '', kind: name, name: `${SIDES[side]} ${name}`, side };
  },
  status: (s, _, foe) => {
    if (s.winner === 'draw') return `A draw. ${s.why}.`;
    if (s.winner !== null) return `Checkmate! ${outcome(foe, s.winner, SIDES)}`;
    return `${foe ? 'Your turn' : `${SIDES[s.turn]} to move`}${rules.inCheck(s) ? '. You’re in check!' : ''}`;
  },
});
