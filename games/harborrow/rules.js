import {
  BOARD, GROUPS, BOTTLES, DOCK, START_CASH, START_PAY, DOCK_FEE, MAX_HOUSES, HOUSE_RENT, FERRY_RENT,
} from './board.js';
import { shuffled } from '../../js/shuffled.js';

// phase: 'roll' -> 'buy' (when an unowned place is on offer) -> 'end' -> next player.
// A debt can sit on top of any phase and blocks it until settled or bankrupt.
// Only the current player can ever owe money, so one debt is enough.
export function newGame(names, rng = Math.random) {
  const deck = shuffled(BOTTLES.map((_, i) => i), rng);
  return {
    players: names.map(name => ({ name, cash: START_CASH, pos: 0, dock: 0, out: false })),
    owner: BOARD.map(() => null), houses: BOARD.map(() => 0), mortgaged: BOARD.map(() => false),
    turn: 0, phase: 'roll', dice: null, doubles: 0, debt: null, deck,
    news: [], log: [], last: [], steps: [], // latest message, this turn so far, the turn before, squares just crossed
  };
}

const clone = s => structuredClone(s);
const me = s => s.players[s.turn];
// Saves from before recaps existed have no log.
const note = (s, text) => { (s.log ??= []).push(text); };
const tell = (s, text) => {
  s.news.push(text);
  note(s, text);
};
const say = (s, text) => {
  s.news = [];
  tell(s, text);
};

export const mortgageValue = i => BOARD[i].price / 2;
export const redeemCost = i => Math.round(BOARD[i].price * 0.55);
const members = group => BOARD.flatMap((q, i) => (q.group === group ? [i] : []));
export const hasSet = (s, player, group) => members(group).every(i => s.owner[i] === player);
export const owned = (s, player) => BOARD.flatMap((_, i) => (s.owner[i] === player ? [i] : []));

export function rentFor(s, i) {
  const q = BOARD[i], owner = s.owner[i];
  if (owner === null || s.mortgaged[i]) return 0;
  if (q.type === 'ferry') return FERRY_RENT[owned(s, owner).filter(k => BOARD[k].type === 'ferry').length - 1];
  const plain = Math.round(q.price / 10);
  return s.houses[i] ? plain * HOUSE_RENT[s.houses[i]] : plain * (hasSet(s, owner, q.group) ? 2 : 1);
}

function pay(s, amount, to = null) {
  if (amount <= 0) return;
  if (me(s).cash < amount) {
    s.debt = { amount, to };
    return;
  }
  me(s).cash -= amount;
  if (to !== null) s.players[to].cash += amount;
}

function dock(s) {
  Object.assign(me(s), { pos: DOCK, dock: 1 });
  s.steps.push(DOCK);
  s.doubles = 0;
  s.phase = 'end';
}

function advance(s, to) {
  for (let at = me(s).pos; at !== to;) {
    at = (at + 1) % BOARD.length;
    s.steps.push(at);
  }
  if (to < me(s).pos) {
    me(s).cash += START_PAY;
    tell(s, `${me(s).name} passes Start and collects $${START_PAY}.`);
  }
  me(s).pos = to;
}

function land(s) {
  const i = me(s).pos, q = BOARD[i], { name } = me(s);
  s.phase = s.doubles ? 'roll' : 'end';
  if (q.type === 'todock') {
    tell(s, `Storm damage! ${name} goes to the Dry Dock.`);
    dock(s);
  } else if (q.type === 'tax') {
    tell(s, `${name} owes $${q.amount} in harbor dues.`);
    pay(s, q.amount);
  } else if (q.type === 'bottle') {
    openBottle(s);
  } else if (q.price && s.owner[i] === null) {
    tell(s, `${name} lands on ${q.name}. It’s for sale.`);
    s.phase = 'buy';
  } else if (q.price && s.owner[i] !== s.turn) {
    const rent = rentFor(s, i), owner = s.players[s.owner[i]].name;
    tell(s, rent ? `${name} lands on ${q.name} and owes ${owner} $${rent}.` : `${name} lands on ${q.name}. It’s mortgaged, so no rent.`);
    pay(s, rent, s.owner[i]);
  } else {
    tell(s, `${name} lands on ${q.name}.`);
  }
}

