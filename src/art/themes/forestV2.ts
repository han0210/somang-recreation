/**
 * STAGE 1 숲길 v2 — 레퍼런스(울창한 픽셀 숲길) 수준을 목표로 한 시안.
 * 버스가 화면 중앙에 오는 v2 배치(도로 윗선 y≈404)에 맞춘 레이어 높이.
 */
import { fbm, hash, line, pickTone, polygon, rng, shadedBlob, vGradient } from '../brush';
import { PixelBuffer } from '../pixelBuffer';
import { fern, flower, foliage, grassClump, LIGHT_TL, rock, TILE, WIDE } from './common';
import { drawTrack } from '../train';
import { lightRays, withGlows } from './glow';
import type { StageTheme } from './types';

const LEAF = ['#163c2c', '#1f5236', '#2c6a3e', '#3f8646', '#5ea44c', '#8cc454', '#c4e46a'];
const LEAF_FAR = ['#3c6a5a', '#4a7c62', '#5a906c', '#70a478', '#8cba88'];
const BARK = ['#2e1c16', '#4a2e22', '#66402c', '#845638', '#a87048'];
const ROCK = ['#2e3848', '#46546a', '#64748a', '#8898ac', '#b4c0cc'];
const MOSS = ['#4a7a34', '#6a9c3c', '#94c050'];
const GROUND_Y = 404; // 화면 기준 도로 윗선

function sky(): HTMLCanvasElement {
  const b = new PixelBuffer(960, 420);
  vGradient(b, 0, 0, 959, 419, ['#3a8ad8', '#4e9ce2', '#68b0ea', '#88c4f0', '#acd8f4', '#d2eaf4']);
  return withGlows(b, [{ x: 120, y: 0, r: 360, color: '#fff4d0', alpha: 0.22 }]);
}

function clouds(): HTMLCanvasElement {
  const b = new PixelBuffer(WIDE, 170, true);
  const tones = ['#9ab4d4', '#bed2e8', '#dce8f4', '#f2f8fc', '#ffffff'];
  const cumulus = (cx: number, base: number, w: number, seed: number) => {
    const r = rng(seed);
    for (let i = 0; i < 7; i++) {
      const px = cx - w / 2 + (i / 6) * w + (r() - 0.5) * 10;
      const pr = Math.round(w * (0.12 + r() * 0.14) * (1 - Math.abs(i - 3) / 6));
      shadedBlob(b, Math.round(px), base - pr, pr + 6, pr + 4, tones, [-0.5, -0.85], 0.06, seed + i);
    }
    for (let x = cx - w / 2 - 6; x <= cx + w / 2 + 6; x++) for (let y = base; y < base + 8; y++) b.set(x, y, null);
    for (let x = cx - w / 2; x <= cx + w / 2; x++) if (b.get(x, base - 1)) b.set(x, base - 1, '#a8bcd8');
  };
  cumulus(160, 120, 220, 3);
  cumulus(560, 90, 150, 9);
  cumulus(820, 140, 120, 17);
  return withGlows(b);
}

function mountains(): HTMLCanvasElement {
  const b = new PixelBuffer(WIDE, 200, true);
  // 봉우리 목록 → 각 열의 윗선 = 가장 높은 봉우리 경사면. 왼쪽 위 빛이라 봉우리 왼쪽 면이 밝다
  const range = (peaks: [number, number, number][], tonesLit: string[], tonesShade: string[], rim: string) => {
    for (let x = 0; x < WIDE; x++) {
      let top = 200;
      let lit = false;
      for (const [px, py, slope] of peaks) for (const off of [-WIDE, 0, WIDE]) {
        const y = py + Math.abs(x - (px + off)) * slope + fbm(x, 24, px, WIDE) * 6;
        if (y < top) { top = y; lit = x < px + off; }
      }
      const t0 = Math.round(top);
      for (let y = t0; y < 200; y++) b.set(x, y, y === t0 ? rim : pickTone(lit ? tonesLit : tonesShade, (y - t0) / 110, x, y));
    }
  };
  range([[120, 30, 0.75], [330, 60, 0.8], [520, 20, 0.7], [760, 50, 0.75], [900, 70, 0.9]], ['#c4dcec', '#a8c8e0', '#90b4d2'], ['#8cb0cc', '#7aa0c0', '#6c92b4'], '#e4f0f8');
  range([[60, 110, 0.5], [260, 100, 0.45], [480, 120, 0.5], [690, 104, 0.48], [880, 116, 0.5]], ['#94bcc8', '#80aab8', '#7098a8'], ['#72a0b0', '#628e9e', '#56808e'], '#b4d4dc');
  return withGlows(b);
}

