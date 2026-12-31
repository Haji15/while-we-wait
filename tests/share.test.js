import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { qr } from '../js/qr.js';
import { SITE } from '../js/share.js';

// Stamps of codes that matched another QR library square for square and were read back by a scanner.
const stamp = text => createHash('sha256').update(qr(text).flat().map(Number).join('')).digest('hex').slice(0, 16);

test('QR codes match known good ones', () => {
  assert.equal(stamp('https://example.com/games/'), 'b03a5829c65de4a1');
  assert.equal(stamp('x'.repeat(106)), '0bb91879dc71812d'); // the longest that fits
});

test('a link that is too long is refused, not drawn wrong', () => {
  assert.throws(() => qr('x'.repeat(107)), /too long/);
});

test('the shared link is a secure address that fits in the QR code', () => {
  assert.equal(new URL(SITE).protocol, 'https:');
  assert.ok(qr(SITE).length >= 21);
});