function openBottle(s) {
  const id = s.deck.shift(), card = BOTTLES[id];
  s.deck.push(id);
  tell(s, `Message in a bottle: ${card.text}`);
  if (card.cash > 0) me(s).cash += card.cash;
  else if (card.cash) pay(s, -card.cash);
  else if (card.perHouse) pay(s, card.perHouse * owned(s, s.turn).reduce((sum, i) => sum + s.houses[i], 0));
  else if (card.dock) dock(s);
  else {
    for (let n = 0; n < (card.back ?? 0); n++) {
      me(s).pos = (me(s).pos + BOARD.length - 1) % BOARD.length; // drifting back over Start pays nothing
      s.steps.push(me(s).pos);
    }
    if (card.to !== undefined) advance(s, card.to);
    land(s);
  }
}

export function roll(state, rng = Math.random) {
  if (state.phase !== 'roll' || state.debt) return null;
  const s = clone(state), p = me(s);
  const dice = [1, 2].map(() => 1 + Math.floor(rng() * 6));
  const double = dice[0] === dice[1];
  s.dice = dice;
  s.news = [];
  s.steps = [];
  note(s, `${p.name} rolls ${dice[0] + dice[1]}${double ? ', a double' : ''}.`);
  if (p.dock) {
    if (!double && p.dock < 3) {
      p.dock += 1;
      s.phase = 'end';
      tell(s, `No double, so ${p.name} stays in the Dry Dock.`);
      return s;
    }
    tell(s, double ? `A double! ${p.name} leaves the Dry Dock.` : `Repairs are done. ${p.name} leaves the Dry Dock.`);
    p.dock = 0;
  } else {
    s.doubles = double ? s.doubles + 1 : 0;
    if (s.doubles === 3) {
      tell(s, `Three doubles in a row! ${p.name} goes to the Dry Dock.`);
      dock(s);
      return s;
    }
  }
  advance(s, (p.pos + dice[0] + dice[1]) % BOARD.length);
  land(s);
  return s;
}

export function leaveDock(state) {
  if (state.phase !== 'roll' || state.debt || !me(state).dock || me(state).cash < DOCK_FEE) return null;
  const s = clone(state);
  me(s).cash -= DOCK_FEE;
  me(s).dock = 0;
  say(s, `${me(s).name} pays $${DOCK_FEE} to leave the Dry Dock.`);
  return s;
}

export function buy(state) {
  const i = me(state).pos;
  if (state.phase !== 'buy' || state.debt || me(state).cash < BOARD[i].price) return null;
  const s = clone(state);
  me(s).cash -= BOARD[i].price;
  s.owner[i] = s.turn;
  say(s, `${me(s).name} buys ${BOARD[i].name} for $${BOARD[i].price}.`);
  s.phase = s.doubles ? 'roll' : 'end';
  return s;
}

export function skip(state) {
  if (state.phase !== 'buy' || state.debt) return null;
  const s = clone(state);
  say(s, `${me(s).name} leaves ${BOARD[me(s).pos].name} for someone else.`);
  s.phase = s.doubles ? 'roll' : 'end';
  return s;
}

const mine = (s, i) => s.phase !== 'over' && s.owner[i] === s.turn;

// Houses go up and come down evenly across a colour set.
export function build(state, i) {
  const { group } = BOARD[i];
  if (!mine(state, i) || state.debt || !group || !hasSet(state, state.turn, group)) return null;
  const set = members(group), cost = GROUPS[group].house;
  if (set.some(k => state.mortgaged[k] || state.houses[k] < state.houses[i])) return null;
  if (state.houses[i] >= MAX_HOUSES || me(state).cash < cost) return null;
  const s = clone(state);
  me(s).cash -= cost;
  s.houses[i] += 1;
  note(s, `${me(s).name} builds a house on ${BOARD[i].name}.`);
  return s;
}

