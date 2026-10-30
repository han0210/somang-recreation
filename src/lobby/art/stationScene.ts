/**
 * 로비 배경: 밤의 판타지 기차역 (960 × 540 원본 픽셀, 프로젝터에서 2배).
 * 승인 레퍼런스(design-references/lobby/lobby-approved.png)의 구도를 따른다:
 *   하늘·구름 → 먼 산과 절벽 위 성(폭포) → 왼쪽 언덕 마을 → 돌 수로교(아케이드) → 나무
 *   → 왼쪽 나무 역사(소망역 간판) / 가운데 포털 아치 / 오른쪽 객차
 *   → 난간 → 등불 비친 돌길(걷는 곳) → 아치 돌다리와 아래 강·먼 마을
 * 움직이는 부분(포털 소용돌이, 등불 빛, 물 반짝임)은 animatedLayers에서 매 프레임 따로 그린다.
 * 모든 좌표는 geometry.ts의 월드 좌표와 같다.
 */
import { hash, pickTone, shadedBlob } from '../../art/brush';
import { PixelBuffer } from '../../art/pixelBuffer';
import { GROUND_Y, PORTAL_X, WORLD_H, WORLD_W } from '../geometry';

// ── 레퍼런스에서 뽑은 색 ──
export const C = {
  sky: ['#0e2a72', '#123582', '#183f92', '#1f4aa2', '#2754ae', '#305fb8', '#3b6cc2'],
  cloud: ['#2a4f9e', '#3a64b8', '#5280cc', '#76a0dc'],
  far: ['#173572', '#1b3d82', '#22488f'],
  cliff: ['#14294f', '#1b3560', '#23426f', '#2d5080'],
  castleWall: ['#1e3358', '#2a4270', '#36528a'],
  roof: ['#1a2a52', '#243a6a', '#2f4a80'],
  window: ['#f7c66a', '#ffe7a0'],
  water: ['#2f78d8', '#59a3ef', '#a9d8ff'],
  forest: ['#0f2338', '#152d45', '#1d3a50'],
  aqueduct: ['#232c5e', '#2d3770', '#3a437e', '#4b5590', '#5c66a0'],
  archVoid: ['#0f1f48', '#16295a'],
  leaf: ['#122628', '#18322f', '#21423a', '#2c5444'],
  leafLit: ['#22403a', '#3a5a40', '#6a7a44', '#b0a050'],
  wood: ['#2c1a20', '#3e2730', '#523640', '#6b4a4e'],
  plank: ['#5a3a2a', '#74503a', '#8e6848', '#a88456'],
  fence: ['#2e2028', '#42323b', '#56434c'],
  stone: ['#3a3048', '#4a3f5c', '#594c6c', '#6b5d7e', '#7e7090'],
  stoneLit: ['#8a6a6c', '#b88470', '#e0a07c', '#f4bc84'],
  path: ['#4d4259', '#5d5068', '#6f6078'],
  arch: ['#6a5a58', '#8a7468', '#a88c78', '#c4a68a', '#dcc2a0'],
  train: ['#4a1c22', '#6a2a2e', '#7a3333', '#94443c', '#ac5a48'],
  trainRoof: ['#1f2440', '#2c3456', '#3c4a74', '#4b6cb4'],
  trainWin: ['#c47a30', '#ebaf58', '#f7d58a', '#fff0c0'],
  gold: ['#8a5a14', '#c8902a', '#f2c94c', '#fff0a0'],
  river: ['#1d4f9a', '#2a6fc0', '#3690e4', '#7cc0f4'],
  vine: ['#2d4a2a', '#3f6b3a', '#5f8f3f', '#8fb24f'],
  outline: '#1a1424',
} as const;

/** 고정 배치 (레퍼런스 비율을 960 × 540으로 옮긴 값) */
export const LAYOUT = {
  aqueductTop: 156,
  aqueductBottom: 262,
  fenceTop: 326,
  walkTop: 356, // 돌길 윗면
  parapetTop: 382, // 다리 난간돌
  bridgeTop: 394,
  portal: { x0: PORTAL_X - 118, x1: PORTAL_X + 118, archTop: 132, openX0: PORTAL_X - 62, openX1: PORTAL_X + 62, openTop: 214, openBottom: 344, signY: 168 },
  lamps: [
    { x: 46, top: 200, tall: true },
    { x: PORTAL_X - 92, top: 206, tall: true },
    { x: PORTAL_X + 92, top: 206, tall: true },
    { x: PORTAL_X - 128, top: 256, tall: false },
    { x: PORTAL_X + 128, top: 256, tall: false },
    { x: 940, top: 200, tall: true },
  ],
  train: { x0: 724, y0: 168, x1: 1000, y1: 344 },
  station: { x0: 0, x1: 176, roofY: 158 },
  bridgeArches: [{ cx: 120, w: 150 }, { cx: 470, w: 170 }, { cx: 820, w: 150 }],
} as const;

const R = (x: number) => Math.round(x);

/** 별 */
function stars(b: PixelBuffer) {
  for (let i = 0; i < 160; i++) {
    const x = R(hash(11, i) * WORLD_W);
    const y = R(hash(12, i) * 150);
    const big = hash(13, i) > 0.9;
    b.set(x, y, hash(14, i) > 0.5 ? '#e8f0ff' : '#fff6d0');
    if (big) { b.set(x - 1, y, '#8aa6e8'); b.set(x + 1, y, '#8aa6e8'); b.set(x, y - 1, '#8aa6e8'); b.set(x, y + 1, '#8aa6e8'); }
  }
}

