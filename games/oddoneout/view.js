import { el, button, say, ask, redraw, seats, handOver, pauseTaps, whenHidden } from '../../js/ui.js';
import { play } from '../../js/sound.js';
import { newGame, nextRound, look, cover, pass, vote, accuse, showWord, judge } from './rules.js';

export function mount(root, ctx) {
  let s = ctx.saved && cover(ctx.saved), picked;

  function commit(state) {
    if (!state) return;
    s = state;
    picked = undefined;
    ctx.save(s); // the scores carry on, so there is always something to come back to
    pauseTaps(root); // a double tap must not skip a screen
    render();
  }

  const stop = whenHidden(() => {
    if (!s || s.phase !== 'look' || s.covered) return;
    s = cover(s);
    render();
  });
  const name = i => s.players[i].name;
  const panel = (...body) => el('div', { class: 'panel' }, ...body);
  const card = (small, big) => el('div', { class: 'wordcard' }, el('small', {}, small), el('b', {}, big));

  // Both kinds of player get the same layout, so a glance across the table gives nothing away.
  function lookScreen() {
    const odd = s.turn === s.odd;
    return panel(say(`For ${name(s.turn)} only`), card(s.pack, odd ? 'Odd one out' : s.word),
      el('p', {}, odd ? 'That’s you! The others all have the same word. Blend in, and try to work it out.' : 'One player doesn’t have this word. Give a clue that proves you do, without giving it away.'),
      button('Hide it', () => commit(pass(s))));
  }

  function cluesScreen() {
    const twice = s.players.length < 6;
    return panel(el('h2', {}, `${name(s.first)} goes first`),
      el('p', {}, 'Put the phone down in the middle of the table.'),
      el('p', {}, `Take turns saying one word about the secret word. Go around the table ${twice ? 'twice' : 'once'}, then talk it over.`),
      card('Kind of word', s.pack),
      button('Ready to vote', () => commit(vote(s))),
      el('button', { class: 'btn', onclick: async () => { if (await ask('Deal a new word?', 'Nobody scores for this one.', 'New word')) commit(nextRound(s)); } }, 'Deal a new word'));
  }

  function voteScreen() {
    return panel(el('h2', {}, 'Who’s the odd one out?'),
      el('p', {}, 'Count to three and all point at once. Then tap whoever got the most votes. If it’s a tie, talk it over and point again.'),
      el('div', { class: 'suspects' }, s.players.map((p, i) => el('button', {
        class: `btn${picked === i ? ' primary' : ''}`, 'data-k': `p${i}`, 'aria-pressed': picked === i, onclick: () => { picked = i; render(); },
      }, p.name))),
      button(picked === undefined ? 'Pick a player' : `It’s ${name(picked)}!`, () => commit(accuse(s, picked)), { disabled: picked === undefined }),
      el('button', { class: 'btn', onclick: async () => { if (await ask('Can’t agree?', 'The odd one out gets away with it.', 'Give up', 'Keep talking')) commit(accuse(s, null)); } }, 'We can’t agree'));
  }

  const guessScreen = () => panel(el('h2', {}, `You caught ${name(s.odd)}!`),
    el('p', {}, `One last chance, ${name(s.odd)}. Say what you think the word was. Get it right and you still win.`),
    card('Kind of word', s.pack), button('Show the word', () => commit(showWord(s))));

  const judgeScreen = () => panel(el('h2', {}, `Did ${name(s.odd)} get it?`), card('The word was', s.word),
    button('Yes', () => commit(judge(s, true))), button('No', () => commit(judge(s, false))));

  function endScreen() {
    const odd = name(s.odd), caught = s.picked === s.odd;
    const story = !caught ? `${s.picked === null ? 'Nobody was picked' : `It wasn’t ${name(s.picked)}`}. ${odd} was the odd one out.` : s.oddWon ? `${odd} was caught, but knew the word.` : `${odd} was caught and didn’t know the word.`;
    return panel(el('h2', {}, s.oddWon ? `${odd} wins!` : `Everyone but ${odd} wins!`), el('p', {}, story), card('The word was', s.word),
      el('ol', { class: 'standings' }, s.players.toSorted((a, b) => b.score - a.score).map(p => el('li', {}, p.name, el('b', {}, p.score)))),
      button('Play again', () => commit(nextRound(s))));
  }

  const screens = { clues: cluesScreen, vote: voteScreen, guess: guessScreen, judge: judgeScreen, end: endScreen };
  function render() {
    if (s.phase !== 'look') redraw(root, screens[s.phase]());
    else if (!s.covered) redraw(root, lookScreen());
    else redraw(root, handOver(name(s.turn), s.turn === 0 && 'You’ll each get a secret look, one at a time. There’s no timer, so take it easy.', () => { play('card'); commit(look(s)); }));
  }

  if (s) render();
  else root.append(seats(3, 10, names => commit(newGame(names)), { bots: false, note: 'Go in the order you’re sitting, so the phone only moves one seat at a time.' }));
  return stop;
}
