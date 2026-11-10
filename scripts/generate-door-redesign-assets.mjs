import { deflateSync, inflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'design-references/entrances/portal-to-door-v1');
const SOURCE = path.join(OUT, 'source');
const ASSETS = path.join(OUT, 'assets');
const MOCKUPS = path.join(OUT, 'mockups');

for (const dir of [OUT, SOURCE, ASSETS, MOCKUPS]) mkdirSync(dir, { recursive: true });

const states = ['closed', 'available', 'opening-01', 'opening-02', 'open'];

const palette = {
  a: { outline: '#23170f', shadow: '#4a2b18', frame: '#8b5128', frameHi: '#d2914e', door: '#9d5a2c', doorHi: '#c97b3c', doorLo: '#623318', metal: '#d9aa55', glow: '#ffd875', inner: '#111827', accent: '#4f7f3a' },
  b: { outline: '#171725', shadow: '#26233a', frame: '#513a31', frameHi: '#a66f42', door: '#60442e', doorHi: '#8f653e', doorLo: '#34261f', metal: '#d5ad59', glow: '#ffe39a', inner: '#0b1326', accent: '#315f8d' },
  c: { outline: '#10141a', shadow: '#252b31', frame: '#454c52', frameHi: '#78828a', door: '#343a40', doorHi: '#555d63', doorLo: '#20262b', metal: '#aab2b8', glow: '#d9c17a', inner: '#070b10', accent: '#6d5133' },
};

const rect = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
const px = (x, y, fill, s = 2) => rect(x, y, s, s, fill);

function sharedFrame(p) {
  return [
    rect(17, 9, 110, 8, p.outline), rect(13, 17, 118, 158, p.outline),
    rect(17, 13, 110, 4, p.frameHi), rect(17, 21, 8, 146, p.frame), rect(119, 21, 8, 146, p.shadow),
    rect(25, 21, 94, 6, p.frameHi), rect(25, 161, 94, 8, p.shadow),
    rect(9, 169, 126, 8, p.outline), rect(13, 177, 118, 11, p.outline),
    rect(17, 169, 110, 6, p.frameHi), rect(17, 177, 110, 7, p.frame),
    rect(17, 184, 110, 4, p.shadow),
  ].join('');
}

function aperture(p, state) {
  const gap = state === 'open' ? 94 : state === 'opening-02' ? 62 : state === 'opening-01' ? 26 : 0;
  if (!gap) return '';
  return rect(25, 27, gap, 134, p.inner) + rect(25, 27, Math.min(6, gap), 134, '#05070b') +
    (gap > 30 ? rect(29, 151, gap - 8, 6, '#1d2733') : '');
}

function doorSlab(p, state) {
  const w = state === 'open' ? 10 : state === 'opening-02' ? 34 : state === 'opening-01' ? 68 : 94;
  const x = state === 'closed' || state === 'available' ? 25 : 119 - w;
  const parts = [rect(x, 27, w, 134, p.doorLo)];
  if (w >= 24) {
    parts.push(rect(x + 4, 31, w - 8, 126, p.door));
    parts.push(rect(x + 7, 34, Math.max(2, w - 14), 4, p.doorHi));
    parts.push(rect(x + 7, 148, Math.max(2, w - 14), 5, p.doorLo));
  } else {
    parts.push(rect(x + 3, 31, 4, 126, p.doorHi));
  }
  return parts.join('');
}