function farForest(): HTMLCanvasElement {
  const b = new PixelBuffer(WIDE, 190, true);
  const r = rng(41);
  for (let x = -20; x < WIDE + 20; x += 14 + Math.floor(r() * 10)) {
    const rad = 14 + Math.floor(r() * 16);
    shadedBlob(b, x, 70 + Math.floor(r() * 40), rad, Math.round(rad * 0.9), LEAF_FAR, LIGHT_TL, 0.12, x);
  }
  for (let x = 0; x < WIDE; x++) for (let y = 100; y < 190; y++) if (!b.get(x, y) || y > 110) b.set(x, y, pickTone([LEAF_FAR[1]!, LEAF_FAR[0]!, '#30584a'], (y - 100) / 90, x, y));
  return withGlows(b);
}

/** 중간 거리 나무들 */
function midTrees(): HTMLCanvasElement {
  const b = new PixelBuffer(WIDE, 330, true);
  const ground = 320;
  const trees: [number, number, number][] = [[60, 150, 52], [250, 120, 44], [420, 170, 60], [610, 130, 48], [800, 160, 56], [930, 110, 40]];
  for (const [x, h, rad] of trees) {
    for (let y = ground - h; y <= ground; y++) for (let dx = -4; dx <= 4; dx++) b.set(x + dx, y, pickTone(BARK.slice(1, 4), (dx + 4) / 8, x + dx, y));
    foliage(b, x, ground - h - rad * 0.3, rad, Math.round(rad * 0.8), LEAF.slice(1, 6), LIGHT_TL, x, 0.8);
  }
  for (let x = 0; x < WIDE; x++) for (let y = ground - 6; y < 330; y++) b.set(x, y, pickTone(['#3f7a3e', '#2f6234'], (y - ground + 6) / 16, x, y));
  return withGlows(b);
}

