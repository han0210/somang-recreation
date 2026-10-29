/**
 * STAGE 2 후보 B — 기억의 도서관 (아치 창문 빛줄기, 거대한 서가, 먼지 입자)
 * 후보 C(동굴 속 도서관)도 서가 부품을 재사용한다.
 */
import { hash, pickTone, polygon, rng, vGradient } from '../brush';
import { shade } from '../palette';
import { PixelBuffer } from '../pixelBuffer';
import { bookSpine, TILE, WIDE } from './common';
import { type Glow, lightRays, withGlows } from './glow';
import type { StageTheme } from './types';

const WOOD = ['#3a2214', '#5a361f', '#74482a', '#8f5c36', '#b07a4a'];
const BOOK_COLORS = ['#a8343c', '#2f6e9c', '#d9a03a', '#3f8a5a', '#7a4aa0', '#c8603a', '#2f7f86', '#e0d2b0'];

function wallSky(): HTMLCanvasElement {
  const b = new PixelBuffer(960, 470);
  vGradient(b, 0, 0, 959, 469, ['#1e120c', '#2c1a10', '#3c2416', '#4c2e1c', '#5a3822']);
  return withGlows(b, [{ x: 480, y: 160, r: 420, color: '#ffcf80', alpha: 0.12 }]);
}

function archWindows(): HTMLCanvasElement {
  const b = new PixelBuffer(TILE, 420, true);
  const glows: Glow[] = [];
  // 기둥
  for (let x = -24; x < 24; x++) for (let y = 0; y < 420; y++) {
    b.set(x, y, pickTone(['#4a3226', '#5e4232', '#735442', '#5e4232'], (x + 24) / 48, x + 1000, y));
  }
  const cx = 240;
  const half = 64;
  const top = 50;
  const springY = top + half;
  const bottom = 360;
  const inside = (x: number, y: number, h: number) => y <= bottom && Math.abs(x - cx) <= h && (y >= springY || (x - cx) ** 2 + (y - springY) ** 2 <= h * h);
  for (let y = top - 8; y <= bottom + 8; y++) for (let x = cx - half - 8; x <= cx + half + 8; x++) {
    if (inside(x, y, half)) b.set(x, y, pickTone(['#fff7dc', '#ffeab0', '#ffd68a', '#f2b866'], (y - top) / (bottom - top), x, y));
    else if (inside(x, y - 2, half + 8)) b.set(x, y, pickTone(['#a08066', '#86664e', '#6a4e3a'], Math.abs(x - cx) / (half + 8), x, y));
  }
  // 창살
  for (let x = cx - half; x <= cx + half; x += 32) for (let y = top; y <= bottom; y++) if (inside(x, y, half)) { b.set(x, y, '#4a3020'); b.set(x + 1, y, '#4a3020'); }
  for (let y = springY + 40; y <= bottom; y += 60) for (let x = cx - half; x <= cx + half; x++) { b.set(x, y, '#4a3020'); b.set(x, y + 1, '#6a4a32'); }
  glows.push({ x: cx, y: 200, r: 200, color: '#ffd890', alpha: 0.28 });
  return withGlows(b, glows);
}

/** 책이 꽂힌 서가 한 칸 */
export function bookshelf(b: PixelBuffer, x0: number, top: number, w: number, bottom: number, seed: number, dim = 0): void {
  const wood = WOOD.map((c) => shade(c, -dim));
  for (let y = top; y <= bottom; y++) for (let x = x0; x < x0 + w; x++) b.set(x, y, pickTone(wood.slice(1, 4), (x - x0) / w, x, y));
  // 꼭대기 장식
  for (let x = x0 - 4; x < x0 + w + 4; x++) { b.set(x, top - 4, wood[4]!); for (let y = top - 3; y < top; y++) b.set(x, y, wood[2]!); }
  const r = rng(seed);
  for (let shelfY = top + 8; shelfY + 30 < bottom; shelfY += 34) {
    for (let y = shelfY; y < shelfY + 28; y++) for (let x = x0 + 5; x < x0 + w - 5; x++) b.set(x, y, wood[0]!);
    let x = x0 + 6;
    while (x < x0 + w - 10) {
      const bw = 3 + Math.floor(r() * 4);
      const bh = 16 + Math.floor(r() * 10);
      const base = shade(BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)]!, -dim);
      if (r() < 0.08) { x += 4; continue; } // 빈칸
      bookSpine(b, x, shelfY + 27, bw, bh, base, shade(base, 0.3), shade(base, -0.35), shade('#e0b04a', -dim));
      x += bw + (r() < 0.2 ? 1 : 0);
    }
    for (let x2 = x0 + 3; x2 < x0 + w - 3; x2++) { b.set(x2, shelfY + 28, wood[4]!); b.set(x2, shelfY + 29, wood[2]!); b.set(x2, shelfY + 30, wood[1]!); }
  }
}

function backShelves(): HTMLCanvasElement {
  const b = new PixelBuffer(TILE, 300, true);
  bookshelf(b, 20, 40, 120, 299, 11, 0.45);
  bookshelf(b, 170, 80, 100, 299, 12, 0.45);
  bookshelf(b, 320, 20, 130, 299, 13, 0.45);
  return withGlows(b);
}

