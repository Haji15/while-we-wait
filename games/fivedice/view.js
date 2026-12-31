import { el, button, say, redraw, seats, pauseTaps } from '../../js/ui.js';
import { cube } from '../../js/dice.js';
import { play } from '../../js/sound.js';
import { computer, seatBots } from '../../js/computer.js';
import { UPPER, LOWER, BONUS, BONUS_AT, newGame, roll, hold, score, totals } from './rules.js';

export function mount(root, ctx) {
  let s = ctx.saved, timer, told = ''; // told says what the last player scored
  const bot = computer('fivedice'), level = () => !s.winners && s.players[s.turn].bot;
  const askComputer = () => level() && bot.ask(s, level(), act, 800);

  function commit(next, rolled = null) {
    if (!next) return;
    s = next;
    ctx.keep(s, Boolean(s.winners));
    render(rolled);
    askComputer();
  }

  function throwDice() {
    commit(roll(s), s.held.map(held => !held));
    play('dice');
  }

  function pickRow(id) {
    const { name } = s.players[s.turn], row = [...UPPER, ...LOWER].find(r => r.id === id);
    told = `${name} scored ${row.score(s.dice)} for ${row.name}. `;
    commit(score(s, id));
  }

  function act(choice) {
    if (choice.score) return pickRow(choice.score);
    if (choice.roll) return throwDice();
    s = { ...s, held: choice.hold };
    render(); // shows what it keeps before it rolls again
    timer = setTimeout(throwDice, 700);
  }

  function result() {
    const best = totals(s.players[s.winners[0]]).total;
    if (s.players.length === 1) return `Finished with ${best} points`;
    return `${s.winners.map(i => s.players[i].name).join(' and ')} ${s.winners.length > 1 ? 'tie' : 'wins'} with ${best}!`;
  }

  // rolled marks the dice that should tumble.
  function render(rolled = null) {
    const over = Boolean(s.winners), player = s.players[s.turn], { top } = totals(player);
    const row = ({ id, name, score: points }) => {
      const used = id in player.card;
      return el('button', { class: `scorerow${used ? ' used' : ''}`, 'data-k': id, disabled: over || used || !s.dice || Boolean(level()), onclick: () => pickRow(id), 'aria-label': `${name}, ${used ? `scored ${player.card[id]}` : s.dice ? `would score ${points(s.dice)}` : 'open'}` },
        el('span', {}, name), el('b', {}, used ? player.card[id] : s.dice ? points(s.dice) : ''));
    };
    const all = s.held.every(Boolean);
    redraw(root,
      s.players.length > 1 && el('p', { class: 'score' }, s.players.map((p, i) => el('span', { class: i === s.turn && !over ? 'turn' : '' }, `${p.name} ${totals(p).total}`))),
      say(over ? result() : `${told}${player.name}${level() ? ' is playing' : s.dice ? s.rolls ? ': keep dice, then roll or score' : ': pick a row to score' : ': roll the dice'}`),
      !over && el('div', { class: `dicerow tray${s.dice ? '' : ' waiting'}` }, s.held.map((held, i) => el('button', {
        class: `bigdie${held ? ' held' : ''}`, 'data-k': `d${i}`, 'aria-pressed': held, disabled: !s.dice || !s.rolls || Boolean(level()), onclick: () => commit(hold(s, i)), 'aria-label': s.dice ? `Die ${i + 1}, ${s.dice[i]}${held ? ', kept' : ''}` : `Die ${i + 1}`,
      }, cube(s.dice ? s.dice[i] : i + 1, rolled?.[i])))),
      el('div', { class: 'bar' }, over ? button('Play again', ctx.restart)
        : !level() && button(s.dice ? `Roll again (${s.rolls} left)` : 'Roll', () => { told = ''; throwDice(); pauseTaps(root, 700); }, { 'data-k': 'roll', disabled: !s.rolls || all })),
      !over && el('div', { class: `scorecard${rolled ? ' fresh' : ''}` },
        el('div', {}, UPPER.map(row), el('p', { class: 'muted bonus' }, `Bonus ${BONUS} at ${BONUS_AT}. You have ${top}.`)),
        el('div', {}, LOWER.map(row))));
  }

  if (s) {
    render();
    askComputer();
  }
  else root.append(seats(1, 6, (names, bots) => commit(seatBots(newGame(names), bots))));
  return () => {
    clearTimeout(timer);
    bot.stop();
  };
}