/** 화면 양옆을 감싸는 고목 + 바위·덤불·꽃 (레퍼런스의 커다란 나무) */
function giantTrees(): HTMLCanvasElement {
  const b = new PixelBuffer(WIDE, 420, true);
  const ground = GROUND_Y + 4;
  const giant = (cx: number, trunkW: number, seed: number) => {
    const r = rng(seed);
    // 뿌리
    for (const dir of [-1, 1]) {
      polygon(b, [[cx + dir * trunkW * 0.4, ground - 30], [cx + dir * (trunkW + 18), ground], [cx + dir * trunkW * 0.2, ground]], (x, y) => pickTone(BARK.slice(1), (x - (cx - trunkW)) / (trunkW * 2) * 0.6 + (y - ground + 30) / 60, x, y));
    }
    // 줄기 (나무껍질 세로결)
    for (let y = 70; y <= ground; y++) {
      const half = trunkW / 2 + Math.max(0, (y - (ground - 40)) * 0.3) + Math.sin(y / 23) * 2;
      for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
        const t = (x - (cx - half)) / (half * 2);
        const grain = (hash(seed, x * 3) - 0.5) * 0.25;
        b.set(x, y, pickTone(BARK, t * 0.85 + grain + 0.05, x, y, 0.5));
      }
    }
    for (let i = 0; i < 30; i++) {
      const x = Math.round(cx - trunkW / 2 + r() * trunkW);
      const y = 90 + Math.floor(r() * (ground - 110));
      line(b, x, y, x, y + 4 + Math.floor(r() * 8), BARK[0]!);
    }
    // 이끼
    for (let i = 0; i < 60; i++) {
      const x = Math.round(cx - trunkW / 2 + r() * trunkW * 0.5);
      const y = ground - 80 + Math.floor(r() * 70);
      b.set(x, y, MOSS[i % 3]!);
    }
    // 큰 가지
    for (const [dx, dy] of [[-trunkW * 2.2, -40], [trunkW * 2.4, -55], [-trunkW * 0.8, -90]] as const) {
      for (let t = -1; t <= 1; t++) line(b, cx + t, 120, cx + dx + t, 120 + dy, BARK[2]!);
    }
    // 수관
    foliage(b, cx - trunkW * 2.4, 60, 78, 50, LEAF, LIGHT_TL, seed + 1, 1.1);
    foliage(b, cx + trunkW * 2.6, 50, 84, 52, LEAF, LIGHT_TL, seed + 2, 1.1);
    foliage(b, cx, 26, 96, 46, LEAF, LIGHT_TL, seed + 3, 1.1);
  };
  giant(110, 30, 101);
  giant(700, 24, 202);
  // 밑동 주변: 바위, 덤불, 고사리, 꽃
  const rocks: [number, number, number][] = [[40, 22, 14], [200, 18, 12], [330, 14, 9], [560, 26, 16], [860, 20, 13]];
  for (const [x, rx, ry] of rocks) {
    rock(b, x, ground, rx, ry, ROCK, x, LIGHT_TL);
    for (let px = x - rx + 2; px < x + rx - 2; px++) for (let py = ground - ry * 2; py < ground - ry * 2 + 5; py++) {
      if (b.get(px, py) && b.get(px, py - 1) === null) { b.set(px, py, MOSS[1]!); b.set(px, py + 1, MOSS[0]!); }
    }
  }
  for (const [x, s] of [[260, 26], [470, 30], [640, 22], [930, 28]] as const) foliage(b, x, ground - s * 0.5, s, Math.round(s * 0.6), LEAF.slice(1, 7), LIGHT_TL, x * 3, 1);
  for (const x of [170, 400, 520, 780, 900]) fern(b, x, ground, 26, ['#2c6a3e', '#4a9a48', '#7cc456'], x % 2 ? 1 : -1, x);
  const r = rng(404);
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(r() * WIDE);
    flower(b, x, ground - 2 - Math.floor(r() * 10), 3 + Math.floor(r() * 5), ['#e8484a', '#ffffff', '#ff8fa3', '#fff2a6'][i % 4]!, '#ffd34d', '#3f8646');
  }
  return withGlows(b, [{ x: 330, y: ground - 20, r: 60, color: '#fff0b0', alpha: 0.14 }]);
}

function path(): HTMLCanvasElement {
  const b = new PixelBuffer(TILE, 80, true);
  vGradient(b, 0, 0, TILE - 1, 79, ['#efdcb0', '#e4cc9c', '#d6ba88', '#c4a676']);
  // 햇빛 얼룩
  for (let i = 0; i < 6; i++) {
    const cx = Math.floor(hash(5, i) * TILE);
    const cy = 20 + Math.floor(hash(6, i) * 46);
    for (let y = cy - 6; y <= cy + 6; y++) for (let x = cx - 22; x <= cx + 22; x++) {
      const d = ((x - cx) / 22) ** 2 + ((y - cy) / 6) ** 2;
      if (d < 1 && (1 - d) * 0.9 > hash(x, y)) b.set(x, y, '#f8ecc8');
    }
  }
  const r = rng(55);
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(r() * TILE);
    const y = 8 + Math.floor(r() * 68);
    rock(b, x, y, 1 + Math.floor(r() * 2), 1 + Math.floor(r() * 2), ['#9a8060', '#c8b088', '#e8d8b8'], i);
  }
  // 위·아래 풀 가장자리
  for (let x = 0; x < TILE; x++) {
    const h = 4 + Math.round(fbm(x, 16, 3, TILE) * 8);
    for (let y = 0; y < h; y++) b.set(x, y, pickTone(['#3f8646', '#5ea44c', '#8cc454'], 1 - y / h, x, y));
    const h2 = 2 + Math.round(fbm(x, 20, 9, TILE) * 6);
    for (let y = 79 - h2; y < 80; y++) b.set(x, y, pickTone(['#5ea44c', '#3f8646'], (y - (79 - h2)) / h2, x, y));
  }
  return withGlows(b);
}