function frontShelves(): HTMLCanvasElement {
  const b = new PixelBuffer(WIDE, 300, true);
  const glows: Glow[] = [];
  bookshelf(b, 30, 30, 150, 299, 21);
  bookshelf(b, 430, 60, 130, 299, 22);
  bookshelf(b, 740, 20, 160, 299, 23);
  // 사다리
  for (const [x, top] of [[150, 60], [860, 50]] as const) {
    for (let y = top; y < 300; y++) { b.set(x, y, '#c08a54'); b.set(x + 16, y, '#c08a54'); b.set(x + 1, y, '#8a5c36'); b.set(x + 17, y, '#8a5c36'); }
    for (let y = top + 8; y < 300; y += 14) for (let x2 = x; x2 <= x + 16; x2++) b.set(x2, y, '#d8a066');
  }
  // 촛대 가로등
  for (const x of [280, 640]) {
    for (let y = 120; y < 300; y++) { b.set(x, y, '#2a1c14'); b.set(x + 1, y, '#4a3426'); }
    b.rect(x - 8, 112, x + 9, 120, '#4a3426');
    for (const dx of [-6, 0, 6]) {
      b.rect(x + dx, 102, x + dx + 1, 111, '#f4ead0');
      b.set(x + dx, 99, '#ffe066'); b.set(x + dx + 1, 100, '#ffb340'); b.set(x + dx, 100, '#fff6c0'); b.set(x + dx, 101, '#ffb340');
    }
    glows.push({ x, y: 100, r: 70, color: '#ffbf60', alpha: 0.5 });
  }
  return withGlows(b, glows);
}

function floor(): HTMLCanvasElement {
  const b = new PixelBuffer(TILE, 80, true);
  for (let y = 0; y < 80; y++) {
    const plank = Math.floor(y / 9);
    for (let x = 0; x < TILE; x++) {
      const seam = (x + plank * 37) % 96 === 0 || y % 9 === 0;
      b.set(x, y, seam ? '#2e1a10' : pickTone(['#7a4c2c', '#6a4026', '#5a3620'], (y % 9) / 9 + hash(plank, Math.floor((x + plank * 37) / 96)) * 0.3, x, y));
    }
  }
  // 붉은 카펫 + 금색 테두리
  for (let y = 22; y < 60; y++) for (let x = 0; x < TILE; x++) {
    const edge = y < 25 || y > 56;
    b.set(x, y, edge ? (y === 22 || y === 59 ? '#7a5a20' : '#e0b04a') : pickTone(['#c0404a', '#a8343c', '#8c2a32'], (y - 25) / 32, x, y));
    if (!edge && (x % 32 === 16) && (y === 40 || y === 41)) b.set(x, y, '#e0b04a');
  }
  for (let x = 0; x < TILE; x++) b.set(x, 0, '#9a6a44');
  return withGlows(b);
}

function bookPiles(): HTMLCanvasElement {
  const b = new PixelBuffer(TILE, 70, true);
  const pile = (x: number, count: number, seed: number) => {
    const r = rng(seed);
    let y = 69;
    for (let i = 0; i < count; i++) {
      const w = 28 + Math.floor(r() * 14);
      const h = 5 + Math.floor(r() * 3);
      const dx = Math.floor((r() - 0.5) * 8);
      const c = shade(BOOK_COLORS[Math.floor(r() * BOOK_COLORS.length)]!, -0.35);
      polygon(b, [[x + dx, y - h], [x + dx + w, y - h], [x + dx + w, y], [x + dx, y]], (px, py) => (py === y - h ? shade(c, 0.25) : px > x + dx + w - 4 ? '#d8cfb4' : c));
      y -= h;
    }
  };
  pile(40, 6, 1);
  pile(300, 4, 2);
  return withGlows(b);
}

export function createLibrary(): StageTheme {
  return {
    key: 'library',
    label: '기억의 도서관',
    sky: wallSky(),
    layers: [
      { canvas: archWindows(), y: 10, factor: 0.06 },
      { canvas: backShelves(), y: 170, factor: 0.25 },
      { canvas: frontShelves(), y: 170, factor: 0.55 },
      { canvas: floor(), y: 460, factor: 1 },
      { canvas: bookPiles(), y: 472, factor: 1.35, front: true },
    ],
    rays: lightRays(960, 470, [
      { x: 140, w: 70, alpha: 0.1 }, { x: 240, w: 30, alpha: 0.08 }, { x: 610, w: 80, alpha: 0.1 }, { x: 720, w: 26, alpha: 0.07 },
    ], 0.45, '#ffdc9a'),
    particles: [
      { color: 0xffe9b8, x: [0, 960], y: [40, 460], speedX: [-5, 5], speedY: [-4, 4], lifespan: 8000, frequency: 90, alpha: 0.85, size: 1, add: true, drift: 0.3 },
    ],
    headlight: 0.15,
    ambient: 0xffeedd,
  };
}
