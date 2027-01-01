// Serves every file from the device, so the games open with no signal.
// VERSION is a stamp of the files below. After any change, `npm test` prints the new one.
const VERSION = '7f8c6675c0bc';
const PREFIX = 'while-we-wait:';
const FILES = [
  './',
  'art/black-bishop.webp',
  'art/black-king.webp',
  'art/black-knight.webp',
  'art/black-pawn.webp',
  'art/black-queen.webp',
  'art/black-rook.webp',
  'art/menu-checkers.webp',
  'art/menu-chess.webp',
  'art/menu-codebreaker.webp',
  'art/menu-crazyeights.webp',
  'art/menu-dotsandboxes.webp',
  'art/menu-dungeondeck.webp',
  'art/menu-fivedice.webp',
  'art/menu-forehead.webp',
  'art/menu-fourinarow.webp',
  'art/menu-freecell.webp',
  'art/menu-harborrow.webp',
  'art/menu-liarsdice.webp',
  'art/menu-mancala.webp',
  'art/menu-minesweeper.webp',
  'art/menu-numberslide.webp',
  'art/menu-oddoneout.webp',
  'art/menu-reversi.webp',
  'art/menu-rummy.webp',
  'art/menu-seabattle.webp',
  'art/menu-solitaire.webp',
  'art/menu-sudoku.webp',
  'art/white-bishop.webp',
  'art/white-king.webp',
  'art/white-knight.webp',
  'art/white-pawn.webp',
  'art/white-queen.webp',
  'art/white-rook.webp',
  'css/app.css',
  'css/games.css',
  'css/look.css',
  'fonts/dm-serif-display.woff2',
  'games/checkers/bot.js',
  'games/checkers/rules.js',
  'games/checkers/view.js',
  'games/chess/bot.js',
  'games/chess/rules.js',
  'games/chess/view.js',
  'games/codebreaker/rules.js',
  'games/codebreaker/view.js',
  'games/crazyeights/bot.js',
  'games/crazyeights/rules.js',
  'games/crazyeights/view.js',
  'games/dotsandboxes/bot.js',
  'games/dotsandboxes/rules.js',
  'games/dotsandboxes/view.js',
  'games/dungeondeck/rules.js',
  'games/dungeondeck/view.js',
  'games/fivedice/bot.js',
  'games/fivedice/rules.js',
  'games/fivedice/view.js',
  'games/forehead/tilt.js',
  'games/forehead/view.js',
  'games/forehead/words.js',
  'games/fourinarow/bot.js',
  'games/fourinarow/rules.js',
  'games/fourinarow/view.js',
  'games/freecell/rules.js',
  'games/freecell/view.js',
  'games/harborrow/board.js',
  'games/harborrow/bot.js',
  'games/harborrow/rules.js',
  'games/harborrow/view.js',
  'games/liarsdice/bot.js',
  'games/liarsdice/rules.js',
  'games/liarsdice/view.js',
  'games/mancala/bot.js',
  'games/mancala/rules.js',
  'games/mancala/view.js',
  'games/minesweeper/rules.js',
  'games/minesweeper/view.js',
  'games/numberslide/rules.js',
  'games/numberslide/view.js',
  'games/oddoneout/rules.js',
  'games/oddoneout/view.js',
  'games/oddoneout/words.js',
  'games/reversi/bot.js',
  'games/reversi/rules.js',
  'games/reversi/view.js',
  'games/rummy/bot.js',
  'games/rummy/rules.js',
  'games/rummy/view.js',
  'games/seabattle/bot.js',
  'games/seabattle/rules.js',
  'games/seabattle/view.js',
  'games/solitaire/rules.js',
  'games/solitaire/view.js',
  'games/sudoku/rules.js',
  'games/sudoku/view.js',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'js/app.js',
  'js/bots.js',
  'js/cards.js',
  'js/cardview.js',
  'js/computer.js',
  'js/count.js',
  'js/dice.js',
  'js/howto.js',
  'js/menu.js',
  'js/pieceboard.js',
  'js/qr.js',
  'js/search.js',
  'js/share.js',
  'js/shuffled.js',
  'js/sound.js',
  'js/store.js',
  'js/thinker.js',
  'js/ui.js',
  'manifest.webmanifest',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(PREFIX + VERSION);
    await cache.addAll(FILES.map(file => new Request(file, { cache: 'reload' })));
    await self.skipWaiting(); // safe because a page loads all of its files at once
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Other projects on the same github.io account share this storage, so only touch our own.
    for (const name of await caches.keys()) {
      if (name.startsWith(PREFIX) && name !== PREFIX + VERSION) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith((async () => {
    const cache = await caches.open(PREFIX + VERSION);
    return await cache.match(event.request, { ignoreSearch: true }) ?? fetch(event.request);
  })());
});
