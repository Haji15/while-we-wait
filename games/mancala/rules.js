// Pits 0-5 and store 6 belong to player 0, pits 7-12 and store 13 to player 1.
// Stones go round in number order, skipping the other player's store.
export const STORE = [6, 13];
export const owner = pit => (pit < 7 ? 0 : 1);
const pitsOf = player => [0, 1, 2, 3, 4, 5].map(i => i + player * 7);

export const newGame = () => ({
  pits: Array.from({ length: 14 }, (_, i) => (i % 7 === 6 ? 0 : 4)), turn: 0, path: [], from: null, news: '', winner: null,
});

export function sow(s, from) {
  if (s.winner !== null || from % 7 === 6 || owner(from) !== s.turn || !s.pits[from]) return null;
  const pits = [...s.pits], path = [], mine = STORE[s.turn];
  let hand = pits[from], at = from, news = '';
  pits[from] = 0;
  while (hand) {
    at = (at + 1) % 14;
    if (at === STORE[1 - s.turn]) continue;
    pits[at]++;
    hand--;
    path.push(at);
  }
  const across = 12 - at;
  if (at !== mine && owner(at) === s.turn && pits[at] === 1 && pits[across]) {
    news = `captured ${pits[across]}`;
    pits[mine] += pits[across] + 1;
    pits[at] = pits[across] = 0;
  }
  const next = { pits, turn: at === mine ? s.turn : 1 - s.turn, path, from, news: at === mine ? 'again' : news, winner: null };
  if ([0, 1].some(player => pitsOf(player).every(i => !pits[i]))) {
    for (const player of [0, 1]) {
      for (const i of pitsOf(player)) {
        pits[STORE[player]] += pits[i];
        pits[i] = 0;
      }
    }
    const lead = pits[6] - pits[13];
    next.winner = lead > 0 ? 0 : lead < 0 ? 1 : 'draw';
  }
  return next;
}
