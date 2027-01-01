# While We Wait

Board and card games for short waits, on a phone or a computer. They save after every move and work offline once the page has been opened.

**On your own:** Solitaire, FreeCell, Minesweeper, Sudoku, Number Slide, Blade and Bottle, Code Breaker (or 2 players)

**Two players:** Checkers, Chess, Four in a Row, Reversi, Mancala, Dots and Boxes, Sea Battle

**Round the table:** Harbor Row (up to 4), Five Dice (up to 6), Liar's Dice (up to 6), Crazy Eights (up to 4), Rummy (up to 4), Forehead (2 or more), Odd One Out (3 to 10)

Every game for two or more can also be played against the computer, on three levels, except Forehead and Odd One Out. Chess, Checkers and Reversi have a fourth, Expert. The computer runs on the device, so it works offline, and it only uses what a player in its seat could see.

Saved games stay in the browser on that device.

## Run it on your computer

You need [Node.js](https://nodejs.org). There is nothing to install.

```
npm start
npm test
```

`npm start` serves the site at http://localhost:8123.

## Change the web address

"Send to a friend" on the menu shares the address in `SITE` in `js/share.js`, and draws its QR code from it. Change it there, then run `npm test` for the new `VERSION`.

## Visit counts

`js/count.js` tells [GoatCounter](https://www.goatcounter.com) when the site or a game is opened. Only the address in `SITE` counts, so a copy on your computer or at another address doesn't. To count your own copy, change `COUNTER` there. Without a connection, or with a blocker, nothing is counted and the games work the same.

## Add a game

1. Make `games/<id>/rules.js` (the rules, no screen code) and `games/<id>/view.js` (exports `mount(root, ctx)`).
2. Add it to `SOLO`, `PAIR` or `TABLE` in `js/menu.js`, its picture as `art/menu-<id>.webp`, and its rules to `RULES` in `js/howto.js`.
3. Add its files to `FILES` in `sw.js`, or they won't work offline.
4. Add `tests/<id>.test.js`. For a computer opponent, add `games/<id>/bot.js`, list it in `js/bots.js`, and add the game to `tests/bots.js`.
5. Run `npm test`. It prints the new `VERSION` for `sw.js`. Without it, phones keep the old version.
