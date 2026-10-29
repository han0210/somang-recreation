/**
 * 스테이지별 배경 타일 (가로로 반복되는 TileSprite용).
 * 레이어: 구름(느림) → 원경 → 근경 → 도로(빠름) 순서로 시차 스크롤.
 */
import type { StageId } from '../game/types';
import { shade } from './palette';
import { PixelBuffer } from './pixelBuffer';

export interface StageTheme {
  sky: string;
  skyBottom: string;
  clouds: PixelBuffer;
  far: PixelBuffer;
  near: PixelBuffer;
  road: PixelBuffer;
}

export const TILE_W = 320;

function clouds(color: string, stars: boolean): PixelBuffer {
  const b = new PixelBuffer(TILE_W, 120);
  if (stars) {
    for (let i = 0; i < 28; i++) b.set((i * 97) % TILE_W, (i * 53) % 110, i % 3 ? '#fff6c8' : '#ffffff');
  }
  const blob = (x: number, y: number, w: number) => {
    b.rect(x, y, x + w, y + 8, color);
    b.rect(x + 6, y - 6, x + w - 10, y, color);
    b.rect(x + 14, y - 10, x + w - 22, y - 6, color);
    b.rect(x, y + 8, x + w, y + 9, shade(color, -0.12));
  };
  blob(20, 40, 60);
  blob(190, 80, 46);
  return b;
}

function hills(color: string, h: number): PixelBuffer {
  const b = new PixelBuffer(TILE_W, h);
  for (let x = 0; x < TILE_W; x++) {
    const top = Math.round(h * 0.45 + Math.sin((x / TILE_W) * Math.PI * 4) * h * 0.18 + Math.sin((x / TILE_W) * Math.PI * 2) * h * 0.12);
    b.rect(x, top, x, h - 1, color);
    b.set(x, top, shade(color, 0.2));
  }
  return b;
}

function forestNear(): PixelBuffer {
  const b = new PixelBuffer(TILE_W, 160);
  const tree = (x: number, size: number, color: string) => {
    b.rect(x - 2, 160 - 40, x + 2, 159, '#7a5232');
    b.circle(x, 160 - 40 - size, size, color);
    b.circle(x - size + 3, 160 - 34 - size / 2, size - 4, color);
    b.circle(x + size - 3, 160 - 34 - size / 2, size - 4, color);
    b.circle(x - 3, 160 - 46 - size, Math.max(2, size / 3), shade(color, 0.25));
  };
  tree(30, 18, '#3e8e5a');
  tree(120, 24, '#347a4d');
  tree(210, 16, '#46a065');
  tree(285, 20, '#3e8e5a');
  for (let x = 0; x < TILE_W; x += 3) b.rect(x, 152, x + 1, 159, x % 6 ? '#5cb85c' : '#4fa36f');
  return b;
}

function libraryNear(): PixelBuffer {
  const b = new PixelBuffer(TILE_W, 160);
  const books = ['#e8554e', '#3fa7d6', '#f4d35e', '#5cb85c', '#9b5de5', '#f2a53a'];
  const shelf = (x0: number, w: number, h: number) => {
    const top = 160 - h;
    b.rect(x0, top, x0 + w, 159, '#8b5e3c');
    for (let row = top + 6; row < 150; row += 22) {
      b.rect(x0 + 4, row, x0 + w - 4, row + 15, '#5a3a24');
      for (let x = x0 + 5, i = 0; x < x0 + w - 6; x += 5, i++) {
        const bh = 10 + ((x * 7) % 5);
        b.rect(x, row + 15 - bh, x + 3, row + 15, books[(i + row) % books.length]!);
      }
      b.rect(x0 + 2, row + 16, x0 + w - 2, row + 17, '#c08a5a');
    }
  };
  shelf(10, 90, 130);
  shelf(150, 70, 100);
  // 가로등
  b.rect(250, 70, 252, 159, '#3d3a4b');
  b.rect(244, 62, 258, 70, '#3d3a4b');
  b.rect(246, 64, 256, 68, '#ffe9a8');
  return b;
}

function castleNear(): PixelBuffer {
  const b = new PixelBuffer(TILE_W, 160);
  const stone = '#6d6a8a';
  b.rect(0, 70, TILE_W - 1, 159, stone);
  for (let x = 0; x < TILE_W; x += 24) b.rect(x, 58, x + 12, 69, stone);
  for (let y = 78; y < 160; y += 12) {
    for (let x = (y / 12) % 2 ? 0 : 12; x < TILE_W; x += 24) b.rect(x, y, x + 1, y + 10, shade(stone, -0.2));
    b.rect(0, y, TILE_W - 1, y, shade(stone, -0.2));
  }
  // 횃불
  for (const x of [80, 240]) {
    b.rect(x, 96, x + 2, 112, '#5a3a24');
    b.rect(x - 1, 88, x + 3, 95, '#ff9f1c');
    b.rect(x, 85, x + 2, 89, '#ffe066');
  }
  return b;
}

function road(base: string, line: string, edge: string): PixelBuffer {
  const b = new PixelBuffer(TILE_W, 70);
  b.rect(0, 0, TILE_W - 1, 5, edge);
  b.rect(0, 6, TILE_W - 1, 69, base);
  for (let x = 0; x < TILE_W; x += 40) b.rect(x, 36, x + 20, 38, line);
  for (let i = 0; i < 20; i++) b.set((i * 71) % TILE_W, 10 + ((i * 37) % 55), shade(base, -0.15));
  return b;
}

/** 스테이지별 배경 테마 생성 */
export function createTheme(stage: StageId | 0): StageTheme {
  switch (stage) {
    case 2:
      return {
        sky: '#ffcf99', skyBottom: '#ffe6c4',
        clouds: clouds('#fff4e4', false), far: hills('#d9a679', 140), near: libraryNear(),
        road: road('#8f6450', '#f4e1c1', '#c58c62'),
      };
    case 3:
      return {
        sky: '#3b2f63', skyBottom: '#6b4f8f',
        clouds: clouds('#5e5185', true), far: hills('#2f2a4a', 140), near: castleNear(),
        road: road('#4a4458', '#b8a9d9', '#38324a'),
      };
    default:
      return {
        sky: '#8fd3ff', skyBottom: '#c9ecff',
        clouds: clouds('#ffffff', false), far: hills('#7cc69a', 140), near: forestNear(),
        road: road('#6b6b7a', '#f4f1de', '#5cb85c'),
      };
  }
}
