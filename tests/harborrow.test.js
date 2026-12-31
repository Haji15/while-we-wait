import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARD, GROUPS, BOTTLES, DOCK, START_CASH } from '../games/harborrow/board.js';
import * as R from '../games/harborrow/rules.js';
import { seeded } from './helpers.js';

const at = name => BOARD.findIndex(q => q.name === name);
const dice = (...values) => () => (values.shift() - 0.5) / 6;
const fresh = (n = 2) => R.newGame(['Ann', 'Bo', 'Cy', 'Di'].slice(0, n), seeded(1));
function give(s, player, ...names) {
  const next = structuredClone(s);
  for (const name of names) next.owner[at(name)] = player;
  return next;
}
const withPlayer = (s, i, over) => ({ ...s, players: s.players.with(i, { ...s.players[i], ...over }) });
const topCard = (s, match) => {
  const id = BOTTLES.findIndex(c => c.text.includes(match));
  return { ...s, deck: [id, ...s.deck.filter(d => d !== id)] };
};

test('the board has 28 squares, and every card target exists', () => {
  assert.equal(BOARD.length, 28);
  assert.equal(at('East Ferry'), BOTTLES.find(c => c.text.includes('East Ferry')).to);
  assert.equal(at('Admiral’s Point'), BOTTLES.find(c => c.text.includes('Admiral')).to);
  for (const g of Object.keys(GROUPS)) assert.ok(BOARD.filter(q => q.group === g).length >= 2);
});

test('landing on a free place offers it, and buying takes the price', () => {
  let s = R.roll(fresh(), dice(1, 4));
  assert.equal(s.phase, 'buy');
  s = R.buy(s);
  assert.deepEqual([s.owner[5], s.players[0].cash, s.phase], [0, START_CASH - 100, 'end']);
  assert.equal(R.endTurn(s).turn, 1);
  assert.equal(R.roll(s), null);
});

test('passing Start pays, and a double rolls again', () => {
  const s = R.roll(withPlayer(give(fresh(), 0, 'Rope Walk'), 0, { pos: 26 }), dice(4, 4));
  assert.deepEqual([s.players[0].pos, s.players[0].cash, s.phase], [6, START_CASH + 150, 'roll']);
});

test('three doubles lead to the dock', () => {
  const s = R.roll({ ...fresh(), doubles: 2 }, dice(2, 2));
  assert.deepEqual([s.players[0].pos, s.players[0].dock, s.phase, s.players[0].cash], [DOCK, 1, 'end', START_CASH]);
});

test('leaving the dock: a double, the fee, or the third try', () => {
  const docked = n => withPlayer(fresh(), 0, { pos: DOCK, dock: n });
  assert.equal(R.roll(docked(1), dice(1, 2)).players[0].dock, 2);
  const free = R.roll(docked(1), dice(1, 1));
  assert.deepEqual([free.players[0].pos, free.players[0].dock, R.skip(free).phase], [DOCK + 2, 0, 'end']);
  assert.equal(R.roll(docked(3), dice(1, 3)).players[0].pos, DOCK + 4); // DOCK + 3 is a bottle
  assert.equal(R.leaveDock(docked(1)).players[0].cash, START_CASH - 50);
  assert.equal(R.leaveDock(fresh()), null);
});

test('rent: plain, full set, houses, ferries and mortgaged', () => {
  const i = at('Gull Lane');
  let s = give(fresh(), 1, 'Gull Lane');
  assert.equal(R.rentFor(s, i), 6);
  s = give(s, 1, 'Crab Alley');
  assert.equal(R.rentFor(s, i), 12);
  assert.equal(R.rentFor({ ...s, houses: s.houses.with(i, 1) }, i), 24);
  assert.equal(R.rentFor({ ...s, mortgaged: s.mortgaged.with(i, true) }, i), 0);
  assert.equal(R.rentFor(give(s, 1, 'East Ferry', 'West Ferry'), at('East Ferry')), 70);
  const paid = R.roll(give(fresh(), 1, 'Net Street'), dice(1, 4));
  assert.deepEqual(paid.players.map(p => p.cash), [START_CASH - 10, START_CASH + 10]);
});

test('houses need the full set and go up and down evenly', () => {
  const [a, b] = [at('Gull Lane'), at('Crab Alley')];
  assert.equal(R.build(give(fresh(), 0, 'Gull Lane'), a), null);
  let s = R.build(give(fresh(), 0, 'Gull Lane', 'Crab Alley'), a);
  assert.equal(R.build(s, a), null);
  assert.equal(R.mortgage(s, b), null);
  assert.equal(R.canTrade(s, b), false);
  s = R.build(R.build(s, b), a);
  assert.equal(R.sell(s, b), null);
  assert.equal(R.sell(s, a).players[0].cash, START_CASH - 150 + 25);
});

test('mortgages pay half and cost a tenth more to redeem', () => {
  const i = at('Net Street');
  const s = R.mortgage(give(fresh(), 0, 'Net Street'), i);
  assert.equal(s.players[0].cash, START_CASH + 50);
  assert.equal(R.redeem(s, i).players[0].cash, START_CASH - 5);
});

