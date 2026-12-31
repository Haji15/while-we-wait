import { el, button, say, redraw } from '../../js/ui.js';
import { play } from '../../js/sound.js';
import { cardFace, suitIcon, redrawCards } from '../../js/cardview.js';
import { FULL, newGame, value, kind, canUse, harm, face, canRun, run, monstersLeft } from './rules.js';

const NAMES = { monster: 'Monster', weapon: 'Weapon', potion: 'Potion' };

export function mount(root, ctx) {
  let s = ctx.saved ?? newGame(), picked = null; // the place in the room that is picked
  const fill = el('i'), count = el('span'), left = el('span', { class: 'muted' }), news = say(''), board = el('div', { class: 'dungeon' }), bar = el('div', { class: 'bar' });
  root.append(el('div', { class: 'vitals' }, el('div', { class: 'health' }, fill, el('strong', {}, suitIcon(1), count)), left), news, board, bar);

  function commit(next, sound) {
    if (!next) return;
    s = next;
    picked = null;
    ctx.keep(s, s.score !== null);
    play(sound);
    render();
  }

  // What can be done with a card, best first.
  function choices(i) {
    const card = s.room[i], what = kind(card);
    if (what === 'weapon') return [{ text: s.weapon === null ? `Take the ${value(card)} weapon` : `Swap your ${value(s.weapon)} for this ${value(card)}`, go: () => commit(face(s, i), 'shing') }];
    if (what === 'potion') return [{ text: s.drank ? 'Throw it away (one potion a room)' : `Drink it, +${Math.min(value(card), FULL - s.health)} health`, go: () => commit(face(s, i), s.drank ? 'card' : 'glug') }];
    return [...(canUse(s, card) ? [true] : []), false].map(armed => {
      const lost = harm(card, armed ? s.weapon : null), fatal = lost >= s.health;
      return { text: `${armed ? `Use your ${value(s.weapon)}` : 'Bare hands'}, ${fatal ? 'and die' : lost ? `−${lost} health` : 'no harm'}`, fatal, go: () => commit(face(s, i, armed), 'wood') };
    });
  }

  function tap(i) {
    if (picked !== i) {
      picked = i;
      return render();
    }
    const [first] = choices(i);
    if (!first.fatal) first.go(); // a double tap never ends the game
  }

  function render() {
    if (s.score !== null) {
      const won = s.health > 0, beasts = monstersLeft(s).length;
      return root.replaceChildren(el('div', { class: 'panel' }, el('h2', {}, won ? 'You made it out!' : 'The dungeon got you'),
        el('p', {}, won ? 'You faced every card in the deck.' : beasts ? `${beasts} ${beasts === 1 ? 'monster was' : 'monsters were'} still down there.` : 'It was the very last monster, too.'),
        el('p', { class: 'final' }, `Score ${String(s.score).replace('-', '−')}`), button('Go back in', ctx.restart)));
    }
    fill.style.width = `${s.health / FULL * 100}%`;
    fill.classList.toggle('low', s.health <= 6);
    count.textContent = `${s.health} of ${FULL} health`;
    left.textContent = `${s.deck.length} ${s.deck.length === 1 ? 'card' : 'cards'} left`;
    news.textContent = s.news || 'Tap a card to face it';
    redrawCards(board, () => redraw(board,
      s.room.map((card, i) => el('div', { class: 'spot' }, el('div', { class: `pile${picked === i ? ' picked' : ''}` }, card !== null && cardFace(card, { onclick: () => tap(i), 'aria-pressed': String(picked === i) })),
        el('span', {}, card === null ? '' : `${NAMES[kind(card)]} ${value(card)}`))),
      el('div', { class: 'armed' }, el('div', { class: 'pile' }, el('span', { class: 'ghost', 'aria-hidden': 'true' }, suitIcon(3)),
        [...(s.weapon === null ? [] : [s.weapon]), ...s.slain].map((card, k) => cardFace(card, { disabled: true, style: `left:calc(var(--cw) * ${k * Math.min(0.36, 2.9 / (s.slain.length || 1))})` }))),
      el('span', {}, s.weapon === null ? 'No weapon yet' : s.slain.length ? `Your ${value(s.weapon)} only works below ${value(s.slain.at(-1))} now` : `Your ${value(s.weapon)} works on any monster`))), null);
    bar.replaceChildren(...(picked !== null ? choices(picked).map(({ text, go, fatal }, i) => button(text, go, { class: `btn${fatal ? ' danger' : i ? '' : ' primary'}` }))
      : [el('button', { class: 'btn', disabled: !canRun(s), onclick: () => commit(run(s), 'card') }, 'Run from this room'), s.ran && !s.faced && el('span', { class: 'muted' }, 'You can’t run twice in a row')].filter(Boolean)));
  }

  render();
}
