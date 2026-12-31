import { pieceBoard } from '../../js/pieceboard.js';
import { outcome } from '../../js/computer.js';
import * as rules from './rules.js';

const SIDES = ['Red', 'Black'];

export const mount = (root, ctx) => pieceBoard(root, ctx, {
  id: 'checkers', rules,
  look: ({ player, king }) => ({ glyph: king ? '♚\uFE0E' : '', name: `${SIDES[player]} ${king ? 'king' : 'piece'}`, side: `${player} disc` }),
  forced: options => options[0]?.over !== undefined,
  status: (s, options, foe) => {
    if (s.winner === 'draw') return 'A draw. 40 moves each and nothing taken.';
    if (s.winner !== null) return outcome(foe, s.winner, SIDES);
    if (s.chain !== null) return foe ? 'Keep jumping' : `${SIDES[s.turn]}: keep jumping`;
    return `${foe ? 'Your turn' : `${SIDES[s.turn]} to move`}${options[0].over !== undefined ? '. You must jump' : ''}`;
  },
});
