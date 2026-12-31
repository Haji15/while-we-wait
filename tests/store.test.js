import test from 'node:test';
import assert from 'node:assert/strict';
import { load, save, clear } from '../js/store.js';

function fakeStorage(overrides = {}) {
  const data = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: k => data.get(k) ?? null,
      setItem: (k, v) => data.set(k, v),
      removeItem: k => data.delete(k),
      ...overrides,
    },
  });
  return data;
}

test('a saved game comes back, and clearing removes it', () => {
  fakeStorage();
  assert.equal(load('x'), null);
  assert.equal(save('x', { a: [1] }), true);
  assert.deepEqual(load('x'), { a: [1] });
  clear('x');
  assert.equal(load('x'), null);
});

test('a corrupt save loads as nothing', () => {
  fakeStorage().set('while-we-wait:x', '{broken');
  assert.equal(load('x'), null);
});

test('blocked storage is reported, not thrown', () => {
  const blocked = () => { throw new Error('blocked'); };
  fakeStorage({ getItem: blocked, setItem: blocked, removeItem: blocked });
  assert.equal(load('x'), null);
  assert.equal(save('x', {}), false);
  clear('x');
});