/** 뭉게구름 한 무더기 */
function cloud(b: PixelBuffer, cx: number, cy: number, w: number, seed: number) {
  const n = Math.max(3, R(w / 22));
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = R(cx - w / 2 + t * w);
    const lift = Math.sin(t * Math.PI) * 14 + hash(seed, i) * 8;
    const r = R(10 + Math.sin(t * Math.PI) * 10 + hash(seed + 1, i) * 6);
    shadedBlob(b, x, R(cy - lift), r + 4, r, C.cloud, [-0.3, -0.9], 0.12, seed + i);
  }
}

/** 산·절벽 실루엣 */
function ridgeFill(b: PixelBuffer, x0: number, x1: number, top: (x: number) => number, bottom: number, tones: readonly string[], depth: number, rim?: string) {
  for (let x = x0; x <= x1; x++) {
    const t0 = R(top(x));
    for (let y = Math.max(0, t0); y <= bottom; y++) b.set(x, y, y === t0 && rim ? rim : pickTone(tones, (y - t0) / depth, x, y, 0.5));
  }
}

/** 박공지붕 집 (창문 불빛) */
function house(b: PixelBuffer, x: number, ground: number, w: number, h: number, seed: number, wall: readonly string[] = C.castleWall) {
  b.rect(x, ground - h, x + w - 1, ground, wall[1]!);
  b.rect(x, ground - h, x, ground, wall[2]!);
  b.rect(x + w - 2, ground - h, x + w - 1, ground, wall[0]!);
  const peak = R(w / 2) + 2;
  for (let i = 0; i <= peak; i++) b.rect(x - 2 + i, ground - h - peak + i, x + w + 1 - i, ground - h - peak + i, i < 2 ? C.roof[2]! : C.roof[1]!);
  for (let wy = ground - h + 3; wy < ground - 2; wy += 6) for (let wx = x + 2; wx < x + w - 3; wx += 5) {
    if (hash(seed, wx * 31 + wy) > 0.35) { b.rect(wx, wy, wx + 1, wy + 2, C.window[0]!); b.set(wx, wy, C.window[1]!); }
  }
}

/** 원뿔 지붕 탑 */
function tower(b: PixelBuffer, cx: number, ground: number, w: number, h: number, seed: number) {
  const x = cx - R(w / 2);
  b.rect(x, ground - h, x + w - 1, ground, C.castleWall[1]!);
  b.rect(x, ground - h, x + 1, ground, C.castleWall[2]!);
  b.rect(x + w - 2, ground - h, x + w - 1, ground, C.castleWall[0]!);
  const roofH = R(w * 1.3);
  for (let i = 0; i <= roofH; i++) {
    const half = R((w / 2 + 2) * (i / roofH));
    b.rect(cx - half, ground - h - roofH + i, cx + half, ground - h - roofH + i, i % 5 === 0 ? C.roof[2]! : C.roof[1]!);
  }
  for (let wy = ground - h + 4; wy < ground - 3; wy += 7) if (hash(seed, wy) > 0.3) b.rect(cx - 1, wy, cx, wy + 2, C.window[0]!);
}

/** 오른쪽 절벽 위 성과 폭포 */
function castleCliff(b: PixelBuffer) {
  // 절벽
  ridgeFill(b, 600, 959, (x) => 120 - Math.min(40, (x - 600) * 0.4) + Math.sin(x * 0.07) * 4, 270, C.cliff, 120, C.cliff[3]);
  // 성
  const g = 92;
  [[680, 12, 26], [700, 16, 40], [724, 12, 30], [760, 18, 52], [792, 12, 34], [830, 16, 44], [860, 12, 30], [900, 14, 38], [935, 12, 30]]
    .forEach(([cx, w, h], i) => tower(b, cx!, g + (i % 2) * 6, w!, h!, i + 3));
  for (const [x, w, h] of [[690, 22, 18], [736, 24, 22], [800, 26, 20], [868, 30, 22], [912, 22, 16]] as const) house(b, x, g + 8, w, h, x);
  // 성벽 아래 경사
  ridgeFill(b, 650, 959, (x) => 100 + Math.sin(x * 0.11) * 3, 112, C.cliff, 30);
  // 폭포 (반짝임은 애니메이션 층)
  for (let y = 104; y < 200; y++) for (let x = 742; x <= 752; x++) {
    b.set(x, y, pickTone(C.water, 0.4 + Math.sin((x * 3 + y) * 0.7) * 0.3, x, y, 0.6));
  }
  for (let x = 734; x <= 760; x++) for (let y = 196; y < 206; y++) b.set(x, y, pickTone([C.cliff[3]!, C.water[1]!, C.water[2]!], hash(5, x * 13 + y) * 0.9, x, y));
}

/** 왼쪽 언덕 위 마을 */
function hillVillage(b: PixelBuffer) {
  ridgeFill(b, 250, 520, (x) => 128 + Math.cos((x - 380) / 90) * -18 + Math.sin(x * 0.09) * 3, 200, C.far, 60, C.far[2]);
  for (const [x, w, h] of [[300, 18, 14], [322, 22, 20], [350, 16, 12], [372, 24, 18], [402, 18, 14], [426, 20, 16]] as const) house(b, x, 126 + (x % 3), w, h, x);
  tower(b, 392, 112, 10, 26, 7);
}

