import * as store from './store.js';
import { el, ask, pauseTaps, soundSwitch } from './ui.js';
import { GAMES, menu } from './menu.js';
import { howTo } from './howto.js';
import { count } from './count.js';

const app = document.getElementById('app');
let cleanup;

function showMenu() {
  document.title = 'While We Wait';
  delete document.documentElement.dataset.game;
  const screen = menu(store.load, g => ({ href: `#/${g.id}` }));
  screen.append(el('footer', { class: 'muted' }, 'Games save on this device. Add this page to your home screen to keep them safe. Visits are counted anonymously.'));
  app.replaceChildren(screen);
}

function showGame(game) {
  document.title = game.name;
  document.documentElement.dataset.game = game.id; // picks the table it is played on
  const stage = el('main', { class: 'stage' });
  const notice = el('p', { class: 'notice', role: 'alert', hidden: true },
    'This browser is not letting games save. If you close this page, you will lose your place.');

  const save = state => { notice.hidden = store.save(game.id, state); };
  const restart = () => {
    store.clear(game.id);
    route();
  };
  const askRestart = async () => {
    if (!store.load(game.id) || await ask('Start a new game?', 'Your current game will be lost.', 'New game', 'Keep playing')) restart();
  };

  app.replaceChildren(
    el('header', { class: 'top' },
      el('a', { href: '#/' }, '‹ Games'),
      el('div', { class: 'name' }, el('h1', {}, game.name), el('div', { class: 'tools' }, howTo(game), soundSwitch(true))),
      el('button', { onclick: askRestart }, 'New game')),
    notice, stage);

  try {
    cleanup = game.mount(stage, {
      saved: store.load(game.id),
      save,
      keep: (state, over) => {
        if (!over) return save(state);
        store.clear(game.id); // a finished game has nothing to continue
        pauseTaps(stage, 600); // so the result can't be tapped away unseen
      },
      restart,
    });
  } catch (error) {
    console.error(error);
    stage.replaceChildren(el('div', { class: 'panel' },
      el('h2', {}, 'This saved game won’t open'),
      el('p', {}, 'It may come from an older version. You can start a new game instead.'),
      el('button', { class: 'btn primary', onclick: restart }, 'Start a new game')));
  }
}

const opened = () => GAMES.find(g => location.hash === `#/${g.id}`);

function route() {
  cleanup?.();
  cleanup = undefined;
  document.querySelectorAll('dialog').forEach(d => d.close());
  const game = opened();
  if (game) showGame(game);
  else showMenu();
  scrollTo(0, 0);
}

// Kept out of route(), which also runs for a new deal of the same game.
function countGame() {
  const game = opened();
  if (game) count(game);
}

addEventListener('hashchange', () => { route(); countGame(); });
route();
count();
countGame();

navigator.storage?.persist?.();
navigator.serviceWorker?.register('sw.js').catch(console.error);
