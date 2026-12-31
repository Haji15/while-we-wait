import { el, button, say, seats, handOver, whenHidden, pauseTaps, redraw } from '../../js/ui.js';
import { rank, shortName, fullName } from '../../js/cards.js';
import { play as sound } from '../../js/sound.js';
import { cardFace, redrawCards } from '../../js/cardview.js';
import { computer, seatBots } from '../../js/computer.js';
import { TARGET, newGame, next, reveal, cover, total, down, draw, canTake, take, canMeld, meld, canAdd, add, canDiscard, discard } from './rules.js';
import { act } from './bot.js';

const signed = n => (n < 0 ? `−${-n}` : `${n}`);
const cards = n => `${n} ${n === 1 ? 'card' : 'cards'}`;

export function mount(root, ctx) {
  let s = ctx.saved?.owner && cover(ctx.saved), told = []; // games saved under the first rules have no owner, and start again. told is what computers did since a person last played
  let picked = [], grab = null, bySuit = true; // grab is the discard a player may take, before they confirm it
  const bot = computer('rummy'), solo = () => s.players.filter(p => !p.bot).length === 1; // nobody to hide cards from
  const board = el('div', { class: 'rummy' });

  function commit(now) {
    if (!now) return;
    if (now.turn !== s?.turn && now.news) told = s?.players[s.turn].bot ? [...told, now.news] : solo() ? [] : [now.news]; // one person needn't hear their own turn
    if (now.result) told = [];
    s = now;
    picked = s.must === null ? [] : [s.must];
    grab = null;
    ctx.keep(s, Boolean(s.winners));
    go();
    sound('card');
  }

  function go() {
    const level = !s.result && s.players[s.turn].bot;
    if (!level && !s.result && s.covered && solo()) s = reveal(s);
    render();
    if (level) bot.ask(s, level, choice => commit(act(reveal(s), choice)), s.drawn ? 800 : 1000);
  }

  const stop = whenHidden(() => {
    if (!s || s.covered || s.result || solo()) return;
    s = cover(s);
    render();
  });

  function tap(card) {
    picked = picked.includes(card) ? picked.filter(c => c !== card) : [...picked, card];
    render();
  }

  const inOrder = hand => [...hand].sort((a, b) => (bySuit ? a - b : rank(a) - rank(b) || a - b));

  function over() {
    const { gained } = s.result, tied = !s.winners && Math.max(...s.players.map(p => p.score)) >= TARGET;
    return el('div', { class: 'panel rummy-end' }, el('h2', {}, s.winners ? `${s.players[s.winners[0]].name} wins the game!` : 'End of the hand'), el('p', {}, s.news),
      el('table', {}, el('thead', {}, el('tr', {}, ['Player', 'Played', 'Held', 'Score'].map(name => el('th', {}, name)))),
        el('tbody', {}, s.players.map((p, i) => el('tr', {}, el('th', { scope: 'row' }, p.name), el('td', {}, down(s, i)), el('td', {}, signed(-total(p.hand))),
          el('td', {}, el('strong', {}, signed(p.score)), el('small', {}, ` (${gained[i] < 0 ? '' : '+'}${signed(gained[i])})`)))))),
      s.winners ? button('Deal again', ctx.restart) : [el('p', { class: 'muted' }, tied ? 'The lead is shared, so play on.' : `First to ${TARGET} wins the game.`), button('Next hand', () => { commit(next(s)); pauseTaps(root); })]);
  }

  // Tapping the top discard takes it. One further down lifts first, with everything above it, and a second tap takes them all.
  function reachFor(card) {
    const i = s.discard.indexOf(card);
    if (card === grab ? canTake(s, i) : grab === null && i === s.discard.length - 1) return commit(take(s, i));
    grab = card === grab ? null : card;
    render();
  }

  const still = card => { const face = cardFace(card), node = el('span', { class: face.className, 'data-k': card, role: 'img', 'aria-label': fullName(card) }); node.append(...face.childNodes); return node; };

  // What one player has put on the table: their sets and runs, and cards they added to someone else's.
  function zone(i, mine, pickable) {
    const p = s.players[i], groups = s.melds.map((row, to) => [row.filter(card => s.owner[card] === i), to]).filter(([row]) => row.length);
    const facts = [cards(p.hand.length), `${down(s, i)} played`, s.players.some(one => one.score) && `score ${signed(p.score)}`].filter(Boolean).join(' · ');
    return el('section', { class: `zone z${i}`, 'aria-label': `Played by ${p.name}` }, el('p', {}, el('strong', {}, mine && solo() ? 'You' : p.name), el('span', { class: 'muted' }, facts)),
      groups.length > 0 && el('div', { class: 'melds' }, groups.map(([row, to]) => {
        const fits = pickable && canAdd(s, picked, to);
        return el(fits ? 'button' : 'div', { class: `meld${fits ? ' fits' : ''}`, 'data-k': `m${to}-${i}`, 'aria-label': fits && 'Add your cards here', role: fits ? undefined : 'group', onclick: fits && (() => commit(add(s, picked, to))) }, row.map(still));
      })));
  }

  function render() {
    if (s.result) return root.replaceChildren(over());
    const player = s.players[s.turn], mine = !player.bot;
    if (mine && s.covered) return root.replaceChildren(handOver(player.name, told.join(' ') || s.news, () => { s = reveal(s); render(); }));
    const shown = mine ? player : solo() && s.players.find(p => !p.bot), pickable = mine && s.drawn;
    if (!board.isConnected) {
      board.replaceChildren(); // another player's cards must not slide into view
      root.replaceChildren(board);
    }
    const me = shown ? s.players.indexOf(shown) : -1, choosing = mine && !s.drawn, dry = !s.stock.length;
    const from = grab === null ? -1 : s.discard.indexOf(grab), able = from >= 0 && canTake(s, from), lifted = s.discard.length - from;
    const deck = el('div', { class: 'deck' }, dry ? el('div', { class: 'gap' })
      : el('button', { class: 'card back', disabled: !choosing, 'data-k': 'stock', 'aria-label': `Draw from the deck, ${cards(s.stock.length)} left`, onclick: () => commit(draw(s)) }), el('small', {}, dry ? 'Empty' : `${s.stock.length} left`));
    const spread = el('div', { class: 'spread', role: 'group', 'aria-label': 'Discards' }, s.discard.map((card, i) => cardFace(card, { disabled: !choosing, 'aria-pressed': choosing && String(from >= 0 && i >= from), onclick: () => reachFor(card) })));
    const hand = shown && el('div', { class: `hand${shown.hand.length > 10 ? ' many' : ''}` }, inOrder(shown.hand).map(card => {
      const face = cardFace(card, { disabled: !pickable, 'aria-pressed': pickable && String(picked.includes(card)), onclick: () => tap(card) });
      if (s.fresh.includes(card)) {
        face.classList.add('fresh');
        face.setAttribute('aria-label', `${fullName(card)}, just drawn`);
      }
      return face;
    }));
    const story = mine ? (solo() || s.drawn ? told : []).join(' ') : [...told, s.did.length && `${player.name} ${s.did.join(', ')}.`].filter(Boolean).join(' ');
    const wants = from < 0 ? (dry ? 'The deck is empty, so take a discard' : 'Draw, or take from the discards')
      : able ? (lifted > 1 ? `You’d have to play the ${shortName(grab)} right away` : `Take the ${shortName(grab)}?`) : `You can’t play the ${shortName(grab)} right now`;
    const status = !mine ? `${player.name} is playing` : (solo() ? '' : `${player.name}: `) + (choosing ? wants : s.must !== null ? `Play the ${shortName(s.must)} first` : 'Play sets or runs, then discard');
    const bar = mine && el('div', { class: 'bar' },
      able && button(`Take ${cards(lifted)}`, () => commit(take(s, from))),
      pickable && button('Put down', () => commit(meld(s, picked)), { disabled: !canMeld(s, picked), class: `btn${canMeld(s, picked) ? ' primary' : ''}` }),
      pickable && button('Discard', () => commit(discard(s, picked[0])), { disabled: picked.length !== 1 || !canDiscard(s, picked[0]), class: `btn${picked.length === 1 && canDiscard(s, picked[0]) ? ' primary' : ''}` }),
      grab === null && el('button', { class: 'btn', 'data-k': 'sort', onclick: () => { bySuit = !bySuit; render(); }, 'aria-label': bySuit ? 'Sort by number' : 'Sort by suit' }, 'Sort'));
    redrawCards(board, () => redraw(board, say(status), el('div', { class: 'others' }, s.players.map((_, i) => i !== me && zone(i, false, pickable))), el('div', { class: 'piles' }, deck, spread),
      story && el('p', { class: 'story' }, story), me >= 0 && zone(me, true, pickable), hand, bar,
      pickable && s.taken !== null && picked[0] === s.taken && picked.length === 1 && !canDiscard(s, s.taken) && el('p', { class: 'muted' }, 'You can’t discard the card you just took.')), null);
  }

  if (s) go();
  else root.append(seats(2, 4, (names, bots) => commit(seatBots(newGame(names), bots))));
  return () => {
    stop();
    bot.stop();
  };
}