/** 먼 숲 띠 (침엽수 실루엣) */
function forestBand(b: PixelBuffer, base: number) {
  for (let x = -4; x < WORLD_W + 4; x += 7) {
    const h = 14 + hash(21, x) * 20;
    for (let i = 0; i < h; i++) {
      const half = R((i / h) * 5) + 1;
      b.rect(x - half, base - h + i, x + half, base - h + i, pickTone(C.forest, i / h, x, base - h + i, 0.5));
    }
  }
  b.rect(0, base, WORLD_W - 1, LAYOUT.aqueductTop + 30, C.forest[0]!);
}

/** 돌 수로교(아케이드): 레퍼런스 가운데 배경의 긴 아치 다리 */
function aqueduct(b: PixelBuffer) {
  const top = LAYOUT.aqueductTop;
  const bottom = LAYOUT.aqueductBottom;
  // 상판
  for (let x = 0; x < WORLD_W; x++) {
    b.set(x, top, C.aqueduct[4]!);
    b.set(x, top + 1, C.aqueduct[3]!);
    for (let y = top + 2; y < top + 14; y++) b.set(x, y, (x + (y > top + 7 ? 9 : 0)) % 18 === 0 || y === top + 7 ? C.aqueduct[1]! : C.aqueduct[2]!);
    b.set(x, top + 14, C.aqueduct[0]!);
  }
  // 아치들
  const span = 64;
  for (let ax = -20; ax < WORLD_W + span; ax += span) {
    const pillarW = 14;
    const cx = ax + span / 2;
    const r = (span - pillarW) / 2;
    for (let y = top + 15; y <= bottom; y++) for (let x = ax; x < ax + span; x++) {
      const dx = x - cx;
      const archY = top + 15 + 16; // 아치가 시작하는 높이
      const inside = Math.abs(dx) < r && (y > archY || (archY - y) ** 2 + dx * dx < r * r);
      if (inside) {
        b.set(x, y, pickTone(C.archVoid, (y - top) / 90, x, y));
      } else {
        const bricks = (y - top) % 8 === 0 || (x + ((y - top) >> 3) * 5) % 11 === 0;
        const lit = Math.abs(dx) >= r && Math.abs(dx) < r + 2 ? C.aqueduct[3]! : C.aqueduct[2]!;
        b.set(x, y, bricks ? C.aqueduct[1]! : lit);
      }
    }
    // 아치 돌 테두리
    for (let a = 0; a <= 40; a++) {
      const ang = Math.PI + (a / 40) * Math.PI;
      const x = R(cx + Math.cos(ang) * (r + 1));
      const y = R(top + 31 + Math.sin(ang) * (r + 1));
      b.set(x, y, C.aqueduct[4]!);
    }
  }
}

/** 둥근 활엽수 */
function tree(b: PixelBuffer, cx: number, base: number, size: number, seed: number, lit = 0) {
  b.rect(cx - 2, base - R(size * 0.5), cx + 2, base, C.wood[1]!);
  b.rect(cx - 2, base - R(size * 0.5), cx - 1, base, C.wood[2]!);
  const tones = lit !== 0 ? [C.leaf[0], C.leaf[2], C.leafLit[1], C.leafLit[2]] : C.leaf;
  for (let i = 0; i < 7; i++) {
    const ox = R((hash(seed, i) - 0.5) * size * 0.9);
    const oy = R(-size * 0.55 - hash(seed + 1, i) * size * 0.5);
    const r = R(size * (0.22 + hash(seed + 2, i) * 0.12));
    shadedBlob(b, cx + ox, base + oy, r, R(r * 0.85), tones, lit !== 0 ? [lit, -0.6] : [-0.5, -0.8], 0.25, seed + i * 7);
  }
}

/** 꽃 덤불 (노랑·분홍 꽃) */
function flowerBush(b: PixelBuffer, cx: number, base: number, w: number, seed: number) {
  shadedBlob(b, cx, base - 6, R(w / 2), 8, C.leafLit, [0, -1], 0.4, seed);
  for (let i = 0; i < w; i++) {
    const x = R(cx - w / 2 + hash(seed, i) * w);
    const y = R(base - 12 + hash(seed + 3, i) * 10);
    if (b.get(x, y)) b.set(x, y, ['#ffd86a', '#ffb3c8', '#ffffff', '#ff8fa8'][i % 4]!);
  }
}