function panelDetails(kind, p, state) {
  const moving = state.startsWith('opening') || state === 'open';
  const shift = state === 'opening-01' ? 26 : state === 'opening-02' ? 60 : state === 'open' ? 84 : 0;
  const usable = !moving || state === 'opening-01';
  if (!usable) return '';
  const x = 0 + shift;
  if (kind === 'a') {
    return [
      rect(35 + x, 43, 74 - Math.min(shift, 22), 5, p.doorLo), rect(35 + x, 52, 74 - Math.min(shift, 22), 42, p.doorLo),
      rect(39 + x, 56, 66 - Math.min(shift, 22), 34, p.door), rect(35 + x, 101, 74 - Math.min(shift, 22), 48, p.doorLo),
      rect(39 + x, 105, 66 - Math.min(shift, 22), 40, p.door),
      px(44 + x, 63, p.accent, 3), px(48 + x, 67, p.accent, 3), px(52 + x, 71, p.accent, 3),
      px(100 + x, 80, p.metal, 3), rect(98 + x, 83, 7, 3, p.metal),
      rect(29 + x, 31, 3, 126, p.doorHi),
    ].join('');
  }
  if (kind === 'b') {
    return [
      rect(35 + x, 39, 74 - Math.min(shift, 22), 18, p.doorLo), rect(39 + x, 43, 66 - Math.min(shift, 22), 10, p.frameHi),
      rect(35 + x, 64, 74 - Math.min(shift, 22), 38, p.doorLo), rect(39 + x, 68, 66 - Math.min(shift, 22), 30, p.door),
      rect(35 + x, 108, 74 - Math.min(shift, 22), 41, p.doorLo), rect(39 + x, 112, 66 - Math.min(shift, 22), 33, p.door),
      px(100 + x, 91, p.metal, 3), rect(98 + x, 94, 7, 3, p.metal),
    ].join('');
  }
  return [
    rect(35 + x, 40, 74 - Math.min(shift, 22), 22, p.doorLo), rect(39 + x, 44, 66 - Math.min(shift, 22), 14, p.doorHi),
    rect(35 + x, 69, 74 - Math.min(shift, 22), 61, p.doorLo), rect(39 + x, 73, 66 - Math.min(shift, 22), 53, p.door),
    rect(35 + x, 137, 74 - Math.min(shift, 22), 12, p.doorLo),
    px(101 + x, 99, p.metal, 3), rect(99 + x, 102, 6, 3, p.metal),
    px(31 + x, 32, p.metal), px(111 + x, 32, p.metal), px(31 + x, 153, p.metal), px(111 + x, 153, p.metal),
  ].join('');
}

function variantTrim(kind, p) {
  if (kind === 'a') {
    return [
      px(20, 23, p.accent, 4), px(16, 19, '#6e9b49', 3), px(25, 17, '#426a32', 3),
      px(119, 23, p.accent, 4), px(124, 19, '#6e9b49', 3), px(114, 17, '#426a32', 3),
      rect(56, 11, 32, 4, p.frameHi), px(70, 7, '#6e9b49', 4), px(64, 10, p.accent, 3), px(77, 10, p.accent, 3),
    ].join('');
  }
  if (kind === 'b') {
    let books = '';
    const colors = ['#315f8d', '#8e4a55', '#667d45', '#a0713e'];
    for (let i = 0; i < 9; i++) books += rect(18 + i * 12, 18, 7, 12 + (i % 2) * 2, colors[i % colors.length]);
    return books + rect(43, 8, 58, 12, p.outline) + rect(47, 10, 50, 7, p.frameHi) + rect(51, 12, 42, 3, p.frame);
  }
  return [
    rect(40, 7, 64, 16, p.outline), rect(44, 10, 56, 9, p.frame), rect(48, 12, 48, 4, p.frameHi),
    rect(15, 36, 4, 32, p.metal), rect(125, 36, 4, 32, p.shadow),
    px(18, 13, p.metal), px(124, 13, p.metal), px(18, 160, p.metal), px(124, 160, p.metal),
  ].join('');
}

function availableMarks(p) {
  return [
    px(8, 159, p.glow, 3), px(5, 163, p.glow), px(133, 159, p.glow, 3), px(137, 163, p.glow),
    rect(43, 181, 58, 3, p.glow), rect(52, 178, 40, 2, p.glow),
  ].join('');
}

function doorMarkup(kind, state) {
  const p = palette[kind];
  return sharedFrame(p) + aperture(p, state) + doorSlab(p, state) + panelDetails(kind, p, state) + variantTrim(kind, p) + (state === 'available' ? availableMarks(p) : '');
}

