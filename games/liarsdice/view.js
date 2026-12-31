import { el, button, say, redraw, seats, handOver, whenHidden } from '../../js/ui.js';
import { cube } from '../../js/dice.js';
import { computer, seatBots } from '../../js/computer.js';
import { newGame, inPlay, reveal, cover, canBid, bid, call, next } from './rules.js';

const FACES = ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];
const words = (count, face) => `${count} ${count === 1 ? FACES[face - 1].replace(/xes$/, 'x').replace(/s$/, '') : FACES[face - 1]}`;

export function mount(root, ctx) {
  let s = ctx.saved && cover(ctx.saved), count = 1, face = 1;
  const bot = computer('liarsdice'), solo = () => s.players.filter(p => !p.bot).length === 1; // nobody to hide dice from

  function commit(state) {
    if (!state) return;
    s = state;
    ctx.keep(s, s.phase === 'over');
    go();
  }

  function go() {
    const level = s.phase === 'bid' && s.players[s.turn].bot;
    if (level) {
      render();
      bot.ask(s, level, choice => commit(choice.call ? call(reveal(s)) : bid(reveal(s), ...choice.bid)), 1300);
    } else if (s.phase === 'bid' && s.covered && solo()) open();
    else render();
  }

  const stop = whenHidden(() => {
    if (!s || s.covered || s.phase !== 'bid' || solo()) return;
    s = cover(s);
    render();
  });
  const name = i => s.players[i].name;
  const bidText = () => s.bid && `${name(s.bid.by)} says at least ${words(s.bid.count, s.bid.face)}`;

  function open() {
    // Starts on the smallest bid that is allowed.
    [count, face] = !s.bid ? [1, 1] : s.bid.face < 6 ? [s.bid.count, s.bid.face + 1] : [s.bid.count + 1, 1];
    count = Math.min(count, inPlay(s));
    commit(reveal(s));
  }

  function computerScreen() {
    const me = solo() && s.players.find(p => !p.bot);
    return [say(`${name(s.turn)} is thinking`), el('p', {}, s.bid ? `${bidText()} among all ${inPlay(s)} dice.` : 'New round, new dice.'),
      me && me.dice.length > 0 && el('div', { class: 'dicerow tray' }, me.dice.map(d => el('span', { class: 'bigdie', role: 'img', 'aria-label': `${d}` }, cube(d)))),
      el('p', { class: 'muted' }, `${me && me.dice.length ? 'Your dice. ' : ''}${s.players.filter(p => p !== me && p.dice.length).map(p => `${p.name} has ${p.dice.length}`).join(', ')}.`)];
  }

  function bidScreen() {
    const { dice } = s.players[s.turn], total = inPlay(s);
    const change = by => { count = Math.min(total, Math.max(1, count + by)); render(); };
    return [
      say(s.bid ? `${bidText()} among all ${total} dice.` : `You start. How many of one number are there among all ${total} dice?`),
      el('div', { class: 'dicerow tray' }, dice.map(d => el('span', { class: 'bigdie', role: 'img', 'aria-label': `${d}` }, cube(d)))),
      el('p', { class: 'muted' }, `Your dice, ${name(s.turn)}. ${s.players.filter((p, i) => i !== s.turn && p.dice.length).map(p => `${p.name} has ${p.dice.length}`).join(', ')}.`),
      s.bid && el('div', { class: 'bar' }, button('Call liar!', () => commit(call(s)), { class: 'btn danger' })),
      el('div', { class: 'panel bidder' }, el('h2', {}, s.bid ? 'Or bid higher' : 'Your bid'),
        el('div', { class: 'row' }, el('button', { class: 'btn', 'data-k': 'less', onclick: () => change(-1), 'aria-label': 'One fewer' }, '−'), el('b', { class: 'count', 'aria-live': 'polite' }, count),
          el('button', { class: 'btn', 'data-k': 'more', onclick: () => change(1), 'aria-label': 'One more' }, '+')),
        el('div', { class: 'dicerow' }, [1, 2, 3, 4, 5, 6].map(f => el('button', { class: `bigdie${f === face ? ' held' : ''}`, 'data-k': `f${f}`, 'aria-pressed': f === face, 'aria-label': FACES[f - 1], onclick: () => { face = f; render(); } }, cube(f)))),
        button(`Bid ${words(count, face)}`, () => commit(bid(s, count, face)), { 'data-k': 'bid', disabled: !canBid(s, count, face) }),
        el('p', { class: 'muted' }, s.bid ? 'Go up in number, or keep the number and pick a higher face.' : 'You can bluff. Nobody else can see your dice.')),
    ];
  }

  function revealScreen() {
    const { actual, caller, loser } = s.result;
    return [
      say(`${name(caller)} called ${name(s.bid.by)} a liar!`),
      el('p', { class: 'verdict' }, `The bid was ${words(s.bid.count, s.bid.face)}. There ${actual === 1 ? 'is' : 'are'} ${actual === 0 ? `no ${FACES[s.bid.face - 1]}` : words(actual, s.bid.face)}, so ${name(loser)} loses a die.`),
      el('div', { class: 'reveal' }, s.players.filter(p => p.dice.length).map(p => el('div', {}, el('strong', {}, p.name),
        el('div', { class: 'dicerow' }, p.dice.map(d => el('span', { class: `bigdie${d === s.bid.face ? ' held' : ''}`, role: 'img', 'aria-label': `${d}` }, cube(d))))))),
      el('div', { class: 'bar' }, button('Next round', () => commit(next(s)))),
    ];
  }

  function render() {
    if (s.phase === 'over') redraw(root, el('div', { class: 'panel' }, el('h2', {}, `${name(s.turn)} wins!`), el('p', {}, 'The last player with any dice.'), button('Play again', ctx.restart)));
    else if (s.phase === 'reveal') redraw(root, revealScreen());
    else if (s.players[s.turn].bot) redraw(root, computerScreen());
    else if (s.covered) redraw(root, handOver(name(s.turn), s.bid ? `${bidText()}.` : 'New round, new dice.', open));
    else redraw(root, bidScreen());
  }

  if (s) go();
  else root.append(seats(2, 6, (names, bots) => commit(seatBots(newGame(names), bots))));
  return () => {
    stop();
    bot.stop();
  };
}