/** 왼쪽 역사: 나무 지붕보·기둥·벤치 (간판 글자는 캔버스 단계에서) */
function station(b: PixelBuffer) {
  const { roofY, x1 } = LAYOUT.station;
  // 지붕 판
  for (let x = 0; x <= x1 + 6; x++) {
    for (let y = roofY - 8; y <= roofY + 2; y++) b.set(x, y, y < roofY - 5 ? C.wood[3]! : y === roofY + 2 ? C.wood[0]! : C.wood[2]!);
    if (x % 12 === 0) b.rect(x, roofY - 8, x, roofY + 1, C.wood[1]!);
  }
  // 서까래 끝
  for (let x = 4; x <= x1; x += 24) b.rect(x, roofY + 3, x + 3, roofY + 6, C.wood[1]!);
  // 기둥
  for (const px of [14, 150]) {
    b.rect(px, roofY + 3, px + 7, LAYOUT.walkTop, C.wood[2]!);
    b.rect(px, roofY + 3, px + 1, LAYOUT.walkTop, C.wood[3]!);
    b.rect(px + 6, roofY + 3, px + 7, LAYOUT.walkTop, C.wood[1]!);
  }
  // 대각 버팀
  for (let i = 0; i < 22; i++) { b.rect(22 + i, roofY + 3 + i, 23 + i, roofY + 4 + i, C.wood[1]!); b.rect(149 - i, roofY + 3 + i, 150 - i, roofY + 4 + i, C.wood[1]!); }
  // 간판 판 (사슬)
  const sx0 = 52;
  const sx1 = 140;
  b.rect(sx0 + 10, roofY + 3, sx0 + 10, roofY + 12, C.fence[0]!);
  b.rect(sx1 - 10, roofY + 3, sx1 - 10, roofY + 12, C.fence[0]!);
  for (let y = roofY + 12; y <= roofY + 40; y++) for (let x = sx0; x <= sx1; x++) {
    const border = y === roofY + 12 || y === roofY + 40 || x === sx0 || x === sx1;
    const inner = y === roofY + 13 || y === roofY + 39 || x === sx0 + 1 || x === sx1 - 1;
    b.set(x, y, border ? C.wood[0]! : inner ? C.plank[3]! : (y - roofY) % 7 === 0 ? C.plank[1]! : C.plank[2]!);
  }
  // 벤치 + 꽃바구니
  const bY = LAYOUT.walkTop - 4;
  b.rect(0, bY - 14, 30, bY - 12, C.plank[2]!);
  b.rect(0, bY - 11, 30, bY - 10, C.plank[1]!);
  b.rect(0, bY - 22, 30, bY - 20, C.plank[2]!);
  for (const lx of [3, 26]) b.rect(lx, bY - 10, lx + 2, bY, C.wood[1]!);
  flowerBush(b, 8, bY - 22, 18, 91);
}

/** 가로등 기둥 (불빛은 애니메이션 층). top = 등 머리 윗끝 */
function lampPost(b: PixelBuffer, x: number, top: number) {
  const base = LAYOUT.walkTop + 2;
  const iron = ['#16121c', '#241e2c', '#363044'] as const;
  // 기둥 (가늘게 시작해 받침에서 넓어짐)
  b.rect(x - 2, top + 30, x + 2, base, iron[1]);
  b.rect(x - 2, top + 30, x - 2, base, iron[2]);
  b.rect(x - 3, top + 40, x + 3, top + 42, iron[2]);
  b.rect(x - 6, base - 10, x + 6, base, iron[1]);
  b.rect(x - 5, base - 13, x + 5, base - 11, iron[2]);
  b.rect(x - 6, base - 10, x - 5, base, iron[2]);
  // 등 머리: 지붕 → 유리 → 받침
  b.set(x, top - 4, iron[2]);
  b.rect(x - 1, top - 3, x + 1, top - 2, iron[1]);
  for (let i = 0; i < 5; i++) b.rect(x - 3 - i * 2, top - 1 + i, x + 3 + i * 2, top - 1 + i, i === 4 ? iron[2] : iron[1]);
  b.rect(x - 9, top + 4, x - 8, top + 22, iron[1]);
  b.rect(x + 8, top + 4, x + 9, top + 22, iron[1]);
  for (let y = top + 4; y <= top + 22; y++) for (let xx = x - 7; xx <= x + 7; xx++) {
    const d = Math.abs(xx - x) / 7 + Math.abs(y - (top + 13)) / 12;
    b.set(xx, y, d < 0.45 ? '#fff6c8' : d < 0.8 ? '#ffe08a' : '#f5b04a');
  }
  b.rect(x - 1, top + 4, x + 1, top + 22, '#2a2232'); // 유리 칸살
  b.set(x, top + 12, '#fff6c8');
  b.rect(x - 10, top + 23, x + 10, top + 25, iron[1]);
  b.rect(x - 6, top + 26, x + 6, top + 29, iron[0]);
}

