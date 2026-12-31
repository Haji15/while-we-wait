import { el, button, say, redraw, seats, handOver, whenHidden, openDialog, pauseTaps } from '../../js/ui.js';
import { SUIT_NAMES, suit, rank, fullName } from '../../js/cards.js';
import { play as sound } from '../../js/sound.js';
import { cardFace, suitIcon } from '../../js/cardview.js';
import { computer, seatBots } from '../../js/computer.js';
import { newGame, reveal, cover, canPlay, canDraw, isEight, play, draw, skip } from './rules.js';

const cards = n => `${n} ${n === 1 ? 'card' : 'cards'}`;

export function mount(root, ctx) {
  let s = ctx.saved && cover(ctx.saved), told = []; // what computers did since a person last played
  const bot = computer('crazyeights'), solo = () => s.players.filter(p => !p.bot).length === 1; // nobody to hide cards from

  function commit(next) {
    if (!next) return;
    if (next.turn !== s?.turn && next.news) told = s?.players[s.turn].bot ? [...told, next.news] : [next.news];
    s = next;
    ctx.keep(s, Boolean(s.winners));
    go();
    sound('card');
  }

  function go() {
    const level = !s.winners && s.players[s.turn].bot;
    if (level) {
      render();
      bot.ask(s, level, act, 1100);
    } else {
      if (!s.winners && s.covered && solo()) s = reveal(s);
      render();
    }
  }

  function act(choice) {
    const open = reveal(s);
    commit(choice.draw ? draw(open) : choice.skip ? skip(open) : play(open, choice.play, choice.suit));
  }

  const stop = whenHidden(() => {
    if (!s || s.covered || s.winners || solo()) return;
    document.querySelector('dialog')?.close();
    s = cover(s);
    render();
  });

  function tap(card) {
    if (!isEight(card)) return commit(play(s, card));
    const dialog = openDialog('Pick the next suit', el('div', { class: 'row' }, SUIT_NAMES.map((suitName, i) =>
      button([suitIcon(i), suitName], () => { dialog.close(); commit(play(s, card, i)); }))),
    el('div', { class: 'row end' }, el('button', { class: 'btn', onclick: () => dialog.close() }, 'Cancel')));
  }

  function render() {
    const top = s.discard.at(-1);
    if (s.winners) {
      return redraw(root, el('div', { class: 'panel' }, el('h2', {}, `${s.winners.map(i => s.players[i].name).join(' and ')} ${s.winners.length > 1 ? 'tie' : 'wins'}!`), el('p', {}, s.news), button('Deal again', ctx.restart)));
    }
    const player = s.players[s.turn];
    const others = (skip, start = '') => el('p', { class: 'muted' }, start + s.players.filter(p => p !== skip).map(p => `${p.name} has ${cards(p.hand.length)}`).join(', '));
    const pile = () => el('div', { class: 'discard' }, cardFace(top, { disabled: true }), el('p', {}, 'Follow ', el('strong', { class: `follow${s.suit % 2 ? ' redsuit' : ''}` }, suitIcon(s.suit), SUIT_NAMES[s.suit]), el('br'), el('span', { class: 'muted' }, `${cards(s.stock.length)} to draw`)));
    const fan = (hand, props) => el('div', { class: 'hand' }, [...hand].sort((a, b) => suit(a) - suit(b) || rank(a) - rank(b)).map(card => cardFace(card, props(card))));
    if (player.bot) {
      const me = solo() && s.players.find(p => !p.bot);
      return redraw(root, say(`${player.name} is playing`), pile(), me && fan(me.hand, () => ({ disabled: true })), told.length > 0 && el('p', {}, told.join(' ')), others(me));
    }
    if (s.covered) return redraw(root, handOver(player.name, told.join(' ') || s.news, () => commit(reveal(s))));
    const { hand } = player;
    const able = hand.some(card => canPlay(s, card));
    redraw(root,
      say(able ? `${player.name}: play a ${SUIT_NAMES[s.suit].slice(0, -1)}${isEight(top) ? '' : `, another ${fullName(top).split(' ')[0]}`} or an 8` : canDraw(s) ? `${player.name}: nothing fits, so draw a card` : `${player.name}: nothing fits, so end your turn`),
      solo() && told.length > 0 && el('p', {}, told.join(' ')), pile(),
      fan(hand, card => ({ disabled: !canPlay(s, card), onclick: () => tap(card) })),
      el('div', { class: 'bar' }, canDraw(s) ? button('Draw a card', () => { commit(draw(s)); pauseTaps(root); }, { class: able ? 'btn' : 'btn primary' }) : button('End turn', () => commit(skip(s)), { class: able ? 'btn' : 'btn primary' })),
      others(player));
  }

  if (s) go();
  else root.append(seats(2, 4, (names, bots) => commit(seatBots(newGame(names), bots))));
  return () => {
    stop();
    bot.stop();
  };
}
