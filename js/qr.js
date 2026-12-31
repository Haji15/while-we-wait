// Draws a link as a QR code on the device, so it works offline. Links of up to 106 characters fit.
// One entry per size, smallest first: [data bytes, error-correction bytes], at the "L" level.
const SIZES = [[19, 7], [34, 10], [55, 15], [80, 20], [108, 26]];

// Arithmetic in GF(256), which the error correction is built on.
const EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x;
  LOG[x] = i;
  x = x << 1 ^ (x > 127 ? 0x11d : 0);
}
const times = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;

function errorCorrection(data, count) {
  let divisor = [1];
  for (let i = 0; i < count; i++) divisor = [...divisor, 0].map((c, j) => c ^ times(divisor[j - 1], EXP[i]));
  const rest = [...data, ...Array(count).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const lead = rest[i];
    divisor.forEach((c, j) => { rest[i + j] ^= times(c, lead); });
  }
  return rest.slice(data.length);
}

// Rows of true (dark) and false (light), without the light border a scanner needs round them.
export function qr(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const index = SIZES.findIndex(([room]) => bytes.length + 2 <= room);
  if (index < 0) throw new Error('This link is too long for the QR code');
  const [room, spare] = SIZES[index], size = 21 + index * 4;

  // 4 bits say "bytes", 8 bits give the length, then the text and 4 zeros.
  const data = [0x40 | bytes.length >> 4];
  [bytes.length, ...bytes].forEach((byte, i, all) => data.push((byte << 4 | (all[i + 1] ?? 0) >> 4) & 255));
  for (let pad = 0xec; data.length < room; pad ^= 0xec ^ 0x11) data.push(pad);
  const bits = [...data, ...errorCorrection(data, spare)].flatMap(byte => [7, 6, 5, 4, 3, 2, 1, 0].map(i => byte >> i & 1));

  const grid = Array.from({ length: size }, () => Array(size)); // empty squares are filled with data at the end
  const set = (row, col, dark) => { if (row >= 0 && col >= 0 && row < size && col < size) grid[row][col] = Boolean(dark); };
  // Square rings: big ones in three corners, and a small one in the fourth.
  const rings = (row, col, reach, light) => {
    for (let r = -reach; r <= reach; r++) for (let c = -reach; c <= reach; c++) set(row + r, col + c, !light.includes(Math.max(Math.abs(r), Math.abs(c))));
  };
  for (const [row, col] of [[3, 3], [3, size - 4], [size - 4, 3]]) rings(row, col, 4, [2, 4]);
  if (index > 0) rings(size - 7, size - 7, 2, [1]);
  for (let i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }

  // Two copies of the format: level L with mask 0, already worked out.
  const format = 0b111011111000100;
  for (let i = 0; i < 15; i++) {
    const dark = format >> i & 1;
    set(i < 6 ? i : i < 8 ? i + 1 : size - 15 + i, 8, dark);
    set(8, i < 8 ? size - 1 - i : i === 8 ? 7 : 14 - i, dark);
  }
  set(size - 8, 8, true);

  // Data snakes up and down in columns two wide, starting bottom right and skipping the dotted line.
  let next = 0, up = true;
  for (let right = size - 1; right > 0; right -= 2, up = !up) {
    if (right === 6) right--;
    for (let i = 0; i < size; i++) {
      const row = up ? size - 1 - i : i;
      for (const col of [right, right - 1]) {
        if (grid[row][col] === undefined) set(row, col, (bits[next++] ?? 0) ^ (row + col + 1) % 2);
      }
    }
  }
  return grid;
}