/** 오른쪽 객차 (구원열차: 이야기 속 열차) */
function trainCar(b: PixelBuffer) {
  const { x0, y0, y1 } = LAYOUT.train;
  const x1 = WORLD_W + 30;
  const roofH = 18;
  // 지붕 (둥근)
  for (let y = y0; y < y0 + roofH; y++) {
    const inset = Math.max(0, 6 - (y - y0)) * 2;
    for (let x = x0 + inset; x < x1; x++) b.set(x, y, pickTone(C.trainRoof, 1 - (y - y0) / roofH, x, y, 0.4));
  }
  // 지붕 장치
  b.rect(x0 + 110, y0 - 10, x0 + 190, y0 - 2, C.trainRoof[1]!);
  b.rect(x0 + 110, y0 - 10, x0 + 190, y0 - 9, C.trainRoof[3]!);
  for (let x = x0 + 120; x < x0 + 186; x += 12) b.rect(x, y0 - 14, x + 2, y0 - 11, C.trainRoof[2]!);
  // 몸체
  const bodyTop = y0 + roofH;
  const bodyBot = y1 - 26;
  for (let y = bodyTop; y <= bodyBot; y++) for (let x = x0; x < x1; x++) {
    const t = 0.85 - (y - bodyTop) / (bodyBot - bodyTop) * 0.6;
    b.set(x, y, pickTone(C.train, t, x, y, 0.3));
  }
  b.rect(x0, bodyTop, x0 + 2, bodyBot, C.train[0]!);
  // 띠
  b.rect(x0, bodyTop + 4, x1, bodyTop + 5, C.gold[1]!);
  b.rect(x0, bodyBot - 22, x1, bodyBot - 21, C.gold[1]!);
  // 문 (십자 창)
  const dx = x0 + 16;
  b.rect(dx, bodyTop + 10, dx + 26, bodyBot, C.train[1]!);
  b.rect(dx + 1, bodyTop + 11, dx + 25, bodyBot - 1, C.train[3]!);
  b.rect(dx + 5, bodyTop + 16, dx + 21, bodyTop + 52, C.trainWin[1]!);
  b.rect(dx + 12, bodyTop + 20, dx + 14, bodyTop + 46, C.trainWin[3]!);
  b.rect(dx + 8, bodyTop + 28, dx + 18, bodyTop + 30, C.trainWin[3]!);
  // 창문들
  for (let wx = x0 + 56; wx < x1; wx += 58) {
    b.rect(wx - 2, bodyTop + 12, wx + 46, bodyTop + 58, C.train[0]!);
    for (let y = bodyTop + 14; y <= bodyTop + 56; y++) for (let x = wx; x <= wx + 44; x++) {
      b.set(x, y, pickTone(C.trainWin, 0.25 + (y - bodyTop - 14) / 60 + Math.sin((x - wx) * 0.3) * 0.08, x, y, 0.5));
    }
    b.rect(wx + 21, bodyTop + 14, wx + 23, bodyTop + 56, C.train[1]!);
  }
  // 하부·바퀴
  b.rect(x0 + 4, bodyBot + 1, x1, bodyBot + 8, '#241a22');
  for (let wx = x0 + 30; wx < x1; wx += 46) {
    for (let a = 0; a < 64; a++) {
      const ang = (a / 64) * Math.PI * 2;
      for (let r = 0; r <= 10; r++) {
        const x = R(wx + Math.cos(ang) * r);
        const y = R(bodyBot + 16 + Math.sin(ang) * r);
        b.set(x, y, r > 8 ? '#3a3042' : r > 6 ? '#1a141e' : r < 2 ? '#5a5068' : '#2a2232');
      }
    }
  }
  b.rect(x0, y1 - 2, x1, y1, '#1a141e');
}

/** 난간 (캐릭터 뒤) */
function fence(b: PixelBuffer, from: number, to: number) {
  const top = LAYOUT.fenceTop;
  for (let x = from; x <= to; x++) {
    b.set(x, top + 4, C.fence[2]!);
    b.set(x, top + 5, C.fence[1]!);
    b.set(x, top + 6, C.fence[0]!);
    b.set(x, top + 16, C.fence[2]!);
    b.set(x, top + 17, C.fence[1]!);
    if ((x - from) % 20 === 0) {
      b.rect(x, top, x + 3, LAYOUT.walkTop - 1, C.fence[1]!);
      b.rect(x, top, x, LAYOUT.walkTop - 1, C.fence[2]!);
      b.rect(x - 1, top - 1, x + 4, top, C.fence[2]!);
    }
  }
}

/** 등불 거리에 따른 돌길 밝기 (0~1) */
export function lampLight(x: number): number {
  let best = 0;
  for (const l of LAYOUT.lamps) best = Math.max(best, Math.max(0, 1 - Math.abs(x - l.x) / (l.tall ? 120 : 80)));
  const portal = Math.max(0, 1 - Math.abs(x - PORTAL_X) / 150) * 0.7;
  return Math.max(best, portal);
}

/** 걷는 돌길 + 다리 난간돌 */
function walkway(b: PixelBuffer) {
  const top = LAYOUT.walkTop;
  const bottom = LAYOUT.parapetTop;
  for (let y = top; y < bottom; y++) for (let x = 0; x < WORLD_W; x++) {
    const row = Math.floor((y - top) / 7);
    const mortarY = (y - top) % 7 === 0;
    const mortarX = (x + row * 13) % 26 === 0;
    const glow = lampLight(x) * (1 - (y - top) / 46);
    // 빛 웅덩이: 어두운 돌 → 따뜻한 돌을 한 줄의 색 단계로 이어 경계를 부드럽게
    const tones = [C.path[0], C.path[1], C.path[2], C.stoneLit[0], C.stoneLit[1], C.stoneLit[2], C.stoneLit[3]];
    let c = mortarY || mortarX ? (glow > 0.4 ? C.stoneLit[0]! : C.stone[1]!) : pickTone(tones, 0.3 + glow * 0.75 - (y - top) / 90, x, y, 1);
    b.set(x, y, c);
  }
  // 난간돌 (윗면 밝게)
  for (let x = 0; x < WORLD_W; x++) {
    for (let y = bottom; y < LAYOUT.bridgeTop; y++) {
      const block = (x + 6) % 32 === 0;
      b.set(x, y, y === bottom ? C.stone[4]! : y === bottom + 1 ? C.stone[3]! : block ? C.stone[0]! : y > LAYOUT.bridgeTop - 3 ? C.stone[1]! : C.stone[2]!);
    }
  }
}

