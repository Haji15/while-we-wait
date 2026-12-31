// Runs in the background, so the screen stays smooth while the computer thinks.
import { BOTS } from './bots.js';

onmessage = ({ data: { ticket, id, state, level } }) => postMessage({ ticket, choice: BOTS[id](state, level) });
