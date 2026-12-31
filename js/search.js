// Looks ahead for the board games with nothing hidden: it tries each move, then the best reply, and so on.
// game is { moves(s), play(s, move), score(s), noisy(s) }. score says how good s is for the player about to move,
// and noisy marks a position too unsettled to judge, so it looks one move further.
// depth is how many moves ahead, nodes how many positions at most, slip how often it settles for a lesser move.
const WIN = 1e6, OUT = Symbol('out of nodes');

export function search(game, s, { depth, nodes = Infinity, slip = 0 }, rng = Math.random) {
  let left = nodes;

  // How good s is for the player about to move. Some moves earn another turn, so sides only swap when the turn does.
  function value(state, deep, alpha, beta) {
    if (state.winner !== null) return state.winner === 'draw' ? 0 : (state.winner === state.turn ? 1 : -1) * (WIN + deep); // sooner wins score higher
    if (--left < 0) throw OUT;
    if (deep <= 0 && !game.noisy?.(state)) return game.score(state);
    let best = -Infinity;
    for (const move of game.moves(state)) {
      best = Math.max(best, after(state, move, deep, Math.max(alpha, best), beta));
      if (best >= beta) break;
    }
    return best;
  }
  function after(state, move, deep, alpha, beta) {
    const next = game.play(state, move);
    return next.turn === state.turn ? value(next, deep - 1, alpha, beta) : -value(next, deep - 1, -beta, -alpha);
  }

  let ranked = shuffle(game.moves(s), rng).map(move => ({ move, worth: 0 }));
  for (let deep = 1; deep <= depth && ranked.length > 1; deep++) {
    try {
      let best = -Infinity;
      ranked = ranked.map(({ move }) => {
        // Without slips only the best move matters, so the rest need not be scored exactly.
        const worth = after(s, move, deep, slip ? -Infinity : best, Infinity);
        best = Math.max(best, worth);
        return { move, worth };
      }).sort((a, b) => b.worth - a.worth);
    } catch (error) {
      if (error !== OUT) throw error;
      break; // keeps the answer from the last full look
    }
    if (Math.abs(ranked[0].worth) >= WIN) break;
  }
  const lesser = ranked.slice(1, 4);
  return lesser.length && ranked[0].worth < WIN && rng() < slip ? lesser[Math.floor(rng() * lesser.length)].move : ranked[0].move;
}

function shuffle(list, rng) {
  return list.map(item => [rng(), item]).sort((a, b) => a[0] - b[0]).map(([, item]) => item);
}
