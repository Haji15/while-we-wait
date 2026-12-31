import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { globSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, root));
const sw = read('sw.js').toString();
const listed = [...sw.match(/FILES = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);

test('every file the site needs is available offline', () => {
  const shipped = globSync(['css/*.css', 'js/*.js', 'games/*/*.js', 'icons/*.png', 'art/*.webp', 'fonts/*.woff2', 'manifest.webmanifest'], { cwd: root })
    .map(file => file.replaceAll('\\', '/'));
  assert.deepEqual([...listed].sort(), ['./', ...shipped].sort());
});

test('the version stamp in sw.js matches the files, so phones pick up the change', () => {
  const hash = createHash('sha256');
  for (const file of listed) {
    const body = read(file === './' ? 'index.html' : file);
    // Git on Windows may check text out with different line endings.
    hash.update(/\.(png|webp|woff2)$/.test(file) ? body : body.toString().replaceAll('\r\n', '\n'));
  }
  const stamp = hash.digest('hex').slice(0, 12);
  assert.ok(sw.includes(`VERSION = '${stamp}'`), `set VERSION in sw.js to '${stamp}'`);
});