test('a debt blocks the turn until it is raised and settled', () => {
  let s = withPlayer(give(fresh(), 1, 'Net Street'), 0, { cash: 4 });
  s = R.roll(give(s, 0, 'Gull Lane'), dice(1, 4));
  assert.deepEqual(s.debt, { amount: 10, to: 1 });
  assert.equal(R.endTurn(s), null);
  assert.equal(R.settle(s), null);
  s = R.settle(R.mortgage(s, at('Gull Lane')));
  assert.deepEqual([s.debt, s.players[0].cash, s.players[1].cash], [null, 24, START_CASH + 10]);
  assert.ok(R.endTurn(s));
});

test('bankruptcy hands everything over, and the last player wins', () => {
  let s = give(withPlayer(fresh(3), 0, { cash: 4 }), 1, 'Net Street');
  s = R.bankrupt(R.roll(give(s, 0, 'Gull Lane'), dice(1, 4)));
  assert.deepEqual([s.owner[at('Gull Lane')], s.players[1].cash, s.turn, s.phase], [1, START_CASH + 4, 1, 'roll']);
  const two = R.bankrupt(R.roll(give(withPlayer(fresh(), 0, { cash: 4 }), 1, 'Net Street'), dice(1, 4)));
  assert.deepEqual([two.phase, two.turn], ['over', 1]);
});

test('going broke to the bank puts places back on sale', () => {
  let s = give(withPlayer(fresh(), 0, { cash: 0, pos: 20 }), 0, 'Gull Lane');
  s = R.bankrupt(R.roll({ ...s, mortgaged: s.mortgaged.with(1, true) }, dice(1, 2)));
  assert.deepEqual([s.owner[1], s.mortgaged[1]], [null, false]);
});

test('trades swap places and cash, and reject bad offers', () => {
  const s = give(give(fresh(), 0, 'Gull Lane'), 1, 'Net Street');
  const offer = { to: 1, give: [at('Gull Lane')], get: [at('Net Street')], pay: 40, ask: 0 };
  const done = R.trade(s, offer);
  assert.deepEqual([done.owner[1], done.owner[5], ...done.players.map(p => p.cash)], [1, 0, START_CASH - 40, START_CASH + 40]);
  for (const bad of [{ pay: START_CASH + 1 }, { pay: -5 }, { pay: 1.5 }, { pay: NaN }, { ask: START_CASH + 1 }, { to: 0 }, { get: [9] }, { give: [], get: [] }]) {
    assert.equal(R.trade(s, { ...offer, ...bad }), null, JSON.stringify(bad));
  }
});

test('cards: back 3 from the first bottle wraps without paying', () => {
  const s = R.roll(topCard(fresh(), 'drags you back'), () => 0);
  assert.deepEqual([s.players[0].pos, s.players[0].cash, s.phase], [27, START_CASH, 'buy']);
});

test('cards: the dock card ends the turn even after a double', () => {
  const s = R.roll(topCard(fresh(), 'leaking'), () => 0);
  assert.deepEqual([s.players[0].pos, s.phase], [DOCK, 'end']);
});

test('a roll lists every square the piece crosses, in order', () => {
  assert.deepEqual(R.roll(withPlayer(fresh(), 0, { pos: 24 }), dice(1, 4)).steps, [25, 26, 27, 0, 1]);
  const back = R.roll(topCard(withPlayer(fresh(), 0, { pos: 7 }), 'drags you back'), dice(1, 2));
  assert.deepEqual(back.steps, [8, 9, 10, 9, 8, 7]);
  assert.deepEqual(R.roll({ ...fresh(), doubles: 2 }, dice(2, 2)).steps, [DOCK]);
  assert.deepEqual(R.roll(withPlayer(fresh(), 0, { pos: DOCK, dock: 1 }), dice(1, 2)).steps, []);
});

test('the next player can read what happened last turn', () => {
  const s = R.endTurn(R.buy(R.roll(fresh(), dice(1, 4))));
  assert.deepEqual(s.last, ['Ann rolls 5.', 'Ann lands on Net Street. It’s for sale.', 'Ann buys Net Street for $100.']);
  assert.deepEqual([s.news, s.log], [[], []]);
});

test('builds, sales, mortgages and trades say exactly what happened', () => {
  let s = { ...fresh(), owner: fresh().owner.with(1, 0).with(3, 0).with(5, 1) };
  s = R.redeem(R.mortgage(R.sell(R.build(s, 1), 1), 1), 1);
  s = R.trade(s, { to: 1, give: [1], get: [5], pay: 20, ask: 0 });
  assert.deepEqual(s.log, ['Ann builds a house on Gull Lane.', 'Ann sells a house on Gull Lane.', 'Ann mortgages Gull Lane.',
    'Ann pays off the mortgage on Gull Lane.', `Ann gives ${s.players[1].name} Gull Lane and $20 for Net Street.`]);
});

test('a save from before recaps existed still plays', () => {
  const { log, last, steps, ...old } = fresh();
  const s = R.endTurn(R.buy(R.roll(old, dice(1, 4))));
  assert.equal(s.last.length, 3);
});
