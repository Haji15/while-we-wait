import { SITE } from './share.js';

// Anonymous visit counts, seen only by the site's owner. GoatCounter's own script isn't used, so no outside code runs here.
// What each setting means: https://www.goatcounter.com/help/pixel
const COUNTER = 'https://waitinggames.goatcounter.com/count';

// The address that counts a visit, or a game being opened. Nothing for previews and copies, so only the live site counts.
export function hit(address, game) {
  if (!address.startsWith(SITE)) return undefined;
  const about = game ? { p: `open-${game.id}`, t: game.name, e: true } : { p: '/', t: 'While We Wait' };
  return `${COUNTER}?${new URLSearchParams(about)}`;
}

// Sends and forgets. With no signal or a blocker it goes uncounted, and the game never waits for it.
export function count(game) {
  const url = hit(location.href, game);
  if (!url || navigator.webdriver) return; // webdriver means a test or a bot
  try {
    navigator.sendBeacon(url);
  } catch { /* this browser won't send it */ }
}
