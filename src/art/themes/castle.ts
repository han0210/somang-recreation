/** STAGE 3 — 판타지 성과 보스전 (달밤, 성벽, 횃불, 돌다리) */
import { fbm, hash, pickTone, polygon, ridge, rng, shadedBlob, vGradient } from '../brush';
import { PixelBuffer } from '../pixelBuffer';
import { TILE, WIDE } from './common';
import { ditherHalo, type Glow, lightRays, withGlows } from './glow';
import type { StageTheme } from './types';

function nightSky(): HTMLCanvasElement {
  const b = new PixelBuffer(960, 470);
  vGradient(b, 0, 0, 959, 469, ['#060824', '#0c1032', '#161844', '#241f58', '#382a68', '#523672', '#6c4278']);
  const r = rng(77);
  for (let i = 0; i < 160; i++) {
    const x = Math.floor(r() * 960);
    const y = Math.floor(r() * 300);
    const c = ['#ffffff', '#cfd8ff', '#fff3c0'][i % 3]!;
    b.set(x, y, c);
    if (i % 23 === 0) { b.set(x - 1, y, '#8a90c8'); b.set(x + 1, y, '#8a90c8'); b.set(x, y - 1, '#8a90c8'); b.set(x, y + 1, '#8a90c8'); }
  }
  ditherHalo(b, 170, 96, 70, '#4a4a8a', 0.6);
  shadedBlob(b, 170, 96, 30, 30, ['#a8a490', '#cfcab4', '#ebe6d0', '#fffdf0'], [0.5, -0.6]);
  for (const [x, y, s] of [[160, 86, 4], [182, 104, 3], [166, 110, 2], [184, 84, 2]] as const) shadedBlob(b, x, y, s, s, ['#b4ae98', '#d0cab2'], [-0.5, 0.6]);
  return withGlows(b, [{ x: 170, y: 96, r: 180, color: '#c8c8ff', alpha: 0.28 }]);
}

function farCastle(): HTMLCanvasElement {
  const b = new PixelBuffer(WIDE, 260, true);
  ridge(b, (x) => 120 + fbm(x, 160, 41, WIDE) * 80 - Math.max(0, 50 - Math.abs(x - 300) * 0.6), 259, ['#26214e', '#1f1b44', '#191638'], 120, '#40387a');
  const glows: Glow[] = [];
  const body = '#151232';
  const roof = '#231b48';
  const base = 100;
  b.rect(270, base - 40, 330, base + 30, body);
  for (const [x, w, h] of [[256, 14, 80], [330, 14, 90], [292, 16, 110]] as const) {
    b.rect(x, base - h + 20, x + w, base + 30, body);
    polygon(b, [[x - 3, base - h + 21], [x + w / 2, base - h - 8], [x + w + 3, base - h + 21]], roof);
    b.rect(x + w / 2, base - h - 16, x + w / 2, base - h - 8, '#3a3270');
    b.rect(x + w / 2 + 1, base - h - 16, x + w / 2 + 5, base - h - 13, '#b02e48');
  }
  for (let x = 270; x <= 330; x += 6) b.rect(x, base - 44, x + 2, base - 41, body);
  for (const [x, y] of [[262, 50], [298, 30], [336, 44], [284, 80], [310, 76], [298, 96]] as const) {
    b.rect(x, y, x + 1, y + 2, '#ffcf5a');
    glows.push({ x, y: y + 1, r: 12, color: '#ffb040', alpha: 0.55 });
  }
  return withGlows(b, glows);
}

function pines(): HTMLCanvasElement {
  const b = new PixelBuffer(TILE, 200, true);
  for (let x = 0; x < TILE; x++) for (let y = 120; y < 200; y++) b.set(x, y, '#141130');
  const r = rng(5);
  for (let i = 0; i < 26; i++) {
    const cx = Math.floor(r() * TILE);
    const h = 40 + Math.floor(r() * 70);
    const w = Math.round(h * 0.28);
    for (let layer = 0; layer < 3; layer++) {
      const top = 130 - h + layer * h * 0.28;
      polygon(b, [[cx - w + layer * 2, top + h * 0.42], [cx, top], [cx + w - layer * 2, top + h * 0.42]], (x) => (x > cx ? '#1c1940' : '#241f4e'));
    }
  }
  for (let x = 0; x < TILE; x++) for (let y = 0; y < 200; y++) {
    if (b.get(x, y) && !b.get(x, y - 1)) b.set(x, y, '#3a3570');
  }
  return withGlows(b);
}

