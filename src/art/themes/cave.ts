/**
 * STAGE 2 후보 A — 신비로운 동굴 (발광 수정, 버섯, 포자)
 * 후보 C(동굴 속 도서관)도 이 파일의 동굴 부품을 재사용한다.
 */
import { bayer, fbm, hash, pickTone, polygon, ridge, rng, shadedBlob, vGradient } from '../brush';
import { PixelBuffer } from '../pixelBuffer';
import { crystal, LIGHT_TL, rock, TILE, WIDE } from './common';
import { type Glow, withGlows } from './glow';
import type { StageTheme } from './types';

export const CYAN = ['#164a7c', '#2b8fcf', '#6fe6ff', '#e0ffff'];
export const MAGENTA = ['#5c1f72', '#b046b8', '#ff86e6', '#ffe2fa'];
const ROCK = ['#120f2a', '#1c1840', '#272152', '#342b66', '#463a82'];

export function caveSky(): HTMLCanvasElement {
  const b = new PixelBuffer(960, 470);
  vGradient(b, 0, 0, 959, 469, ['#05061a', '#090b24', '#0e1130', '#13173c', '#191d48', '#1c2150']);
  const r = rng(12);
  const glows: Glow[] = [];
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(r() * 960);
    const y = 60 + Math.floor(r() * 360);
    b.set(x, y, i % 3 ? '#3a4c9e' : '#7aa4ff');
    if (i % 9 === 0) glows.push({ x, y, r: 26, color: i % 2 ? '#4fd8ff' : '#d06cff', alpha: 0.12 });
  }
  return withGlows(b, glows);
}

/** 천장에서 내려오는 종유석 */
export function stalactites(seed = 3): HTMLCanvasElement {
  const b = new PixelBuffer(TILE, 230, true);
  const bottomAt = (x: number) => {
    let y = 26 + fbm(x, 90, seed, TILE) * 40;
    for (let i = 0; i < 14; i++) {
      const cx = Math.floor(hash(seed, i) * TILE);
      const w = 6 + hash(seed + 1, i) * 14;
      const len = 30 + hash(seed + 2, i) * 150;
      for (const off of [-TILE, 0, TILE]) {
        const d = Math.abs(x - (cx + off));
        if (d < w) y = Math.max(y, 30 + len * (1 - d / w) ** 1.6);
      }
    }
    return y;
  };
  for (let x = 0; x < TILE; x++) {
    const bottom = Math.round(bottomAt(x));
    for (let y = 0; y <= bottom; y++) b.set(x, y, pickTone(['#06051a', '#0d0b26', '#17133a', '#221c4e'], y / Math.max(30, bottom), x, y));
    b.set(x, bottom, '#3c3178');
  }
  return withGlows(b);
}

/** 뒤쪽 동굴 벽 (바위 능선) */
export function caveWall(seed: number, y0: number, amp: number, tones: readonly string[], rim: string, glowCount = 0): HTMLCanvasElement {
  const b = new PixelBuffer(TILE, 260, true);
  ridge(b, (x) => y0 + fbm(x, 70, seed, TILE) * amp, 259, tones, 140, rim);
  const glows: Glow[] = [];
  for (let i = 0; i < glowCount; i++) {
    const x = Math.floor(hash(seed, i) * TILE);
    const y = Math.round(y0 + fbm(x, 70, seed, TILE) * amp) + 20 + Math.floor(hash(seed + 5, i) * 60);
    crystal(b, x, y, 8 + Math.floor(hash(seed + 9, i) * 10), 2, i % 2 ? MAGENTA : CYAN, 0);
    glows.push({ x, y: y - 6, r: 34, color: i % 2 ? '#c050ff' : '#38c8ff', alpha: 0.25 });
  }
  return withGlows(b, glows);
}

function crystalField(): HTMLCanvasElement {
  const b = new PixelBuffer(WIDE, 240, true);
  ridge(b, (x) => 150 + fbm(x, 110, 31, WIDE) * 50, 239, ['#2e2660', '#251e50', '#1c1740', '#151133'], 90, '#5a4aa6');
  const glows: Glow[] = [];
  const clusters: [number, string[]][] = [[120, CYAN], [330, MAGENTA], [560, CYAN], [760, CYAN], [890, MAGENTA]];
  clusters.forEach(([cx, tones], k) => {
    const base = 156 + Math.round(fbm(cx, 110, 31, WIDE) * 50);
    const r = rng(k + 40);
    const shards = 4 + Math.floor(r() * 3);
    for (let i = 0; i < shards; i++) {
      const h = 18 + Math.floor(r() * 46);
      crystal(b, cx - 16 + Math.floor(r() * 32), base + 4, h, 3 + Math.floor(r() * 4), tones, Math.round((r() - 0.5) * 12));
    }
    glows.push({ x: cx, y: base - 20, r: 80, color: tones === CYAN ? '#38d8ff' : '#e45cff', alpha: 0.32 });
  });
  return withGlows(b, glows);
}

