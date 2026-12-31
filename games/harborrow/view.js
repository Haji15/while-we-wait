import { el, ask, openDialog, seats } from '../../js/ui.js';
import { cube } from '../../js/dice.js';
import { play } from '../../js/sound.js';
import { computer, seatBots } from '../../js/computer.js';
import { accepts, offerKey } from './bot.js';
import { BOARD, GROUPS, HOUSE_RENT, FERRY_RENT, DOCK_FEE, MAX_HOUSES } from './board.js';
import * as rules from './rules.js';

const COLOURS = ['#1f66c4', '#c43434', '#1f7d46', '#7d3bb3'];
const ICONS = { start: '➜', dock: '⚓\uFE0E', calm: '☀\uFE0E', todock: '⚡\uFE0E', bottle: '✉\uFE0E', tax: 'Dues', ferry: '⛴\uFE0E' };

// Start is top left and play runs clockwise round an 8 by 8 ring.
function gridArea(i) {
  if (i < 7) return [1, i + 1];
  if (i < 14) return [i - 6, 8];
  if (i < 21) return [8, 22 - i];
  return [29 - i, 1];
}

const token = (player, label) => el('span', { class: 'token', style: `--p:${COLOURS[player]}`, 'aria-label': label }, player + 1);

export function mount(root, ctx) {
  let s = ctx.saved, timer, walking = false, left = false, changed = []; // squares a computer just bought, built on or traded
  const bot = computer('harborrow'), level = () => s.phase !== 'over' && s.players[s.turn].bot;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  if (s) {
    render();
    askComputer();
  } else setup();

  function setup() {
    root.append(seats(2, 4, (names, bots) => commit(seatBots(rules.newGame(names), bots))));
  }

  function commit(next, marks = []) {
    if (!next) return;
    changed = marks;
    // Everything the computers did since a person last played, for the next person to read.
    if (s && next.turn !== s.turn) next = { ...next, story: s.players[s.turn].bot ? [...s.story ?? [], ...next.last] : next.last };
    s = next;
    ctx.keep(s, s.phase === 'over');
    render();
    askComputer();
  }

  function askComputer() {
    // Long enough to read what just happened.
    if (level()) bot.ask(s, level(), act, s.news.length ? 1300 + 32 * s.news.join(' ').length : 1100);
  }

  async function act([rule, ...args]) {
    if (rule === 'roll') return rollAndWalk();
    if (rule === 'trade' && !s.players[args[0].to].bot) {
      const [offer] = args, names = list => list.map(i => BOARD[i].name).join(' and '), { name } = s.players[s.turn];
      const yes = await ask(`${s.players[offer.to].name}, do you want to trade?`,
        `${name} wants ${names(offer.get)}. You get ${[names(offer.give), offer.pay > 0 && `$${offer.pay}`].filter(Boolean).join(' and ')}.`, 'Accept', 'Decline');
      if (left) return;
      if (!yes) {
        // It won't make the same offer again.
        const p = s.players[s.turn];
        s = { ...s, players: s.players.with(s.turn, { ...p, refused: [...p.refused ?? [], offerKey(offer)] }) };
        return commit(rules.endTurn(s));
      }
    }
    // Building and mortgaging only go in the log, so show those too.
    const next = rules[rule](s, ...args), added = next.turn === s.turn ? next.log.slice(s.log?.length ?? 0) : [];
    commit(added.length ? { ...next, news: added } : next,
      BOARD.flatMap((_, i) => (['owner', 'houses', 'mortgaged'].some(k => next[k][i] !== s[k][i]) ? [i] : [])));
  }

  // Saves the roll at once, then shows the board as it was while the piece walks to its new square.
  function rollAndWalk() {
    const next = rules.roll(s);
    if (still.matches) return commit(next);
    ctx.save(next);
    s = { ...s, dice: next.dice, news: [] };
    walking = true;
    render();
    play('dice');
    const squares = root.querySelectorAll('.sq'), piece = root.querySelector('.token.walker');
    const pace = Math.min(200, 2400 / next.steps.length), steps = [...next.steps];
    let from = squares[s.players[s.turn].pos];
    const step = () => {
      if (!steps.length) {
        walking = false;
        commit(next);
        root.querySelector('.sq.here').classList.add('landed');
        return;
      }
      const to = squares[steps.shift()];
      from.classList.remove('here');
      to.classList.add('here');
      to.querySelector('.tokens').append(piece);
      from = to;
      play('tap');
      timer = setTimeout(step, steps.length ? pace : 450);
    };
    timer = setTimeout(step, steps.length ? 800 : 1000); // the dice settle first
  }

  function square(q, i) {
    const [row, col] = gridArea(i), owner = s.owner[i], here = s.players.flatMap((p, k) => (p.pos === i && !p.out ? [k] : []));
    const facts = [q.name, q.price && `$${q.price}`, owner !== null && `owned by ${s.players[owner].name}`,
      s.mortgaged[i] && 'mortgaged', s.houses[i] && `${s.houses[i]} houses`, ...here.map(k => `${s.players[k].name} is here`)];
    return el('button', {
      class: `sq${s.mortgaged[i] ? ' mortgaged' : ''}${i === s.players[s.turn].pos ? ' here' : ''}${changed.includes(i) ? ' changed' : ''}`,
      style: `grid-area:${row}/${col};${owner === null ? '' : `--p:${COLOURS[owner]}`}`,
      'aria-label': facts.filter(Boolean).join(', '), onclick: () => showSquare(i),
    },
      q.group && el('span', { class: 'band', style: `background:${GROUPS[q.group].colour}` }, '•'.repeat(s.houses[i])),
      el('span', { class: 'name' }, q.name),
      el('span', { class: q.group ? 'price' : 'icon' }, q.group ? `$${q.price}` : ICONS[q.type]),
      owner !== null && el('span', { class: 'flag' }),
      el('span', { class: 'tokens' }, here.map(k => {
        const piece = token(k);
        if (k === s.turn) piece.classList.add('walker');
        return piece;
      })));
  }

  function actions() {
    const button = (text, next, primary = true) => el('button', { class: `btn${primary ? ' primary' : ''}`, disabled: !next, onclick: next && (() => commit(next())) }, text);
    const p = s.players[s.turn];
    if (level()) return [el('button', { class: 'btn', onclick: () => bot.hurry() }, 'Next')];
    const when = (rule, ...args) => rule(s, ...args) && (() => rule(s, ...args));
    if (s.phase === 'over') return [button('Play again', ctx.restart)];
    if (s.debt) {
      return [button(`Pay $${s.debt.amount}`, when(rules.settle)), el('button', {
        class: 'btn', onclick: async () => {
          if (await ask('Give up?', `${p.name} will lose everything and leave the game.`, 'Go bankrupt', 'Keep playing')) commit(rules.bankrupt(s));
        },
      }, 'Go bankrupt')];
    }
    if (s.phase === 'buy') return [button(`Buy for $${BOARD[p.pos].price}`, when(rules.buy)), button('Don’t buy', when(rules.skip), false)];
    if (s.phase === 'end') return [button('End turn', when(rules.endTurn))];
    return [button(s.doubles ? 'Roll again' : p.dock ? 'Roll for a double' : 'Roll', rollAndWalk),
      p.dock > 0 && button(`Pay $${DOCK_FEE}`, when(rules.leaveDock), false)].filter(Boolean);
  }

  // What the current player has landed on, spelled out because phone squares are too small for names.
  function place() {
    const i = s.players[s.turn].pos, q = BOARD[i], owner = s.owner[i];
    const detail = !q.price ? '' : owner === null ? `For sale, $${q.price}`
      : `${owner === s.turn ? 'Yours' : `Owned by ${s.players[owner].name}`}, ${s.mortgaged[i] ? 'mortgaged' : `rent $${rules.rentFor(s, i)}`}`;
    return el('button', { class: 'place', style: q.group && `--g:${GROUPS[q.group].colour}`, onclick: () => showSquare(i) },
      el('strong', {}, q.name), detail && el('span', {}, detail));
  }

  function middle() {
    const p = s.players[s.turn];
    if (walking) {
      return el('div', { class: 'middle' },
        el('p', { class: 'whose' }, token(s.turn), ` ${p.name}`),
        el('p', { class: 'dice', 'aria-hidden': 'true' }, s.dice.map(n => cube(n, true))),
        el('p', { role: 'status' }, `Rolled ${s.dice[0] + s.dice[1]}`));
    }
    return el('div', { class: 'middle' },
      el('p', { class: 'whose' }, token(s.turn), ` ${p.name}${s.phase === 'over' ? ' wins!' : ''}`),
      s.dice && !s.debt && el('p', { class: 'dice', role: 'img', 'aria-label': `Rolled ${s.dice[0]} and ${s.dice[1]}` }, s.dice.map(n => cube(n))),
      s.dice && !s.debt && s.phase !== 'over' && place(), // a debt needs the room for its instructions
      el('div', { role: 'status' },
        s.news.map(line => el('p', {}, line)),
        !s.news.length && el('p', {}, level() ? 'The computer is playing' : p.dock ? 'Roll a double or pay to leave the Dry Dock.' : 'Your turn. Roll the dice.'),
        s.debt && !level() && el('p', {}, el('strong', {}, `You have $${p.cash} and owe $${s.debt.amount}. `), 'Tap your places to sell houses or mortgage them, or make a trade.')),
      !s.dice && !level() && recap());
  }

  // After computers, leaves out rolls and unsold places so the news that matters fits.
  function recap() {
    const bots = s.players.some(p => p.bot), all = s.story ?? s.last ?? [];
    const lines = bots ? all.filter(line => !/ rolls \d+(, a double)?\.$|It’s for sale\.$/.test(line)) : all;
    return lines.length > 0 && el('div', { class: 'recap' }, el('strong', {}, bots ? 'While you waited' : 'Last turn'), lines.map(line => el('p', {}, line)));
  }

  function playerCard(p, k) {
    const places = rules.owned(s, k);
    return el('section', { class: `who${k === s.turn ? ' now' : ''}${p.out ? ' out' : ''}`, 'aria-label': p.name },
      el('div', { class: 'whoTop' }, token(k), el('strong', {}, p.name), el('span', { class: 'cash' }, p.out ? 'Bankrupt' : `$${p.cash}`),
        k === s.turn && s.phase !== 'over' && !p.bot && el('button', { class: 'btn small', onclick: tradeDialog }, 'Trade')),
      places.length > 0 && el('div', { class: 'chips' }, places.map(i => el('button', {
        class: `chip${s.mortgaged[i] ? ' mortgaged' : ''}`, style: `--g:${BOARD[i].group ? GROUPS[BOARD[i].group].colour : '#5b7482'}`, onclick: () => showSquare(i),
      }, BOARD[i].name + (s.houses[i] ? ` ${'•'.repeat(s.houses[i])}` : '')))));
  }

  function showSquare(i) {
    const q = BOARD[i], { group } = q, owner = s.owner[i], p = s.players[s.turn];
    const line = (label, value) => el('div', { class: 'fact' }, el('span', {}, label), el('strong', {}, value));
    const about = {
      start: 'Collect $150 each time you pass.', calm: 'Nothing happens here. Enjoy the view.',
      dock: 'Just visiting, unless you were sent here. Then roll a double, pay $50, or wait for your third roll.',
      todock: 'Go straight to the Dry Dock.', bottle: 'Open a message for a surprise.', tax: `Pay $${q.amount}.`,
    }[q.type];
    const plain = q.price / 10;
    const facts = about ? [el('p', {}, about)] : [
      line('Price', `$${q.price}`), line('Owner', owner === null ? 'Nobody yet' : s.players[owner].name),
      s.mortgaged[i] && line('Mortgaged', 'No rent'),
      ...(group
        ? [line('Rent', `$${plain}`), line(`Rent with the ${GROUPS[group].name} set`, `$${plain * 2}`),
          ...HOUSE_RENT.slice(1).map((times, n) => line(`Rent with ${n + 1} ${n ? 'houses' : 'house'}`, `$${plain * times}`)),
          line('Each house costs', `$${GROUPS[group].house}`)]
        : FERRY_RENT.map((rent, n) => line(`Rent with ${n + 1} ${n ? 'ferries' : 'ferry'}`, `$${rent}`))),
    ];
    const act = (text, next) => el('button', { class: 'btn', disabled: !next, onclick: () => { dialog.close(); commit(next); showSquare(i); } }, text);
    const manage = owner === s.turn && s.phase !== 'over' && !p.bot && [
      el('div', { class: 'row' },
        group && act(`Build a house, $${GROUPS[group].house}`, rules.build(s, i)),
        group && act(`Sell a house for $${GROUPS[group].house / 2}`, rules.sell(s, i)),
        s.mortgaged[i]
          ? act(`Pay off mortgage, $${rules.redeemCost(i)}`, rules.redeem(s, i))
          : act(`Mortgage for $${rules.mortgageValue(i)}`, rules.mortgage(s, i))),
      el('p', { class: 'muted hint' }, `${p.name} has $${p.cash}. `
        + (group ? `Own every ${GROUPS[group].name} place to build, up to ${MAX_HOUSES} houses each, spread evenly.` : '')),
    ];
    const dialog = openDialog(q.name, facts, manage,
      el('div', { class: 'row end' }, el('button', { class: 'btn primary', onclick: () => dialog.close() }, 'Close')));
  }

  function tradeDialog() {
    const others = s.players.map((_, k) => k).filter(k => k !== s.turn && !s.players[k].out);
    const who = el('select', { class: 'field', 'aria-label': 'Trade with', onchange: () => fill() }, others.map(k => el('option', { value: k }, s.players[k].name)));
    const sides = el('div', { class: 'sides' }), error = el('p', { class: 'hint', role: 'alert' });
    const side = (k, title) => el('fieldset', { 'data-side': k }, el('legend', {}, title),
      rules.owned(s, k).filter(i => rules.canTrade(s, i)).map(i => el('label', { class: 'pick' },
        el('input', { type: 'checkbox', value: i }), el('span', { class: 'dot', style: `--g:${BOARD[i].group ? GROUPS[BOARD[i].group].colour : '#5b7482'}` }),
        BOARD[i].name + (s.mortgaged[i] ? ' (mortgaged)' : ''))),
      el('label', { class: 'pick' }, '$', el('input', { class: 'field', type: 'number', inputmode: 'numeric', min: 0, max: s.players[k].cash, placeholder: '0', 'aria-label': `Cash from ${s.players[k].name}` }),
        el('span', { class: 'muted' }, `of $${s.players[k].cash}`)));
    const fill = () => sides.replaceChildren(side(s.turn, `${s.players[s.turn].name} gives`), side(Number(who.value), `${s.players[who.value].name} gives`));
    const read = k => {
      const box = sides.querySelector(`[data-side="${k}"]`);
      return { places: [...box.querySelectorAll(':checked')].map(input => Number(input.value)), cash: Number(box.querySelector('[type=number]').value) };
    };
    const list = ({ places, cash }) => [...places.map(i => BOARD[i].name), cash > 0 && `$${cash}`].filter(Boolean).join(', ') || 'nothing';
    const dialog = openDialog('Make a trade', who, sides,
      el('p', { class: 'muted hint' }, 'Sell the houses in a color set before trading any of it.'), error,
      el('div', { class: 'row end' },
        el('button', { class: 'btn', onclick: () => dialog.close() }, 'Cancel'),
        el('button', {
          class: 'btn primary', onclick: async () => {
            const to = Number(who.value), mine = read(s.turn), theirs = read(to);
            const deal = { to, give: mine.places, get: theirs.places, pay: mine.cash, ask: theirs.cash }, next = rules.trade(s, deal);
            if (!next) {
              error.textContent = 'That offer won’t work. Pick at least one place, and only whole dollars each player has.';
              return;
            }
            const them = s.players[to];
            if (them.bot) {
              if (!accepts(s, deal, them.bot)) {
                error.textContent = `${them.name} says no. Try offering more.`;
                return;
              }
              dialog.close();
              return commit(next);
            }
            const yes = await ask(`${s.players[to].name}, do you accept?`, `You give ${list(theirs)}. You get ${list(mine)}.`, 'Accept', 'Decline');
            if (!yes) return;
            dialog.close();
            commit(next);
          },
        }, 'Offer')));
    fill();
  }

  function render() {
    const bar = el('div', { class: 'bar', inert: true }, walking ? [] : actions());
    root.replaceChildren(el('div', { class: 'harbor', inert: walking },
      el('div', { class: 'table' }, el('div', { class: 'ring' }, BOARD.map(square), middle()), bar),
      el('div', { class: 'people' }, s.players.map(playerCard))));
    // A double tap must not roll and then buy, so new buttons wait a moment.
    clearTimeout(timer);
    if (walking) return;
    timer = setTimeout(() => {
      bar.inert = false;
      if (document.activeElement === document.body) bar.querySelector('button:enabled')?.focus({ preventScroll: true, focusVisible: false });
    }, 350);
  }

  return () => {
    left = true;
    clearTimeout(timer);
    bot.stop();
  };
}