function svgDoc(width, height, viewBox, body) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="${viewBox}" shape-rendering="crispEdges">${body}</svg>\n`;
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data = Buffer.alloc(0)) {
  const name = Buffer.from(type);
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  name.copy(out, 4);
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([name, data])), 8 + data.length);
  return out;
}

function encodePng(image) {
  const { width, height, data } = image;
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const row = y * (1 + width * 4);
    raw[row] = 0;
    Buffer.from(data.buffer, data.byteOffset + y * width * 4, width * 4).copy(raw, row + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND')]);
}

function decodePng(file) {
  const input = readFileSync(file);
  if (!input.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) throw new Error(`Not a PNG: ${file}`);
  let offset = 8, width, height, bitDepth, colorType, interlace;
  const idat = [];
  while (offset < input.length) {
    const len = input.readUInt32BE(offset); const type = input.toString('ascii', offset + 4, offset + 8);
    const data = input.subarray(offset + 8, offset + 8 + len); offset += 12 + len;
    if (type === 'IHDR') {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4); bitDepth = data[8]; colorType = data[9]; interlace = data[12];
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
  }
  if (bitDepth !== 8 || interlace !== 0 || ![2, 6].includes(colorType)) throw new Error(`Unsupported PNG format: ${file}`);
  const channels = colorType === 6 ? 4 : 3;
  const stride = width * channels;
  const packed = inflateSync(Buffer.concat(idat));
  const scan = new Uint8Array(height * stride);
  const paeth = (a, b, c) => { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; };
  for (let y = 0; y < height; y++) {
    const source = y * (stride + 1); const filter = packed[source]; const row = y * stride;
    for (let x = 0; x < stride; x++) {
      const raw = packed[source + 1 + x]; const left = x >= channels ? scan[row + x - channels] : 0;
      const up = y ? scan[row - stride + x] : 0; const upperLeft = y && x >= channels ? scan[row - stride + x - channels] : 0;
      scan[row + x] = filter === 0 ? raw : filter === 1 ? (raw + left) & 255 : filter === 2 ? (raw + up) & 255 : filter === 3 ? (raw + Math.floor((left + up) / 2)) & 255 : (raw + paeth(left, up, upperLeft)) & 255;
    }
  }
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0, p = 0; i < width * height; i++, p += channels) {
    rgba[i * 4] = scan[p]; rgba[i * 4 + 1] = scan[p + 1]; rgba[i * 4 + 2] = scan[p + 2]; rgba[i * 4 + 3] = channels === 4 ? scan[p + 3] : 255;
  }
  return { width, height, data: rgba };
}

function blank(width, height) { return { width, height, data: new Uint8ClampedArray(width * height * 4) }; }
function color(hex) { return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), 255]; }
function fillRect(image, x, y, w, h, rgba) {
  for (let yy = Math.max(0, y); yy < Math.min(image.height, y + h); yy++) for (let xx = Math.max(0, x); xx < Math.min(image.width, x + w); xx++) {
    const i = (yy * image.width + xx) * 4; image.data.set(rgba, i);
  }
}
function rasterMarkup(markup, scale = 2) {
  const image = blank(144 * scale, 192 * scale);
  const rx = /<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" fill="(#[0-9a-fA-F]{6})"\/>/g;
  for (const m of markup.matchAll(rx)) fillRect(image, Math.round(+m[1] * scale), Math.round(+m[2] * scale), Math.round(+m[3] * scale), Math.round(+m[4] * scale), color(m[5]));
  return image;
}
function composite(dst, src, x, y, width = src.width, height = src.height) {
  for (let dy = 0; dy < height; dy++) for (let dx = 0; dx < width; dx++) {
    const sx = Math.min(src.width - 1, Math.floor(dx * src.width / width)); const sy = Math.min(src.height - 1, Math.floor(dy * src.height / height));
    const si = (sy * src.width + sx) * 4; const tx = x + dx, ty = y + dy;
    if (tx < 0 || ty < 0 || tx >= dst.width || ty >= dst.height) continue;
    const a = src.data[si + 3] / 255; if (a <= 0) continue;
    const di = (ty * dst.width + tx) * 4; const da = dst.data[di + 3] / 255; const oa = a + da * (1 - a);
    for (let c = 0; c < 3; c++) dst.data[di + c] = Math.round((src.data[si + c] * a + dst.data[di + c] * da * (1 - a)) / oa);
    dst.data[di + 3] = Math.round(oa * 255);
  }
}
function renderMarkup(markup, pngPath) { writeFileSync(pngPath, encodePng(rasterMarkup(markup))); }

const names = { a: 'door-a-forest', b: 'door-b-library', c: 'door-c-mystery' };
for (const kind of Object.keys(names)) {
  const variantDir = path.join(ASSETS, names[kind]);
  mkdirSync(variantDir, { recursive: true });
  for (const state of states) {
    const svg = svgDoc(288, 384, '0 0 144 192', doorMarkup(kind, state));
    const svgPath = path.join(SOURCE, `${names[kind]}-${state}.svg`);
    const pngPath = path.join(variantDir, `${names[kind]}-${state}.png`);
    writeFileSync(svgPath, svg);
    renderMarkup(doorMarkup(kind, state), pngPath);
  }
  const sheetBody = states.map((state, i) => `<g transform="translate(${i * 144} 0)">${doorMarkup(kind, state)}</g>`).join('');
  const sheetSvg = svgDoc(1440, 384, '0 0 720 192', sheetBody);
  const sheetSvgPath = path.join(SOURCE, `${names[kind]}-states-sheet.svg`);
  writeFileSync(sheetSvgPath, sheetSvg);
  const sheet = blank(1440, 384);
  states.forEach((state, i) => composite(sheet, rasterMarkup(doorMarkup(kind, state)), i * 288, 0));
  writeFileSync(path.join(variantDir, `${names[kind]}-states-sheet.png`), encodePng(sheet));
}

const bg = decodePng(path.join(ROOT, 'public/assets/lobby/background/night-station-background.png'));
const terrain = decodePng(path.join(ROOT, 'public/assets/lobby/terrain/station-platform-layer.png'));
const train = decodePng(path.join(ROOT, 'public/assets/lobby/train/salvation-train.png'));
const charA = decodePng(path.join(ROOT, 'public/assets/characters/test/yoo-young-hoon-idle-v1-64x64.png'));
const charB = decodePng(path.join(ROOT, 'public/assets/characters/test/ban-ye-seon-idle-v1-64x64.png'));

function mockup(kind, centreX) {
  const image = blank(1672, 941);
  composite(image, bg, 0, 0);
  composite(image, train, 1190, 271, 1064, 355);
  composite(image, terrain, 0, 0);
  composite(image, rasterMarkup(doorMarkup(kind, 'available')), centreX - 144, 628 - 376);
  composite(image, charA, centreX - 255, 500, 128, 128);
  composite(image, charB, centreX - 390, 500, 128, 128);
  return image;
}

const mockups = [
  ['a', 836, 'mockup-initial-lobby-door-a'],
  ['b', 1376, 'mockup-interstage-door-b'],
  ['c', 1376, 'mockup-interstage-door-c'],
];
for (const [kind, x, filename] of mockups) {
  writeFileSync(path.join(MOCKUPS, `${filename}.png`), encodePng(mockup(kind, x)));
}

const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const transparentAssetChecks = [];
for (const [kind, base] of Object.entries(names)) {
  for (const state of states) {
    const file = path.join(ASSETS, base, `${base}-${state}.png`);
    const image = decodePng(file);
    const alpha = new Set();
    let opaquePixels = 0;
    for (let i = 3; i < image.data.length; i += 4) { alpha.add(image.data[i]); if (image.data[i] === 255) opaquePixels++; }
    transparentAssetChecks.push({ variant: kind.toUpperCase(), state, path: path.relative(ROOT, file), width: image.width, height: image.height, alphaValues: [...alpha].sort((a, b) => a - b), opaquePixels, transparentCorners: [3, (image.width - 1) * 4 + 3, ((image.height - 1) * image.width) * 4 + 3, (image.width * image.height - 1) * 4 + 3].every((i) => image.data[i] === 0), sha256: sha256(file) });
  }
}
const validation = {
  generatedAt: '2026-11-08',
  result: transparentAssetChecks.every((x) => x.width === 288 && x.height === 384 && x.alphaValues.join(',') === '0,255' && x.opaquePixels > 0 && x.transparentCorners) ? 'PASS' : 'FAIL',
  canvas: { width: 288, height: 384, pivot: { x: 144, y: 376 }, thresholdY: 376, sheet: { width: 1440, height: 384, frames: states } },
  placements: { initial: { centerX: 836, baselineY: 628 }, transitStage2: { centerX: 1376, baselineY: 628 }, transitStage3: { centerX: 1376, baselineY: 628 } },
  transparentAssetChecks,
  mockups: mockups.map(([, , filename]) => ({ path: `design-references/entrances/portal-to-door-v1/mockups/${filename}.png`, width: 1672, height: 941, temporaryBackground: true })),
  protectedReferenceHashes: {
    characterMaster: sha256(path.join(ROOT, 'design-references/characters/references/master-sprite.png')),
    lobbyApproved: sha256(path.join(ROOT, 'design-references/lobby/lobby-approved.png')),
    stage1Approved: sha256(path.join(ROOT, 'design-references/stage1/stage1-approved.png')),
    stage2Approved: sha256(path.join(ROOT, 'design-references/stage2/stage2-approved.png')),
    existingPortal: sha256(path.join(ROOT, 'public/assets/lobby/portal/central-portal.png')),
  },
};
writeFileSync(path.join(OUT, 'validation.json'), `${JSON.stringify(validation, null, 2)}\n`);

console.log(`Generated door redesign assets in ${OUT}`);
