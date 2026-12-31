export const PEGS = 4;
export const COLOURS = 6;
export const TRIES = 10;

const valid = code => code.length === PEGS && code.every(c => Number.isInteger(c) && c >= 0 && c < COLOURS);

// Alone, the computer picks the code. With two, one player sets it first.
export function newGame(players, rng = Math.random) {
  const secret = players === 1 ? Array.from({ length: PEGS }, () => Math.floor(rng() * COLOURS)) : null;
  return { players, phase: secret ? 'guess' : 'set', secret, guesses: [] };
}

export const setCode = (s, code) => (s.phase === 'set' && valid(code) ? { ...s, phase: 'guess', secret: code } : null);

export function score(secret, code) {
  const exact = code.filter((c, i) => c === secret[i]).length;
  let shared = 0;
  for (let c = 0; c < COLOURS; c++) shared += Math.min(code.filter(x => x === c).length, secret.filter(x => x === c).length);
  return { exact, near: shared - exact };
}

export function guess(s, code) {
  if (s.phase !== 'guess' || !valid(code)) return null;
  const result = score(s.secret, code), guesses = [...s.guesses, { code, ...result }];
  return { ...s, guesses, phase: result.exact === PEGS ? 'won' : guesses.length === TRIES ? 'lost' : 'guess' };
}
