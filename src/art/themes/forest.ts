/** STAGE 1 — 밝고 따뜻한 숲길 (늦은 오후 햇살) */
import { bayer, fbm, hash, line, pickTone, polygon, ridge, rng, shadedBlob, vGradient } from '../brush';
import { PixelBuffer } from '../pixelBuffer';
import { crownLine, flower, grassClump, leafyTree, LIGHT_TR, rock, TILE, WIDE } from './common';
import { ditherHalo, lightRays, withGlows } from './glow';
import type { StageTheme } from './types';

const LEAF = ['#24563c', '#2f7046', '#3f8c4f', '#5cae58', '#94d26c', '#d4f08e'];
const BARK = ['#4a2f20', '#6a4430', '#8a5c3c', '#a8744a'];

function sky(): HTMLCanvasElement {
  const b = new PixelBuffer(960, 470);
  vGradient(b, 0, 0, 959, 469, ['#4aa3dc', '#5fb2e3', '#7ac1e8', '#98cfec', '#b9ddec', '#dde9dc', '#fbe7bc', '#ffdca0']);
  ditherHalo(b, 790, 92, 90, '#fff1c8', 0.55);
  ditherHalo(b, 790, 92, 46, '#fff8e0', 0.9);
  shadedBlob(b, 790, 92, 20, 20, ['#fff4d0', '#fffbea', '#ffffff'], LIGHT_TR);
  return withGlows(b, [{ x: 790, y: 92, r: 220, color: '#ffe8b0', alpha: 0.35 }]);
}

function clouds(): HTMLCanvasElement {
  const b = new PixelBuffer(TILE, 160, true);
  const tones = ['#c3d3e6', '#dbe6f2', '#eef4fa', '#ffffff'];
  const cloud = (cx: number, cy: number, w: number, seed: number) => {
    const r = rng(seed);
    shadedBlob(b, cx, cy, w, Math.round(w * 0.22), tones, [0.4, -0.9], 0.1, seed);
    for (let i = 0; i < 4; i++) {
      const px = Math.round(cx - w * 0.6 + (i / 3) * w * 1.2);
      const pr = Math.round(w * (0.28 + r() * 0.18));
      shadedBlob(b, px, Math.round(cy - pr * 0.5), pr, Math.round(pr * 0.8), tones, [0.4, -0.9], 0.12, seed + i);
    }
    // 노을빛 아랫면
    for (let x = cx - w; x <= cx + w; x++) for (let y = cy; y <= cy + w * 0.25; y++) {
      if (b.get(x, y) && !b.get(x, y + 1)) { b.set(x, y, '#f6dcc0'); b.set(x, y - 1, '#e9d6cf'); }
    }
  };
  cloud(90, 70, 52, 3);
  cloud(300, 112, 36, 9);
  cloud(420, 46, 26, 17);
  return withGlows(b);
}

function mountains(): HTMLCanvasElement {
  const b = new PixelBuffer(TILE, 210, true);
  ridge(b, (x) => 40 + fbm(x, 160, 11, TILE) * 110, 209, ['#a9cde0', '#97bfd5', '#88b2ca'], 120, '#d8ecf4');
  ridge(b, (x) => 105 + fbm(x, 96, 23, TILE) * 70, 209, ['#89bac6', '#77abb9', '#6a9dac'], 90, '#bfe0e6');
  return withGlows(b);
}

function treelineFar(): HTMLCanvasElement {
  const b = new PixelBuffer(TILE, 170, true);
  crownLine(b, 92, 46, 12, 26, ['#5e937e', '#6aa38a', '#78b296', '#8ec2a4', '#b0d8bc'], null, 41);
  return withGlows(b);
}

function treelineNear(): HTMLCanvasElement {
  const b = new PixelBuffer(WIDE, 190, true);
  crownLine(b, 104, 50, 14, 32, ['#2f6a48', '#3d7d52', '#4f925a', '#68a862', '#93c874'], '#3a2a24', 57);
  return withGlows(b);
}

