import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { RULES } from '../js/howto.js';

test('every game has rules to read', () => {
  assert.deepEqual(Object.keys(RULES).sort(), readdirSync(new URL('../games', import.meta.url)).sort());
  for (const [id, rules] of Object.entries(RULES)) assert.ok(rules.Goal && Object.values(rules).every(text => text.length), id);
});