/** 아치 돌다리 + 아래 강과 먼 마을 */
function bridge(b: PixelBuffer) {
  const top = LAYOUT.bridgeTop;
  // 벽돌 벽
  for (let y = top; y < WORLD_H; y++) for (let x = 0; x < WORLD_W; x++) {
    const row = Math.floor((y - top) / 9);
    const mortar = (y - top) % 9 === 0 || (x + (row % 2) * 11) % 22 === 0;
    const shadow = (y - top) / (WORLD_H - top);
    b.set(x, y, mortar ? C.stone[0]! : pickTone([C.stone[1]!, C.stone[2]!, C.stone[3]!], 0.75 - shadow * 0.6 + (hash(7, row * 97 + Math.floor((x + (row % 2) * 11) / 22)) - 0.5) * 0.3, x, y, 0.3));
  }
  // 큰 아치 구멍 (안쪽: 강·먼 다리·마을 불빛)
  for (const { cx, w } of LAYOUT.bridgeArches) {
    const r = w / 2;
    const archTop = top + 36;
    for (let y = archTop - r; y < WORLD_H; y++) for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx;
      const inside = y >= archTop ? Math.abs(dx) <= r - 6 : dx * dx + (y - archTop) ** 2 <= (r - 6) ** 2;
      const ring = !inside && (y >= archTop ? Math.abs(dx) <= r : dx * dx + (y - archTop) ** 2 <= r * r);
      if (y < top + 4) continue;
      if (ring) {
        const ang = Math.atan2(y - archTop, dx);
        const seg = Math.floor((ang + Math.PI) / 0.22);
        b.set(x, y, seg % 2 ? C.stone[3]! : C.stone[2]!);
        continue;
      }
      if (!inside) continue;
      const sy = y - (archTop - r);
      const total = WORLD_H - (archTop - r);
      if (sy < total * 0.45) b.set(x, y, pickTone(['#0f2a66', '#1a3d86', '#2a56a8'], sy / (total * 0.45), x, y));
      else if (sy < total * 0.55) {
        // 먼 마을: 높이가 다른 집 실루엣과 드문드문 불빛
        const col = Math.floor(x / 7);
        const roof = total * 0.45 + 2 + hash(9, col) * 6;
        if (sy < roof) b.set(x, y, pickTone(['#0f2a66', '#1a3d86', '#2a56a8'], sy / (total * 0.45), x, y));
        else b.set(x, y, hash(10, col * 13 + Math.floor(sy / 3)) > 0.86 && x % 7 > 1 && x % 7 < 5 ? C.window[0]! : '#182c52');
      }
      else b.set(x, y, pickTone(C.river, (sy - total * 0.55) / (total * 0.45), x, y, 0.6));
    }
    // 먼 작은 다리
    const fy = archTop + 10;
    for (let x = cx - r + 10; x <= cx + r - 10; x++) {
      b.set(x, fy, '#33507e');
      if ((x - cx) % 16 === 0) b.rect(x, fy, x + 1, fy + 14, '#2a4470');
    }
  }
  // 내려온 덩굴
  for (let i = 0; i < 26; i++) {
    const x = R(hash(61, i) * WORLD_W);
    const len = R(8 + hash(62, i) * 26);
    for (let k = 0; k < len; k++) {
      const vx = x + R(Math.sin(k * 0.5 + i) * 1.5);
      b.set(vx, top + k, C.vine[k % 3 === 0 ? 3 : 2]!);
      if (k % 4 === 1) b.set(vx + 1, top + k, C.vine[1]!);
      if (k % 9 === 4 && hash(63, i * 31 + k) > 0.6) b.set(vx - 1, top + k, '#ffd86a');
    }
  }
  // 벽에 붙은 작은 등
  for (const x of [250, 380, 590, 700]) {
    b.rect(x - 4, top + 14, x + 4, top + 26, '#2a2232');
    b.rect(x - 2, top + 16, x + 2, top + 24, '#ffcf6e');
  }
}

