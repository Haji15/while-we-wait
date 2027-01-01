import test from 'node:test';
import assert from 'node:assert/strict';
import { hit } from '../js/count.js';
import { SITE } from '../js/share.js';

const sent = (...args) => Object.fromEntries(new URL(hit(...args)).searchParams);

test('a visit to the live site is counted once, whatever it opens on', () => {
  assert.ok(hit(SITE).startsWith('https://waitinggames.goatcounter.com/count?'));
  assert.deepEqual(sent(SITE), { p: '/', t: 'While We Wait' });
  assert.deepEqual(sent(`${SITE}?from=a-friend#/chess`), { p: '/', t: 'While We Wait' });
});

test('opening a game is counted under its name', () => {
  assert.deepEqual(sent(`${SITE}#/liarsdice`, { id: 'liarsdice', name: 'Liar’s Dice' }), { p: 'open-liarsdice', t: 'Liar’s Dice', e: 'true' });
});

test('previews and copies of the site are not counted', () => {
  for (const address of ['http://localhost:8123/', 'http://127.0.0.1:8123/#/chess', 'http://192.168.1.5:8123/', 'file:///C:/while-we-wait/index.html', 'https://example.com/while-we-wait/']) {
    assert.equal(hit(address), undefined, address);
  }
});