function frontGrass(): HTMLCanvasElement {
  const b = new PixelBuffer(WIDE, 110, true);
  for (let x = 0; x < WIDE; x++) for (let y = 40; y < 110; y++) b.set(x, y, pickTone(['#4a9444', '#3a7e3c', '#2c6634', '#22522c'], (y - 40) / 70, x, y));
  for (let x = 0; x < WIDE; x++) { const t = 36 + Math.round(fbm(x, 30, 4, WIDE) * 8); for (let y = t; y < 42; y++) b.set(x, y, '#5ea44c'); b.set(x, t, '#8cc454'); }
  const tones = ['#1f5236', '#2c6a3e', '#3f8646', '#5ea44c'];
  for (const [x, h] of [[30, 50], [140, 34], [380, 44], [610, 56], [760, 38], [900, 46]] as const) grassClump(b, x, 70, h, tones, x, 20);
  for (const x of [250, 520, 840]) fern(b, x, 74, 40, ['#1f5236', '#3f8646', '#6cb850'], x % 2 ? 1 : -1, x);
  const r = rng(8);
  for (let i = 0; i < 30; i++) flower(b, Math.floor(r() * WIDE), 60 + Math.floor(r() * 30), 4 + Math.floor(r() * 6), ['#ffffff', '#e8484a', '#fff2a6'][i % 3]!, '#ffd34d', '#2c6a3e');
  return withGlows(b);
}

/**
 * 철로 지면 (열차안): 위쪽 풀둑 30px + 레일·침목·자갈 둑. 레일 윗면이 이 캔버스의 y=30.
 */
function railBed(): HTMLCanvasElement {
  const b = new PixelBuffer(TILE, 90, true);
  for (let x = 0; x < TILE; x++) {
    for (let y = 0; y < 31; y++) b.set(x, y, pickTone(['#8cc454', '#5ea44c', '#4a9444', '#3a7e3c'], y / 30, x, y));
    if (hash(3, x) > 0.75) b.set(x, 0, '#b4e57e');
  }
  const r = rng(77);
  for (let i = 0; i < 24; i++) flower(b, Math.floor(r() * TILE), 8 + Math.floor(r() * 16), 2 + Math.floor(r() * 3), ['#ffffff', '#e8484a', '#fff2a6'][i % 3]!, '#ffd34d', '#3f8646');
  b.blit(drawTrack(TILE), 0, 30);
  return withGlows(b);
}

/** @param ground 'path' = 버스용 흙길, 'rail' = 열차용 철로 */
export function createForestV2(ground: 'path' | 'rail' = 'path'): StageTheme {
  return {
    key: 'forest',
    label: '밝고 따뜻한 숲길 v2',
    sky: sky(),
    layers: [
      { canvas: clouds(), y: 6, factor: 0.03 },
      { canvas: mountains(), y: 120, factor: 0.07 },
      { canvas: farForest(), y: 216, factor: 0.15 },
      { canvas: midTrees(), y: 86, factor: 0.3 },
      { canvas: giantTrees(), y: 0, factor: 0.55 },
      ground === 'rail' ? { canvas: railBed(), y: GROUND_Y, factor: 1 } : { canvas: path(), y: GROUND_Y, factor: 1 },
      { canvas: frontGrass(), y: 430, factor: 1.3, front: true },
    ],
    rays: lightRays(960, 420, [{ x: 40, w: 50, alpha: 0.08 }, { x: 130, w: 24, alpha: 0.06 }, { x: 300, w: 60, alpha: 0.07 }], 0.55, '#fff0c0'),
    particles: [
      { color: 0xfff4c8, x: [0, 960], y: [60, 420], speedX: [-8, 6], speedY: [-6, 3], lifespan: 7000, frequency: 160, alpha: 0.9, size: 1, add: true, drift: 0.5 },
      { color: 0x8cc45a, x: [0, 960], y: [-10, 0], speedX: [-14, -4], speedY: [14, 26], lifespan: 22000, frequency: 900, alpha: 1, size: 2, add: false, drift: 0.6 },
    ],
    headlight: 0,
    ambient: 0xffffff,
  };
}