function mushroomsAndRocks(): HTMLCanvasElement {
  const b = new PixelBuffer(WIDE, 240, true);
  const ground = 222;
  for (let x = 0; x < WIDE; x++) {
    const top = ground - Math.round(fbm(x, 50, 8, WIDE) * 12);
    for (let y = top; y < 200; y++) b.set(x, y, pickTone(ROCK.slice(1).reverse(), (y - top) / 20, x, y));
  }
  const glows: Glow[] = [];
  // 석순
  for (const [x, h, w] of [[30, 170, 18], [250, 120, 12], [470, 190, 22], [690, 140, 15], [930, 165, 18]] as const) {
    polygon(b, [[x - w, ground], [x - 2, ground - h], [x + 2, ground - h], [x + w, ground]], (px, py) =>
      pickTone(ROCK, (px - (x - w)) / (w * 2) * 0.8 + (1 - (ground - py) / h) * 0.2, px, py));
  }
  // 발광 버섯
  const r = rng(7);
  for (let i = 0; i < 9; i++) {
    const x = 30 + Math.floor(r() * (WIDE - 60));
    const s = 4 + Math.floor(r() * 6);
    const top = ground - 6 - s * 2;
    b.rect(x - 1, top + s - 1, x + 1, ground - 4, '#cfc6ee');
    shadedBlob(b, x, top + s - 2, s + 2, Math.round(s * 0.7), ['#11695c', '#1fae8c', '#5cf0c4', '#c8fff0'], LIGHT_TL);
    for (let k = x - s - 2; k <= x + s + 2; k++) if (b.get(k, top + s - 1)) b.set(k, top + s - 1, '#0c4a40');
    b.set(x - 2, top + s - 4, '#ffffff');
    glows.push({ x, y: top + s - 2, r: 26 + s * 2, color: '#59ffc8', alpha: 0.35 });
  }
  for (const x of [150, 380, 610, 820]) rock(b, x, ground + 2, 12, 8, ROCK, x, LIGHT_TL);
  return withGlows(b, glows);
}

/** 판석 길 (선택적으로 룬 문양이 희미하게 빛남) */
export function stonePath(runes: boolean): HTMLCanvasElement {
  const b = new PixelBuffer(TILE, 80, true);
  const glows: Glow[] = [];
  vGradient(b, 0, 0, TILE - 1, 79, ['#4c4578', '#423c6a', '#38325c', '#2e2a4e']);
  for (let row = 0; row < 4; row++) {
    const y0 = 4 + row * 19;
    const offset = row % 2 ? 22 : 0;
    for (let x0 = -offset; x0 < TILE; x0 += 44) {
      for (let x = x0; x < x0 + 44; x++) { b.set(x, y0, '#221e3a'); b.set(x, y0 + 1, '#5e5690'); }
      for (let y = y0; y < y0 + 19; y++) b.set(x0, y, '#221e3a');
      if (runes && hash(row, x0 + 99) > 0.82) {
        const cx = x0 + 22;
        const cy = y0 + 10;
        for (const [dx, dy] of [[0, -4], [0, 4], [-4, 0], [4, 0], [-2, -2], [2, 2], [0, 0]]) b.set(cx + dx!, cy + dy!, '#5fe0f0');
        glows.push({ x: cx, y: cy, r: 16, color: '#4fd8ff', alpha: 0.35 });
      }
    }
  }
  for (let i = 0; i < 160; i++) {
    const x = Math.floor(hash(3, i) * TILE);
    const y = Math.floor(hash(4, i) * 80);
    if (bayer(x, y) > 0.3) b.set(x, y, i % 7 ? '#2a2648' : '#6ae8c0');
  }
  for (let x = 0; x < TILE; x++) b.set(x, 0, '#6e64a8');
  return withGlows(b, glows);
}

/** 전경: 어두운 바위와 수정 조각 */
export function caveForeground(): HTMLCanvasElement {
  const b = new PixelBuffer(TILE, 70, true);
  const dark = ['#05040e', '#0b0920', '#141030', '#1f1944'];
  rock(b, 80, 69, 34, 22, dark, 5, LIGHT_TL);
  rock(b, 120, 69, 18, 12, dark, 6, LIGHT_TL);
  rock(b, 360, 69, 26, 16, dark, 7, LIGHT_TL);
  crystal(b, 98, 52, 26, 4, CYAN, -4);
  crystal(b, 372, 56, 18, 3, MAGENTA, 3);
  return withGlows(b, [{ x: 98, y: 40, r: 40, color: '#38d8ff', alpha: 0.3 }, { x: 372, y: 46, r: 30, color: '#e45cff', alpha: 0.3 }]);
}

export function createCave(): StageTheme {
  return {
    key: 'cave',
    label: '신비로운 동굴',
    sky: caveSky(),
    layers: [
      { canvas: caveWall(17, 70, 90, ['#1a163a', '#141130', '#0f0d26'], '#2e2766', 5), y: 150, factor: 0.08 },
      { canvas: stalactites(), y: 0, factor: 0.14 },
      { canvas: caveWall(19, 90, 60, ['#211b48', '#1a153c', '#141030'], '#3a3080'), y: 200, factor: 0.18 },
      { canvas: crystalField(), y: 160, factor: 0.3 },
      { canvas: mushroomsAndRocks(), y: 238, factor: 0.55 },
      { canvas: stonePath(false), y: 460, factor: 1 },
      { canvas: caveForeground(), y: 470, factor: 1.35, front: true },
    ],
    rays: null,
    particles: [
      { color: 0x8cfff0, x: [0, 960], y: [180, 470], speedX: [-6, 6], speedY: [-14, -4], lifespan: 6000, frequency: 120, alpha: 0.9, size: 1, add: true, drift: 0.5 },
      { color: 0xff9be8, x: [0, 960], y: [200, 460], speedX: [-4, 4], speedY: [-8, -2], lifespan: 5000, frequency: 520, alpha: 0.9, size: 1, add: true, drift: 0.4 },
    ],
    headlight: 1,
    ambient: 0xb8b8e8,
  };
}
