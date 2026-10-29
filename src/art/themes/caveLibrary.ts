/** STAGE 2 후보 C — 동굴 속 고대 도서관 (동굴 + 빛나는 책 + 수정 등불) */
import { fbm, pickTone, rng, ridge } from '../brush';
import { PixelBuffer } from '../pixelBuffer';
import { CYAN, caveForeground, caveSky, caveWall, stalactites, stonePath } from './cave';
import { bookSpine, crystal, WIDE } from './common';
import { type Glow, withGlows } from './glow';
import type { StageTheme } from './types';

const GLOW_BOOKS = ['#4fd8ff', '#ffd46a', '#8cffc8', '#ff9be8'];

function carvedShelves(): HTMLCanvasElement {
  const b = new PixelBuffer(WIDE, 290, true);
  ridge(b, (x) => 20 + fbm(x, 140, 61, WIDE) * 70, 289, ['#2c2558', '#241e4a', '#1c173c', '#141030'], 160, '#4c3f94');
  const glows: Glow[] = [];
  const r = rng(9);
  // 바위를 깎아 만든 서가 칸
  for (const [x0, y0, w, h] of [[60, 90, 120, 190], [300, 70, 90, 210], [520, 100, 140, 180], [770, 80, 110, 200]] as const) {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) b.set(x, y, pickTone(['#0c0a1e', '#151030'], (y - y0) / h, x, y));
    for (let x = x0 - 2; x < x0 + w + 2; x++) { b.set(x, y0 - 1, '#5a4aa6'); b.set(x, y0 + h, '#3a3070'); }
    for (let shelfY = y0 + 34; shelfY <= y0 + h; shelfY += 36) {
      let x = x0 + 4;
      while (x < x0 + w - 6) {
        const bw = 3 + Math.floor(r() * 3);
        const bh = 18 + Math.floor(r() * 10);
        const glowing = r() < 0.18;
        const base = glowing ? GLOW_BOOKS[Math.floor(r() * GLOW_BOOKS.length)]! : ['#3a2c5c', '#4a3466', '#2c3a5c', '#5a3a4a'][Math.floor(r() * 4)]!;
        bookSpine(b, x, shelfY - 2, bw, bh, base, glowing ? '#ffffff' : '#6a5a8a', glowing ? base : '#1a1430', glowing ? '#ffffff' : '#8a7aa0');
        if (glowing) glows.push({ x: x + 1, y: shelfY - 12, r: 22, color: base, alpha: 0.4 });
        x += bw + 1;
      }
      for (let xx = x0; xx < x0 + w; xx++) { b.set(xx, shelfY - 1, '#4a3e7a'); b.set(xx, shelfY, '#2a2250'); }
    }
  }
  return withGlows(b, glows);
}

function lampsAndRoots(): HTMLCanvasElement {
  const b = new PixelBuffer(WIDE, 470, true);
  const glows: Glow[] = [];
  // 천장에서 늘어진 뿌리
  const r = rng(4);
  for (let i = 0; i < 16; i++) {
    let x = Math.floor(r() * WIDE);
    const len = 30 + Math.floor(r() * 90);
    for (let y = 0; y < len; y++) { b.set(x, y, '#3a2a30'); b.set(x + 1, y, '#5a4048'); if (r() < 0.15) x += r() < 0.5 ? -1 : 1; }
  }
  // 수정 등불 기둥
  for (const x of [200, 640]) {
    for (let y = 250; y < 470; y++) { b.set(x, y, '#2a2448'); b.set(x + 1, y, '#4a4078'); b.set(x + 2, y, '#2a2448'); }
    b.rect(x - 4, 246, x + 6, 250, '#4a4078');
    crystal(b, x + 1, 246, 22, 5, CYAN, 0);
    glows.push({ x: x + 1, y: 234, r: 80, color: '#38d8ff', alpha: 0.5 });
  }
  return withGlows(b, glows);
}

export function createCaveLibrary(): StageTheme {
  return {
    key: 'cave-library',
    label: '동굴 속 고대 도서관',
    sky: caveSky(),
    layers: [
      { canvas: caveWall(23, 60, 80, ['#1a163a', '#141130', '#0f0d26'], '#2e2766'), y: 170, factor: 0.08 },
      { canvas: stalactites(29), y: 0, factor: 0.14 },
      { canvas: carvedShelves(), y: 120, factor: 0.3 },
      { canvas: lampsAndRoots(), y: 0, factor: 0.55 },
      { canvas: stonePath(true), y: 460, factor: 1 },
      { canvas: caveForeground(), y: 470, factor: 1.35, front: true },
    ],
    rays: null,
    particles: [
      { color: 0xffd46a, x: [0, 960], y: [100, 460], speedX: [-5, 5], speedY: [-10, -2], lifespan: 6000, frequency: 160, alpha: 0.9, size: 1, add: true, drift: 0.4 },
      { color: 0x8cfff0, x: [0, 960], y: [180, 470], speedX: [-6, 6], speedY: [-12, -4], lifespan: 5000, frequency: 260, alpha: 0.9, size: 1, add: true, drift: 0.5 },
    ],
    headlight: 0.8,
    ambient: 0xc4c0ec,
  };
}