/** 포털 아치(정적): 바깥 큰 아치(덩굴) + 돌 벽 + 안쪽 아치 입구 + 처마 + 계단 + 간판 판 + 십자가 (소용돌이 제외) */
export const PORTAL_OPEN = { r: 62, cy: 276 } as const; // 입구 아치: 반지름, 중심 y (윗끝 214)
function portalArch(b: PixelBuffer) {
  const P = LAYOUT.portal;
  const cx = PORTAL_X;
  const outerR = 118;
  const outerCy = 250;
  const { r: ri, cy: icy } = PORTAL_OPEN;
  const inOpening = (x: number, y: number) => Math.abs(x - cx) <= ri && (y >= icy || (x - cx) ** 2 + (y - icy) ** 2 <= ri * ri);
  const inOuter = (x: number, y: number) => Math.abs(x - cx) <= outerR && (y >= outerCy || (x - cx) ** 2 + (y - outerCy) ** 2 <= outerR * outerR);
  // 돌 벽 (가로 줄눈 블록, 입구 둘레는 쐐기돌)
  for (let y = P.archTop; y < P.openBottom; y++) for (let x = cx - outerR; x <= cx + outerR; x++) {
    if (!inOuter(x, y) || inOpening(x, y)) continue;
    const dIn = Math.hypot(x - cx, Math.min(0, y - icy));
    const nearOpen = y < icy ? dIn <= ri + 12 : Math.abs(x - cx) <= ri + 12;
    let tone: number;
    if (nearOpen) {
      // 쐐기돌: 각도로 나눈 블록
      const ang = Math.atan2(Math.min(-0.01, y - icy), x - cx);
      const seg = y < icy ? Math.floor((ang + Math.PI) / 0.19) : Math.floor((y - icy) / 12) + 50;
      const edge = y < icy ? dIn > ri + 11 || dIn < ri + 1 : Math.abs(x - cx) > ri + 11 || Math.abs(x - cx) < ri + 1;
      tone = edge ? 0 : seg % 2 ? 3 : 2;
      // 입구 쪽은 포털 빛을 받아 밝게
      if (!edge && (y < icy ? dIn < ri + 5 : Math.abs(x - cx) < ri + 5)) tone = 4;
    } else {
      const row = Math.floor((y - P.archTop) / 10);
      const joint = (y - P.archTop) % 10 === 0 || (x - cx + 200 + (row % 2) * 12) % 24 === 0;
      const side = (x - cx) / outerR; // 가운데 쪽이 포털 빛으로 밝음
      tone = joint ? 0 : 1 + Math.round((1 - Math.abs(side)) * 1.6);
      if (!joint && hash(73, row * 131 + ((x - cx + 200 + (row % 2) * 12) / 24 | 0)) > 0.8) tone = Math.max(1, tone - 1);
    }
    b.set(x, y, C.arch[tone]!);
  }
  // 바깥 테두리 어둡게
  for (let y = P.archTop - 1; y < P.openBottom; y++) for (let x = cx - outerR - 1; x <= cx + outerR + 1; x++) {
    if (!inOuter(x, y) && (inOuter(x + 1, y) || inOuter(x - 1, y) || inOuter(x, y + 1))) b.set(x, y, C.arch[0]!);
  }
  // 처마 (가로 띠)
  const ledge = 222;
  for (let x = cx - outerR - 8; x <= cx + outerR + 8; x++) {
    if (Math.abs(x - cx) <= ri + 1) continue;
    for (let y = ledge; y <= ledge + 7; y++) b.set(x, y, y === ledge ? C.arch[4]! : y === ledge + 7 ? C.arch[0]! : y < ledge + 3 ? C.arch[3]! : C.arch[2]!);
  }
  // 기둥 받침
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? cx - outerR - 4 : cx + ri + 2;
    const x1 = side < 0 ? cx - ri - 2 : cx + outerR + 4;
    for (let y = P.openBottom - 14; y < P.openBottom; y++) for (let x = x0; x <= x1; x++) b.set(x, y, y === P.openBottom - 14 ? C.arch[4]! : y === P.openBottom - 1 ? C.arch[0]! : C.arch[3]!);
  }
  // 계단 3단
  for (let s = 0; s < 3; s++) {
    const y0 = P.openBottom + s * 4;
    const half = 100 + s * 14;
    for (let y = y0; y < y0 + 4; y++) for (let x = cx - half; x <= cx + half; x++) {
      b.set(x, y, y === y0 ? C.arch[4]! : y === y0 + 3 ? C.arch[0]! : (x - cx + 300) % 26 === 0 ? C.arch[1]! : C.arch[2]!);
    }
  }
  // 덩굴과 꽃 (바깥 아치 둘레, 위쪽은 두껍게)
  for (let a = 0; a <= 150; a++) {
    const ang = Math.PI + (a / 150) * Math.PI;
    const thick = 2 + Math.round(Math.sin((a / 150) * Math.PI) * 2);
    for (let k = 0; k < thick; k++) {
      const rr = outerR - 2 + k * 4 + hash(71, a * 3 + k) * 5;
      const x = R(cx + Math.cos(ang) * rr);
      const y = R(outerCy + Math.sin(ang) * rr);
      shadedBlob(b, x, y, 4, 3, C.vine, [-0.4, -0.9], 0.5, a * 7 + k);
      if (hash(72, a * 5 + k) > 0.7) b.set(x + 1, y - 1, ['#ffd86a', '#ffb3c8', '#ffffff', '#f6a0d0'][(a + k) % 4]!);
    }
  }
  // 기둥 따라 흘러내린 덩굴
  for (const x of [cx - outerR + 2, cx - outerR + 12, cx + outerR - 12, cx + outerR - 2]) {
    for (let y = outerCy; y < outerCy + 40 + (x % 37); y++) {
      b.set(x + R(Math.sin(y * 0.4) * 1.5), y, C.vine[(y % 3) + 1]!);
      if (y % 7 === 0) b.set(x + 2, y, '#ffb3c8');
    }
  }
  // 십자가 (빛나는 금색, 빛 번짐은 애니메이션 층)
  const crossTop = P.archTop - 46;
  for (let y = crossTop; y < P.archTop + 4; y++) for (let x = cx - 5; x <= cx + 5; x++) b.set(x, y, x <= cx - 4 ? C.gold[3]! : x >= cx + 4 ? C.gold[1]! : C.gold[2]!);
  for (let y = crossTop + 11; y <= crossTop + 20; y++) for (let x = cx - 18; x <= cx + 18; x++) b.set(x, y, y <= crossTop + 12 ? C.gold[3]! : y >= crossTop + 19 ? C.gold[1]! : C.gold[2]!);
  b.rect(cx - 2, crossTop + 2, cx - 1, crossTop + 34, '#fffbe0');
  b.rect(cx - 15, crossTop + 14, cx + 15, crossTop + 15, '#fffbe0');
  // 간판 판 (입장하기 글자는 캔버스 단계)
  const sx0 = cx - 70;
  const sx1 = cx + 70;
  const sy0 = P.signY;
  const sy1 = P.signY + 40;
  for (let y = sy0; y <= sy1; y++) for (let x = sx0; x <= sx1; x++) {
    const border = y <= sy0 + 1 || y >= sy1 - 1 || x <= sx0 + 1 || x >= sx1 - 1;
    const inner = y === sy0 + 2 || y === sy1 - 2 || x === sx0 + 2 || x === sx1 - 2;
    b.set(x, y, border ? C.wood[0]! : inner ? C.plank[3]! : (y - sy0) % 9 === 0 ? C.plank[0]! : pickTone([C.plank[0]!, C.plank[1]!], 0.7 - (y - sy0) / 60, x, y, 0.4));
  }
  for (const [x, y] of [[sx0 + 5, sy0 + 5], [sx1 - 5, sy0 + 5], [sx0 + 5, sy1 - 5], [sx1 - 5, sy1 - 5]] as const) { b.set(x, y, C.gold[2]!); b.set(x + 1, y + 1, C.gold[0]!); }
  // 양쪽 꽃 덤불
  flowerBush(b, cx - outerR - 22, LAYOUT.walkTop - 2, 34, 81);
  flowerBush(b, cx + outerR + 22, LAYOUT.walkTop - 2, 34, 82);
}

