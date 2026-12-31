// Short sounds made on the spot, so there are no audio files to load. Off until someone turns them on.
const KEY = 'while-we-wait:sound';
let audio, on = false;
try { on = localStorage.getItem(KEY) === 'on'; } catch { /* private browsing: stays off */ }

export const soundOn = () => on;
export function setSound(value) {
  on = value;
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* not remembered, still works */ }
}

// One knock: a burst of noise through a filter. Low sounds like wood, high like paper.
function knock(at, pitch, length, loud, soft = false) {
  const buffer = audio.createBuffer(1, audio.sampleRate * length, audio.sampleRate), data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
  source.buffer = buffer;
  filter.type = soft ? 'lowpass' : 'bandpass';
  filter.frequency.value = pitch;
  gain.gain.setValueAtTime(soft ? 0 : loud, at);
  if (soft) gain.gain.linearRampToValueAtTime(loud, at + 0.008); // eases in, so it lands without a click
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start(at);
}

// One pure note that can slide in pitch and fades away.
function note(at, from, to, length, loud) {
  const wave = audio.createOscillator(), gain = audio.createGain();
  wave.frequency.setValueAtTime(from, at);
  wave.frequency.exponentialRampToValueAtTime(to, at + length);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(loud, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  wave.connect(gain).connect(audio.destination);
  wave.start(at);
  wave.stop(at + length);
}

export function play(sound) {
  if (!on) return;
  audio ??= new AudioContext();
  audio.resume();
  const now = audio.currentTime;
  if (sound === 'wood') { knock(now + 0.1, 420, 0.09, 2.2); knock(now + 0.105, 1500, 0.03, 0.8); }
  // A card sliding on felt. The pitch wanders, so many in a row don't grate.
  if (sound === 'card') knock(now, 900 + Math.random() * 350, 0.1, 0.4, true);
  // A few card edges flicking past. One for each card in a fast sort makes a riffle.
  if (sound === 'riffle') for (let i = 0; i < 3; i++) knock(now + i * 0.019 + Math.random() * 0.012, 1300 + Math.random() * 900, 0.035, 0.3, true);
  // A whole pack let go: a flutter that thins out.
  if (sound === 'burst') for (let i = 0; i < 46; i++) knock(now + 1.7 * (i / 46) ** 1.5 + Math.random() * 0.03, 1100 + Math.random() * 900, 0.05, 0.36 - i * 0.006, true);
  // A blade drawn: a rising scrape, then steel ringing. The notes don't belong together, which is what makes it metal.
  if (sound === 'shing') {
    for (let i = 0; i < 9; i++) knock(now + i * 0.013, 2600 + i * 520, 0.05, 0.16 + i * 0.02);
    [[2730, 0.05], [4120, 0.045], [5480, 0.035], [7350, 0.02]].forEach(([pitch, loud]) => note(now + 0.09, pitch, pitch * 1.01, 0.75, loud));
  }
  // Three gulps. Each is a bubble, so its pitch rises.
  if (sound === 'glug') for (let i = 0; i < 3; i++) { note(now + i * 0.19, 170 + i * 25, 430 + i * 50, 0.13, 0.4); knock(now + i * 0.19 + 0.02, 500, 0.08, 0.25, true); }
  if (sound === 'tap') knock(now, 750 + Math.random() * 150, 0.05, 0.45, true); // a game piece set down gently
  // Soft thuds on felt, timed to the dice landing, then a lighter bounce.
  if (sound === 'dice') {
    for (let i = 0; i < 5; i++) {
      const at = now + 0.34 + i * 0.045 + Math.random() * 0.03, pitch = 420 + Math.random() * 160;
      knock(at, pitch, 0.12, 1.3 - i * 0.13, true);
      if (i < 3) knock(at + 0.16, pitch * 0.9, 0.09, 0.4, true);
    }
  }
}
