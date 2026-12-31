import { el, openDialog } from './ui.js';
import { qr } from './qr.js';

// The one place the site's public address is written. The QR code is drawn from it.
export const SITE = 'https://haji15.github.io/while-we-wait/';

// Drawn as one shape, dark on white whatever the skin, because scanners expect that.
function picture(text) {
  const rows = qr(text), border = 4, size = rows.length + border * 2;
  const squares = rows.flatMap((row, y) => row.map((dark, x) => dark ? `M${x + border} ${y + border}h1v1h-1z` : '')).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${size}v${size}H0z"/><path d="${squares}"/></svg>`;
  return el('img', { class: 'qr', src: `data:image/svg+xml,${encodeURIComponent(svg)}`, alt: 'QR code that opens While We Wait', width: 240, height: 240 });
}

function open() {
  const note = el('p', { class: 'muted', role: 'status' }, 'They need a connection the first time they open it.');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(SITE);
      note.textContent = 'Link copied.';
    } catch {
      note.textContent = 'This browser won’t copy it for you. Select the link above to copy it.';
    }
  };
  const send = async () => {
    try {
      await navigator.share({ title: 'While We Wait', text: 'Board and card games for short waits. They work offline.', url: SITE });
    } catch (error) {
      if (error.name !== 'AbortError') await copy(); // AbortError means they closed the share sheet
    }
  };
  const dialog = openDialog('Send to a friend',
    el('p', {}, 'Point their phone’s camera at this, or send them the link.'),
    picture(SITE),
    el('p', { class: 'link' }, SITE), note,
    el('div', { class: 'row end' },
      el('button', { class: 'btn', onclick: () => dialog.close() }, 'Close'),
      el('button', { class: 'btn primary', onclick: navigator.share ? send : copy }, navigator.share ? 'Send link' : 'Copy link')));
  dialog.classList.add('share');
}

export const shareButton = () => el('button', { class: 'quiet send', onclick: open }, 'Send to a friend');