/** 정적 배경 전체 (PixelBuffer) */
export function drawStationPixels(): PixelBuffer {
  const b = new PixelBuffer(WORLD_W, WORLD_H);
  // 하늘
  for (let y = 0; y < 300; y++) for (let x = 0; x < WORLD_W; x++) b.set(x, y, pickTone(C.sky, y / 230, x, y, 0.5));
  stars(b);
  cloud(b, 560, 70, 220, 1);
  cloud(b, 300, 40, 140, 2);
  cloud(b, 820, 46, 160, 3);
  cloud(b, 90, 96, 120, 4);
  // 먼 산
  ridgeFill(b, 0, WORLD_W - 1, (x) => 118 + Math.sin(x * 0.012) * 18 + Math.sin(x * 0.05) * 5, 250, C.far, 80, C.far[2]);
  hillVillage(b);
  castleCliff(b);
  forestBand(b, 170);
  aqueduct(b);
  // 수로교 아래~난간 사이: 어두운 수풀 (레퍼런스의 난간 뒤 덤불)
  for (let x = 0; x < WORLD_W; x++) {
    const top = LAYOUT.aqueductBottom - 6 + R(Math.sin(x * 0.13) * 4 + hash(17, x >> 2) * 6);
    for (let y = top; y < LAYOUT.walkTop; y++) b.set(x, y, pickTone(C.leaf, 0.75 - (y - top) / 120 + (hash(18, x * 3 + y) - 0.5) * 0.25, x, y, 0.5));
  }
  // 나무들 (수로교 앞, 난간 뒤)
  for (const [x, s, lit] of [[204, 70, 0], [262, 84, 0], [318, 66, 0.5], [640, 70, -0.5], [692, 60, 0]] as const) tree(b, x, LAYOUT.fenceTop + 18, s, x, lit);
  station(b);
  trainCar(b);
  fence(b, 0, LAYOUT.portal.x0 - 30);
  fence(b, LAYOUT.portal.x1 + 30, LAYOUT.train.x0 + 20);
  portalArch(b);
  for (const l of LAYOUT.lamps) lampPost(b, l.x, l.top);
  walkway(b);
  bridge(b);
  return b;
}

/**
 * 정적 배경 캔버스 (간판 글자 포함). 폰트가 로드된 뒤 호출해야 픽셀 폰트로 그려진다.
 * @param font 픽셀 폰트 이름 (Galmuri11)
 */
export function drawStationCanvas(font: string): HTMLCanvasElement {
  const canvas = drawStationPixels().toCanvas(1);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // 소망역 간판
  const sy = LAYOUT.station.roofY + 26;
  ctx.font = `700 16px ${font}`;
  ctx.fillStyle = '#3a2416';
  ctx.fillText('✝ 소망역', 97, sy + 1);
  ctx.fillStyle = '#fbe6b4';
  ctx.fillText('✝ 소망역', 96, sy);
  // 입장하기 간판
  const py = LAYOUT.portal.signY + 20;
  ctx.font = `700 22px ${font}`;
  ctx.fillStyle = '#3a2416';
  ctx.fillText('입장하기', PORTAL_X + 1, py + 2);
  ctx.fillStyle = '#fff1c8';
  ctx.fillText('입장하기', PORTAL_X, py);
  // 객차 이름 (이야기 속 열차)
  ctx.font = `700 14px ${font}`;
  ctx.fillStyle = '#f2c94c';
  ctx.textAlign = 'left';
  ctx.fillText('구원열차', LAYOUT.train.x0 + 120, LAYOUT.train.y1 - 54);
  return canvas;
}

/** 걷는 줄(발 위치)이 돌길 안에 있는지 확인용 */
export const WALK_LINE = GROUND_Y;