function castleWall(): HTMLCanvasElement {
  const b = new PixelBuffer(WIDE, 210, true);
  const glows: Glow[] = [];
  const top = 70;
  const brick = (x0: number, y0: number, w: number, h: number, seed: number) => {
    const v = hash(seed, x0 * 31 + y0) * 0.35;
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const edge = y === y0 + h - 1 || x === x0 + w - 1;
      b.set(x, y, edge ? '#353050' : pickTone(['#7d76a0', '#69628a', '#585176', '#4a4466'], (y - y0) / h + v, x, y));
    }
  };
  for (let row = 0; top + row * 11 < 210; row++) {
    const off = row % 2 ? 12 : 0;
    for (let x = -off; x < WIDE; x += 24) brick(x, top + row * 11, 24, 11, row);
  }
  for (let x = 0; x < WIDE; x += 32) for (let row = 0; row < 2; row++) brick(x, top - 22 + row * 11, 18, 11, 99 + row);
  // 담쟁이
  const r = rng(3);
  for (let i = 0; i < 8; i++) {
    const cx = Math.floor(r() * WIDE);
    for (let k = 0; k < 120; k++) {
      const x = cx + Math.floor((r() - 0.5) * 30);
      const y = top + Math.floor(r() * 90);
      b.set(x, y, k % 3 ? '#2a5040' : '#3f6a4e');
    }
  }
  // 깃발 현수막
  for (const x of [120, 600]) {
    polygon(b, [[x, top + 4], [x + 30, top + 4], [x + 30, top + 74], [x + 15, top + 64], [x, top + 74]], (px) => pickTone(['#e0506a', '#b02e48', '#7f1f35'], (px - x) / 30, px, top));
    shadedBlob(b, x + 15, top + 30, 6, 6, ['#a87a20', '#e0b04a', '#ffe07a'], [0.5, -0.8]);
    for (let px = x - 2; px <= x + 32; px++) b.set(px, top + 3, '#4a3426');
  }
  // 횃불
  for (const x of [300, 470, 820]) {
    b.rect(x, top + 50, x + 2, top + 66, '#3a2a20');
    b.rect(x - 2, top + 48, x + 4, top + 50, '#5a4430');
    polygon(b, [[x - 3, top + 47], [x + 1, top + 30], [x + 5, top + 47]], '#ff8c2a');
    polygon(b, [[x - 1, top + 47], [x + 1, top + 36], [x + 3, top + 47]], '#ffe066');
    glows.push({ x: x + 1, y: top + 40, r: 60, color: '#ff9a3c', alpha: 0.5 });
  }
  return withGlows(b, glows);
}

function bridge(): HTMLCanvasElement {
  const b = new PixelBuffer(TILE, 80, true);
  vGradient(b, 0, 0, TILE - 1, 79, ['#2a2640', '#24203a', '#1e1b32']);
  const r = rng(13);
  for (let row = 0; row < 9; row++) {
    for (let x = row % 2 ? -6 : 0; x < TILE; x += 13 + Math.floor(r() * 4)) {
      const y = 6 + row * 8 + Math.floor(r() * 2);
      shadedBlob(b, x + 6, y, 6, 3, ['#3d3854', '#4f4968', '#625b7e', '#7a7398'], [-0.5, -0.8], 0.1, row * 100 + x);
    }
  }
  for (let x = 0; x < TILE; x++) { b.set(x, 0, '#8a82ac'); b.set(x, 1, '#5a5478'); b.set(x, 2, '#3a3552'); }
  return withGlows(b);
}

function railing(): HTMLCanvasElement {
  const b = new PixelBuffer(TILE, 70, true);
  for (const x of [60, 300]) {
    for (let y = 14; y < 70; y++) for (let px = x; px < x + 18; px++) b.set(px, y, pickTone(['#1e1a34', '#2a2546', '#363058'], (px - x) / 18, px, y));
    for (let px = x - 3; px < x + 21; px++) { b.set(px, 10, '#4a4470'); for (let y = 11; y < 15; y++) b.set(px, y, '#2a2546'); }
  }
  return withGlows(b);
}

export function createCastle(): StageTheme {
  return {
    key: 'castle',
    label: '판타지 성',
    sky: nightSky(),
    layers: [
      { canvas: farCastle(), y: 170, factor: 0.07 },
      { canvas: pines(), y: 260, factor: 0.2 },
      { canvas: castleWall(), y: 252, factor: 0.5 },
      { canvas: bridge(), y: 460, factor: 1 },
      { canvas: railing(), y: 470, factor: 1.35, front: true },
    ],
    rays: lightRays(960, 470, [{ x: 140, w: 60, alpha: 0.07 }, { x: 230, w: 30, alpha: 0.05 }], 0.5, '#c8d0ff'),
    particles: [
      { color: 0xffb347, x: [0, 960], y: [360, 470], speedX: [-6, 6], speedY: [-34, -12], lifespan: 2600, frequency: 200, alpha: 1, size: 1, add: true, drift: 0.5 },
      { color: 0xffffff, x: [0, 960], y: [0, 260], speedX: [0, 0], speedY: [0, 0], lifespan: 1400, frequency: 260, alpha: 1, size: 1, add: true, drift: 0.02 },
    ],
    headlight: 0.9,
    ambient: 0xbcb6e2,
  };
}