export function sell(state, i) {
  if (!mine(state, i) || !state.houses[i]) return null;
  if (members(BOARD[i].group).some(k => state.houses[k] > state.houses[i])) return null;
  const s = clone(state);
  s.houses[i] -= 1;
  me(s).cash += GROUPS[BOARD[i].group].house / 2;
  note(s, `${me(s).name} sells a house on ${BOARD[i].name}.`);
  return s;
}

const hasHouses = (s, i) => Boolean(BOARD[i].group) && members(BOARD[i].group).some(k => s.houses[k]);

export function mortgage(state, i) {
  if (!mine(state, i) || state.mortgaged[i] || hasHouses(state, i)) return null;
  const s = clone(state);
  s.mortgaged[i] = true;
  me(s).cash += mortgageValue(i);
  note(s, `${me(s).name} mortgages ${BOARD[i].name}.`);
  return s;
}

export function redeem(state, i) {
  if (!mine(state, i) || state.debt || !state.mortgaged[i] || me(state).cash < redeemCost(i)) return null;
  const s = clone(state);
  me(s).cash -= redeemCost(i);
  s.mortgaged[i] = false;
  note(s, `${me(s).name} pays off the mortgage on ${BOARD[i].name}.`);
  return s;
}

export const canTrade = (s, i) => s.owner[i] !== null && !hasHouses(s, i);

// offer: { to, give: [squares], get: [squares], pay, ask }, where pay and ask are whole dollars.
export function trade(state, { to, give, get, pay: paid, ask }) {
  const them = state.players[to];
  if (state.phase === 'over' || to === state.turn || !them || them.out) return null;
  if (![paid, ask].every(n => Number.isInteger(n) && n >= 0) || paid > me(state).cash || ask > them.cash) return null;
  if (!give.length && !get.length) return null;
  if (!give.every(i => state.owner[i] === state.turn && canTrade(state, i))) return null;
  if (!get.every(i => state.owner[i] === to && canTrade(state, i))) return null;
  const s = clone(state);
  for (const i of give) s.owner[i] = to;
  for (const i of get) s.owner[i] = s.turn;
  me(s).cash += ask - paid;
  s.players[to].cash += paid - ask;
  const list = (places, cash) => [...places.map(i => BOARD[i].name), cash > 0 && `$${cash}`].filter(Boolean).join(' and ') || 'nothing';
  say(s, `${me(s).name} gives ${s.players[to].name} ${list(give, paid)} for ${list(get, ask)}.`);
  return s;
}

export function settle(state) {
  if (!state.debt || me(state).cash < state.debt.amount) return null;
  const s = clone(state), { amount, to } = s.debt;
  s.debt = null;
  pay(s, amount, to);
  say(s, `${me(s).name} pays the $${amount}.`);
  return s;
}

// Everything goes to whoever is owed. If that is the bank, places go back on sale.
export function bankrupt(state) {
  if (!state.debt) return null;
  const s = clone(state), { to } = s.debt, p = me(s);
  for (const i of owned(s, s.turn)) {
    if (s.houses[i]) p.cash += s.houses[i] * GROUPS[BOARD[i].group].house / 2;
    s.houses[i] = 0;
    s.owner[i] = to;
    if (to === null) s.mortgaged[i] = false;
  }
  if (to !== null) s.players[to].cash += p.cash;
  Object.assign(p, { cash: 0, out: true, dock: 0 });
  s.debt = null;
  say(s, `${p.name} is bankrupt.`);
  nextPlayer(s);
  if (s.players.filter(q => !q.out).length === 1) {
    s.phase = 'over';
    tell(s, `${me(s).name} wins!`);
  }
  return s;
}

function nextPlayer(s) {
  do s.turn = (s.turn + 1) % s.players.length; while (me(s).out);
  Object.assign(s, { phase: 'roll', dice: null, doubles: 0, news: [], last: s.log ?? [], log: [], steps: [] });
}

export function endTurn(state) {
  if (state.phase !== 'end' || state.debt) return null;
  const s = clone(state);
  nextPlayer(s);
  return s;
}
