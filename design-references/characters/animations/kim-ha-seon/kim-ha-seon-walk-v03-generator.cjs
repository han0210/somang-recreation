/**
 * Kim Ha-seon WALK sheet, four frames, derived from the approved 128x128 logical sprite.
 * Only lower arms/hands and trouser legs/shoes are animated. Hair, face, shirt, and sleeves
 * remain pixel-identical to the base. Output cells are 512x512 at 4x nearest-neighbor.
 */
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');
const HERE = __dirname;
const BASE_PATH = path.join(HERE, '../../pipeline/candidates/kim-ha-seon/v01/kim-ha-seon-B128-p40-logical-128.png');
const OUTPUT_PATH = path.join(HERE, 'kim-ha-seon-walk-v03-1024x1024.png');
const N = 128, SCALE = 4, CELL = 512;
const base = PNG.sync.read(fs.readFileSync(BASE_PATH));
if (base.width !== N || base.height !== N) throw new Error('Expected 128x128 logical BASE');

function floodMask(seedX, seedY, x0, x1, y0, y1) {
  const q = [[seedX, seedY]], seen = new Set();
  while (q.length) {
    const [x, y] = q.pop(), k = y * N + x;
    if (x < x0 || x > x1 || y < y0 || y > y1 || seen.has(k) || !base.data[k * 4 + 3]) continue;
    seen.add(k);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) q.push([x + dx, y + dy]);
  }
  return [...seen];
}
const arms = [
  floodMask(50, 92, 44, 57, 84, 105), // viewer-left forearm and hand
  floodMask(78, 92, 71, 84, 84, 105), // viewer-right forearm and hand
];
const legs = [
  floodMask(54, 110, 40, 63, 102, 125), // viewer-left trouser leg and shoe
  floodMask(72, 110, 64, 87, 102, 125), // viewer-right trouser leg and shoe
];
const ARM_START = 87, ARM_END = 104, LEG_START = 103, LEG_END = 125;
function copyPixel(dst, x, y, src, sx, sy) {
  if (x < 0 || x >= N || y < 0 || y >= N) return;
  const a = (sy * N + sx) * 4, b = (y * N + x) * 4;
  if (src.data[a + 3]) src.data.copy(dst.data, b, a, a + 4);
}
function makeFrame({ armDx = [0, 0], legDx = [0, 0], lifted = -1 }) {
  const out = PNG.sync.read(PNG.sync.write(base));
  // Clear just the articulated pixels; sleeves and upper body stay untouched.
  for (const mask of arms) for (const k of mask) {
    const y = Math.floor(k / N), x = k % N;
    if (y >= ARM_START) out.data.fill(0, k * 4, k * 4 + 4);
  }
  for (const mask of legs) for (const k of mask) {
    const y = Math.floor(k / N);
    if (y >= LEG_START) out.data.fill(0, k * 4, k * 4 + 4);
  }
  // Swing forearms progressively from the sleeve edge to the hand. Garment pixels are unchanged.
  arms.forEach((mask, side) => {
    for (const k of mask) {
      const y = Math.floor(k / N), x = k % N;
      if (y < ARM_START) continue;
      const dx = Math.round(armDx[side] * (y - ARM_START) / (ARM_END - ARM_START));
      copyPixel(out, x + dx, y, base, x, y);
    }
  });
  // Move each wide trouser leg as a unit with a gradual offset. Horizontal translation preserves
  // its hem width and shoe shape. Passing frames draw the feet closer and lift alternating feet.
  legs.forEach((mask, side) => {
    for (const k of mask) {
      const y = Math.floor(k / N), x = k % N;
      if (y < LEG_START) continue;
      const t = (y - LEG_START) / (LEG_END - LEG_START);
      const dx = Math.round(legDx[side] * t);
      const dy = (lifted === side && y >= 120) ? -1 : 0;
      copyPixel(out, x + dx, y + dy, base, x, y);
    }
  });
  return out;
}
function scaleToCell(frame) {
  const out = new PNG({ width: CELL, height: CELL }); out.data.fill(0);
  const offset = (CELL - N * SCALE) / 2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = (y * N + x) * 4;
    if (!frame.data[a + 3]) continue;
    for (let dy = 0; dy < SCALE; dy++) for (let dx = 0; dx < SCALE; dx++) {
      const b = ((y * SCALE + dy) * CELL + x * SCALE + dx) * 4;
      frame.data.copy(out.data, b, a, a + 4);
    }
  }
  return out;
}
function makeSheet(frames) {
  const sheet = new PNG({ width: 1024, height: 1024 }); sheet.data.fill(0);
  frames.forEach((frame, i) => {
    const cell = scaleToCell(frame), ox = (i % 2) * CELL, oy = Math.floor(i / 2) * CELL;
    for (let y = 0; y < CELL; y++) cell.data.copy(sheet.data, ((oy + y) * sheet.width + ox) * 4, y * CELL * 4, (y + 1) * CELL * 4);
  });
  return sheet;
}
// Order: contact with viewer-left leg forward; passing; opposite contact; passing.
// Arm swing is opposite the forward leg. Passing frames keep the head and torso still.
const frames = [
  makeFrame({ armDx: [2, -2], legDx: [-4, 4] }),
  makeFrame({ armDx: [1, -1], legDx: [1, -1], lifted: 1 }),
  makeFrame({ armDx: [-2, 2], legDx: [4, -4] }),
  makeFrame({ armDx: [-1, 1], legDx: [1, -1], lifted: 0 }),
];
fs.writeFileSync(OUTPUT_PATH, PNG.sync.write(makeSheet(frames)));
console.log(`Wrote ${OUTPUT_PATH}`);
