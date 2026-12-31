import { el, button, redraw, pauseTaps } from '../../js/ui.js';
import { shuffled } from '../../js/shuffled.js';
import { DECKS } from './words.js';
import { readTilt } from './tilt.js';

const ROUND = 60;
const seen = new Set(); // words already used since the page opened

export function mount(root) {
  let timer, lock, onTilt;

  function stop() {
    clearInterval(timer);
    removeEventListener('deviceorientation', onTilt);
    lock?.release().catch(() => {});
    lock = undefined;
  }

  function menu() {
    redraw(root, el('div', { class: 'panel' }, el('h2', {}, 'Pick a pack'),
      el('p', { class: 'muted' }, `Hold the phone sideways on your forehead. Your friends give clues, and you guess as many as you can in ${ROUND} seconds.`),
      el('p', { class: 'muted' }, 'Got it? Tip the screen down to the floor. Pass? Tip it up to the ceiling. Then face it forward again for the next word. Tapping the screen works too.'),
      Object.keys(DECKS).map(name => el('button', { class: 'btn choice', onclick: () => ready(name) }, name))));
  }

  async function ready(deck) {
    let left = 3;
    const number = el('b', {}, left);
    root.replaceChildren(el('div', { class: 'forehead' }, el('div', { class: 'word' }, el('small', {}, 'Phone to your forehead'), number)));
    // iPhones ask before sharing motion, and only right after a tap. Without it, tapping still works.
    try { await window.DeviceOrientationEvent?.requestPermission?.(); } catch (error) { console.warn(error); }
    if (!number.isConnected) return; // left while the question was up
    // Phones dim after about 30 seconds without a tap, so ask to stay awake.
    navigator.wakeLock?.request('screen').then(held => { lock = held; }).catch(() => {});
    timer = setInterval(() => {
      left--;
      number.textContent = left;
      if (!left) {
        clearInterval(timer);
        play(deck);
      }
    }, 1000);
  }

  function play(deck) {
    let fresh = DECKS[deck].filter(word => !seen.has(word));
    if (fresh.length < 20) {
      DECKS[deck].forEach(word => seen.delete(word));
      fresh = DECKS[deck];
    }
    const words = shuffled(fresh), results = [], ends = Date.now() + ROUND * 1000;
    let last = 0, level = false, tipped = false;
    const word = el('b', {}, words[0]), clock = el('small', {}, ROUND);
    const show = () => {
      tipped = false;
      word.textContent = words[results.length];
    };
    const answer = (got, byTilt) => {
      if (Date.now() - last < 400) return; // one tap, one answer
      if (tipped) return show(); // already scored, so a tap only brings up the next word
      last = Date.now();
      seen.add(words[results.length]);
      results.push({ word: words[results.length], got });
      navigator.vibrate?.(got ? 40 : [20, 40, 20]);
      if (results.length === words.length) finish();
      else if (byTilt) {
        tipped = true;
        word.textContent = got ? 'Got it!' : 'Pass'; // until the phone is level again
      } else show();
    };
    onTilt = ({ beta, gamma }) => {
      const tilt = readTilt(level, beta, gamma);
      level = tilt.ready;
      if (tilt.answer !== null) answer(tilt.answer, true);
      else if (level && tipped) show();
    };
    addEventListener('deviceorientation', onTilt);
    const finish = () => {
      stop();
      navigator.vibrate?.(400);
      pauseTaps(root, 800); // they may still be tapping when time runs out
      const right = results.filter(r => r.got).length;
      root.replaceChildren(el('div', { class: 'panel' }, el('h2', {}, `${right} right!`),
        el('ul', { class: 'results' }, results.map(r => el('li', { class: r.got ? 'got' : 'muted' }, `${r.got ? '✓' : '–'} ${r.word}`))),
        button('Same pack, next player', () => ready(deck)), el('button', { class: 'btn', onclick: menu }, 'Pick another pack')));
    };
    root.replaceChildren(el('div', { class: 'forehead' },
      el('button', { class: 'pass', onclick: () => answer(false) }, 'Pass'), el('button', { class: 'got', onclick: () => answer(true) }, 'Got it'),
      el('div', { class: 'word' }, clock, word)));
    timer = setInterval(() => {
      const left = Math.ceil((ends - Date.now()) / 1000);
      clock.textContent = Math.max(0, left);
      if (left <= 0) finish();
    }, 200);
  }

  menu();
  return stop;
}
