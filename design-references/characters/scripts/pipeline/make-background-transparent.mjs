#!/usr/bin/env node
import fs from 'node:fs';
import crypto from 'node:crypto';
import { PNG } from 'pngjs';

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  throw new Error('usage: node make-background-transparent.mjs <input.png> <output.png>');
}
if (fs.existsSync(output)) throw new Error(`refusing to overwrite: ${output}`);

const sourceBuffer = fs.readFileSync(input);
const source = PNG.sync.read(sourceBuffer);
const { width, height, data } = source;
const pixelCount = width * height;
const seen = new Uint8Array(pixelCount);
const stack = [];

// Generated source sheets use a noisy magenta-family matte rather than exact
// #FF00FF. Only edge-connected pixels in this narrow color family are removed.
const isBackground = (p) => {
  const i = p * 4;
  const r = data[i], g = data[i + 1], b = data[i + 2];
  return r >= 150 && b >= 150 && g <= 110 && Math.abs(r - b) <= 90 && g + 45 < Math.min(r, b);
};

const enqueue = (x, y) => {
  const p = y * width + x;
  if (!seen[p] && isBackground(p)) {
    seen[p] = 1;
    stack.push(p);
  }
};

for (let x = 0; x < width; x++) {
  enqueue(x, 0);
  enqueue(x, height - 1);
}
for (let y = 1; y < height - 1; y++) {
  enqueue(0, y);
  enqueue(width - 1, y);
}

let removedPixels = 0;
while (stack.length) {
  const p = stack.pop();
  data[p * 4 + 3] = 0;
  removedPixels++;
  const x = p % width;
  const y = (p - x) / width;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      enqueue(nx, ny);
    }
  }
}

const outputBuffer = PNG.sync.write(source, { colorType: 6 });
fs.writeFileSync(output, outputBuffer, { flag: 'wx' });

const sha256 = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex');
console.log(JSON.stringify({
  input,
  output,
  width,
  height,
  removedPixels,
  inputSha256: sha256(sourceBuffer),
  outputSha256: sha256(outputBuffer),
}, null, 2));