function nearTrees(): HTMLCanvasElement {
  const b = new PixelBuffer(WIDE, 310, true);
  const ground = 270;
  // 풀둑 (그늘진 아랫부분 + 빛 받는 윗선)
  for (let x = 0; x < WIDE; x++) {
    const top = ground - 4 + Math.round(fbm(x, 60, 9, WIDE) * 10);
    for (let y = top; y < 310; y++) b.set(x, y, pickTone(['#8fcb62', '#78b752', '#62a044', '#4f8a38', '#447a31'], (y - top) / 40, x, y));
    b.set(x, top, '#b2e47c');
  }
  // 나무 그림자(지면 AO)
  const trees: [number, number, number][] = [[90, 210, 52], [255, 150, 34], [430, 250, 64], [610, 175, 40], [800, 225, 56], [905, 140, 30]];
  for (const [cx, , rad] of trees) {
    for (let x = cx - rad; x <= cx + rad; x++) for (let y = ground - 2; y < ground + 8; y++) {
      const t = 1 - Math.abs(x - cx) / rad;
      if (b.get(x, y) && t * 0.8 > bayer(x, y)) b.set(x, y, '#4a8436');
    }
  }
  trees.forEach(([cx, h, rad], i) => leafyTree(b, cx, ground + 2, h, rad, LEAF, BARK, 100 + i * 37));
  // 덤불·고사리·버섯
  for (const [x, s] of [[170, 18], [340, 14], [520, 20], [700, 15], [870, 17]] as const) {
    shadedBlob(b, x, ground - 4, s, Math.round(s * 0.62), LEAF.slice(0, 5), LIGHT_TR, 0.3, x);
  }
  for (const x of [190, 548, 720]) {
    b.rect(x, ground + 1, x + 1, ground + 4, '#efe2c8');
    shadedBlob(b, x + 1, ground, 3, 2, ['#a8302c', '#d8483c', '#ff7a5c'], LIGHT_TR);
    b.set(x, ground - 1, '#ffffff');
  }
  // 나무 표지판 (소망부 방향)
  b.rect(372, ground - 30, 374, ground + 4, '#6a4430');
  polygon(b, [[352, ground - 40], [392, ground - 40], [400, ground - 33], [392, ground - 26], [352, ground - 26]], (x, y) => pickTone(['#8a5c3c', '#b07a4c', '#c99460'], (y - (ground - 40)) / 14, x, y));
  line(b, 358, ground - 33, 388, ground - 33, '#5a3a26');
  // 꽃
  const r = rng(404);
  for (let i = 0; i < 60; i++) {
    const x = Math.floor(r() * WIDE);
    flower(b, x, ground + 8 + Math.floor(r() * 26), 2 + Math.floor(r() * 3), ['#ff9fb2', '#fff2a6', '#ffffff', '#c9a6ff'][i % 4]!, '#ffd34d', '#4f8a38');
  }
  // 햇빛 얼룩 (나뭇잎 사이로 떨어지는 빛)
  return withGlows(b, [
    { x: 330, y: ground + 12, r: 40, color: '#fff0b0', alpha: 0.18 },
    { x: 700, y: ground + 16, r: 54, color: '#fff0b0', alpha: 0.16 },
  ]);
}

function road(): HTMLCanvasElement {
  const b = new PixelBuffer(TILE, 80, true);
  vGradient(b, 0, 6, TILE - 1, 79, ['#e2b67c', '#d4a66c', '#c4955e', '#b38552']);
  // 바퀴 자국
  for (let x = 0; x < TILE; x++) {
    for (const y0 of [26, 54]) {
      const w = 3 + Math.round(fbm(x, 30, y0, TILE) * 2);
      for (let y = y0; y < y0 + w; y++) b.set(x, y, pickTone(['#a87a4a', '#9a6c40'], (y - y0) / w, x, y));
    }
  }
  // 자갈과 그림자
  const r = rng(55);
  for (let i = 0; i < 46; i++) {
    const x = Math.floor(r() * TILE);
    const y = 12 + Math.floor(r() * 62);
    rock(b, x, y, 1 + Math.floor(r() * 2), 1 + Math.floor(r() * 2), ['#9a7048', '#d8bc8e', '#f0dcb4'], i);
    b.set(x, y + 1, '#9a6c40');
  }
  // 위쪽 풀 가장자리
  for (let x = 0; x < TILE; x++) {
    const h = 3 + Math.round(fbm(x, 12, 3, TILE) * 6);
    for (let y = 0; y < h + 4; y++) b.set(x, y + 2, pickTone(['#9ad66a', '#73b552', '#5a9a42'], y / (h + 4), x, y));
    if (hash(8, x) > 0.7) b.set(x, 1, '#b4e57e');
  }
  return withGlows(b);
}

function foreground(): HTMLCanvasElement {
  const b = new PixelBuffer(TILE, 64, true);
  const tones = ['#264f30', '#2f6038', '#3b7444', '#4f8c50'];
  grassClump(b, 60, 63, 46, tones, 1, 22);
  grassClump(b, 84, 63, 30, tones, 2, 12);
  grassClump(b, 330, 63, 38, tones, 3, 18);
  flower(b, 70, 40, 10, '#ffffff', '#ffd34d', '#2f6038');
  flower(b, 338, 44, 12, '#ffd6e0', '#ffb347', '#2f6038');
  return withGlows(b);
}

export function createForest(): StageTheme {
  return {
    key: 'forest',
    label: '밝고 따뜻한 숲길',
    sky: sky(),
    layers: [
      { canvas: clouds(), y: 10, factor: 0.04 },
      { canvas: mountains(), y: 200, factor: 0.1 },
      { canvas: treelineFar(), y: 236, factor: 0.16 },
      { canvas: treelineNear(), y: 268, factor: 0.28 },
      { canvas: nearTrees(), y: 168, factor: 0.5 },
      { canvas: road(), y: 460, factor: 1 },
      { canvas: foreground(), y: 476, factor: 1.35, front: true },
    ],
    rays: lightRays(960, 470, [
      { x: 600, w: 40, alpha: 0.09 }, { x: 668, w: 18, alpha: 0.07 }, { x: 724, w: 52, alpha: 0.08 }, { x: 812, w: 26, alpha: 0.06 },
    ], -0.62, '#ffe7a8'),
    particles: [
      { color: 0xfff4c8, x: [0, 960], y: [80, 440], speedX: [-8, 6], speedY: [-6, 3], lifespan: 7000, frequency: 160, alpha: 0.9, size: 1, add: true, drift: 0.5 },
      { color: 0x8cc45a, x: [0, 960], y: [-10, 0], speedX: [-14, -4], speedY: [14, 26], lifespan: 22000, frequency: 1100, alpha: 1, size: 2, add: false, drift: 0.6 },
    ],
    headlight: 0,
    ambient: 0xffffff,
  };
}
