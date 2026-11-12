/**
 * 소망호(SOMANG EXPRESS, 이야기 속 열차) — 판타지 증기기관차 1량 + 객차(최대 4량).
 * 모든 부품을 같은 픽셀 크기로 그리고, 움직이는 부품(바퀴·연결봉·연기)은 따로 떼어 프레임/정수 이동으로 움직인다.
 * 좌표는 trainLayout.ts 기준.
 */
import { line, pickTone, polygon, shadedBlob } from './brush';
import { PixelBuffer } from './pixelBuffer';
import type { TrainLayout } from './trainLayout';
import { PER_CAR } from './trainLayout';

const OUTLINE = '#141026';
export const TRAIN_PAL = {
  body: ['#6a9cf6', '#4a7ce0', '#3460c4', '#264a9c', '#1a3576'],
  roof: ['#ea6a62', '#c4443e', '#962e30', '#661c22'],
  brass: ['#fff4b0', '#f2c94c', '#c8962a', '#7e5a14'],
  crimson: ['#f07068', '#cc3e3a', '#9a2a2e', '#6a1a20'],
  iron: ['#6a6e86', '#4a4e66', '#33364c', '#20223a'],
  glass: ['#dcf3ff', '#bfe4f8', '#a2d0ee'],
  velvet: ['#7a1e2e', '#a82a3c', '#d24a58'],
  plate: '#141c3a',
} as const;

const DIGIT: Record<string, string[]> = {
  1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'],
};

function brassRule(b: PixelBuffer, x0: number, x1: number, y: number): void {
  b.rect(x0, y, x1, y, TRAIN_PAL.brass[1]);
  b.rect(x0, y + 1, x1, y + 1, TRAIN_PAL.brass[3]);
}

/** 아치형 창문 (금색 틀 + 유리 + 벨벳 좌석) */
function archWindow(b: PixelBuffer, x0: number, y0: number, w: number, h: number): void {
  const cx = x0 + (w - 1) / 2;
  const r = (w - 1) / 2;
  const inside = (x: number, y: number, pad: number) => {
    if (x < x0 + pad || x > x0 + w - 1 - pad || y > y0 + h - 1 - pad) return false;
    if (y >= y0 + r) return true;
    return (x - cx) ** 2 + (y - (y0 + r)) ** 2 <= (r - pad) ** 2;
  };
  for (let y = y0 - 2; y < y0 + h + 2; y++) for (let x = x0 - 2; x < x0 + w + 2; x++) {
    if (inside(x, y, 0)) {
      b.set(x, y, pickTone(TRAIN_PAL.glass, (y - y0) / h, x, y, 0.4));
    } else if (inside(x + 2, y, 0) || inside(x - 2, y, 0) || inside(x, y + 2, 0) || inside(x, y - 2, 0)) {
      b.set(x, y, y < y0 + r ? TRAIN_PAL.brass[1] : x < cx ? TRAIN_PAL.brass[1] : TRAIN_PAL.brass[2]);
    }
  }
  // 좌석 등받이
  const sx0 = x0 + 4;
  const sx1 = x0 + w - 5;
  for (let y = y0 + h - 30; y < y0 + h; y++) for (let x = sx0; x <= sx1; x++) {
    if (inside(x, y, 1)) b.set(x, y, pickTone(TRAIN_PAL.velvet, 1 - (x - sx0) / (sx1 - sx0), x, y, 0.4));
  }
  b.rect(sx0 + 2, y0 + h - 31, sx1 - 2, y0 + h - 31, '#ffd8a0');
}

/** 객차 1량 (바퀴 제외). number는 호차 번호(1부터) */
export function drawCar(l: TrainLayout, number: number): PixelBuffer {
  const W = l.carW;
  const b = new PixelBuffer(W, l.height);
  // 지붕 (가운데가 볼록한 아치, 양옆 처마)
  for (let x = -1; x <= W; x++) {
    const t = Math.abs(x - W / 2) / (W / 2);
    const top = l.carTop + Math.round(5 * t * t);
    for (let y = top; y <= l.carTop + 11; y++) b.set(x + 1 - 1, y, pickTone(TRAIN_PAL.roof, (y - top) / 11, x, y, 0.5));
  }
  b.rect(0, l.carTop + 2, W - 1, l.carTop + 2, TRAIN_PAL.roof[0]);
  // 지붕 위 환기창(클리어스토리)
  b.rect(Math.round(W * 0.2), l.carTop - 3, Math.round(W * 0.8), l.carTop, TRAIN_PAL.roof[2]);
  for (let x = Math.round(W * 0.22); x < W * 0.78; x += 6) b.rect(x, l.carTop - 2, x + 2, l.carTop - 1, '#ffe9a8');
  brassRule(b, 0, W - 1, l.carTop + 12);
  // 차체
  for (let y = l.carTop + 14; y < l.floorY; y++) for (let x = 1; x < W - 1; x++) {
    b.set(x, y, pickTone(TRAIN_PAL.body, (y - l.carTop - 14) / (l.floorY - l.carTop - 14), x, y, 0.45));
  }
  b.rect(1, l.carTop + 14, 1, l.floorY - 1, TRAIN_PAL.body[0]);
  b.rect(W - 2, l.carTop + 14, W - 2, l.floorY - 1, TRAIN_PAL.body[4]);
  // 창문 5개
  for (let i = 0; i < PER_CAR; i++) archWindow(b, l.carMargin + i * l.slotW + 3, l.windowY, l.slotW - 6, l.windowH);
  // 이름표 띠
  brassRule(b, 1, W - 2, l.plateY - 2);
  b.rect(1, l.plateY, W - 2, l.plateY + l.plateH - 1, TRAIN_PAL.plate);
  brassRule(b, 1, W - 2, l.plateY + l.plateH);
  // 아래 패널: 호차 번호 배지 + 장식 리벳
  const badgeX = 10;
  const badgeY = l.plateY + l.plateH + 3;
  shadedBlob(b, badgeX + 3, badgeY + 3, 5, 4, TRAIN_PAL.brass.slice().reverse(), [-0.6, -0.8]);
  (DIGIT[number] ?? DIGIT[1]!).forEach((row, ry) => [...row].forEach((bit, rx) => { if (bit === '1') b.set(badgeX + 2 + rx, badgeY + 1 + ry, OUTLINE); }));
  for (let x = 22; x < W - 8; x += 8) b.set(x, badgeY + 4, TRAIN_PAL.brass[2]);
  // 하부 프레임 + 대차(바퀴 틀)
  b.rect(4, l.floorY, W - 5, l.floorY + 4, TRAIN_PAL.iron[3]);
  for (const bx of [30, W - 30]) {
    b.rect(bx - 18, l.floorY + 4, bx + 18, l.bogieY - 2, TRAIN_PAL.iron[2]);
    b.rect(bx - 18, l.floorY + 4, bx + 18, l.floorY + 4, TRAIN_PAL.iron[0]);
  }
  // 양 끝 승강대 난간
  for (const x of [0, W - 1]) b.rect(x, l.windowY + 6, x, l.floorY + 2, TRAIN_PAL.brass[2]);
  b.outline(OUTLINE);
  return b;
}

/** 객차 유리 반사 */
export function drawCarGlass(l: TrainLayout): PixelBuffer {
  const b = new PixelBuffer(l.carW, l.height);
  for (let i = 0; i < PER_CAR; i++) {
    const x0 = l.carMargin + i * l.slotW + 3;
    for (let k = 0; k < 12; k++) {
      b.set(x0 + 4 + k, l.windowY + 14 + k, '#ffffff4a');
      b.set(x0 + 5 + k, l.windowY + 14 + k, '#ffffff33');
    }
  }
  return b;
}

/** 기관차 (동륜·연결봉 제외) */
export function drawLoco(l: TrainLayout): PixelBuffer {
  const W = l.locoW;
  const b = new PixelBuffer(W + 4, l.height);
  const P = TRAIN_PAL;
  const runY = 126; // 발판 높이
  // 운전실 지붕
  for (let y = 32; y <= 42; y++) for (let x = -1; x <= 50; x++) b.set(x + 1, y, pickTone(P.roof, (y - 32) / 10, x, y, 0.5));
  brassRule(b, 0, 51, 43);
  // 운전실 몸체
  for (let y = 45; y <= runY + 22; y++) for (let x = 2; x <= 48; x++) b.set(x, y, pickTone(P.crimson, (y - 45) / 100 + (x > 44 ? 0.3 : 0), x, y, 0.45));
  archWindow(b, 10, 52, 28, 30);
  shadedBlob(b, 24, 70, 6, 6, ['#2a2a3a', '#3e3e52', '#5a5a70'], [0.6, -0.8]); // 기관사
  b.rect(17, 63, 31, 65, '#1c3f88');
  b.rect(16, 76, 32, 82, '#1c3f88');
  brassRule(b, 4, 46, 86);
  b.rect(6, 90, 44, 108, '#7a1c22'); // 이름판 바탕
  b.rect(6, 90, 44, 90, P.brass[1]); b.rect(6, 108, 44, 108, P.brass[2]);
  b.rect(6, 90, 6, 108, P.brass[1]); b.rect(44, 90, 44, 108, P.brass[2]);
  // 보일러 (원통: 위가 밝고 아래가 어두움)
  for (let y = 66; y <= runY; y++) for (let x = 48; x <= 134; x++) b.set(x, y, pickTone(P.iron, (y - 66) / 60, x, y, 0.4));
  b.rect(52, 68, 130, 69, '#9aa0bc');
  for (const x of [62, 92, 122]) b.rect(x, 66, x + 1, runY, P.brass[1]);
  // 이름판(소망호)
  b.rect(66, 86, 118, 102, P.brass[2]);
  b.rect(67, 87, 117, 101, P.brass[1]);
  b.rect(67, 87, 117, 87, P.brass[0]);
  // 증기 돔, 모래 돔
  shadedBlob(b, 80, 64, 9, 8, P.brass.slice().reverse(), [-0.6, -0.8]);
  b.rect(71, 64, 89, 67, P.brass[2]);
  shadedBlob(b, 104, 65, 6, 5, P.crimson.slice().reverse(), [-0.6, -0.8]);
  // 기적(호루라기)
  b.rect(54, 54, 56, 66, P.brass[2]);
  b.rect(53, 52, 57, 54, P.brass[1]);
  // 굴뚝 (위가 넓은 나팔형)
  for (let y = 18; y <= 66; y++) {
    const half = y < 28 ? 11 - Math.round((y - 18) * 0.4) : 6;
    for (let x = 123 - half; x <= 123 + half; x++) b.set(x, y, pickTone(P.crimson, (x - (123 - half)) / (half * 2), x, y, 0.5));
  }
  b.rect(111, 17, 135, 19, P.brass[1]);
  b.rect(117, 40, 129, 42, P.brass[2]);
  // 연기실(앞부분) + 전조등
  for (let y = 62; y <= runY + 4; y++) for (let x = 134; x <= 144; x++) b.set(x, y, pickTone(P.iron.slice(1), (x - 134) / 10, x, y));
  shadedBlob(b, 144, 60, 6, 6, P.brass.slice().reverse(), [-0.6, -0.8]);
  shadedBlob(b, 146, 60, 3, 4, ['#fff2b0', '#fffbe0', '#ffffff'], [0.6, -0.8]);
  // 발판
  b.rect(46, runY, W, runY + 3, P.crimson[1]);
  b.rect(46, runY, W, runY, P.brass[1]);
  // 프레임, 실린더
  b.rect(46, runY + 4, 146, runY + 20, P.iron[3]);
  for (let y = runY + 6; y <= runY + 20; y++) for (let x = 118; x <= 140; x++) b.set(x, y, pickTone(P.iron, (y - runY - 6) / 14, x, y));
  b.rect(118, runY + 6, 119, runY + 20, P.brass[1]);
  b.rect(139, runY + 6, 140, runY + 20, P.brass[2]);
  // 배장기(소 받이)
  polygon(b, [[140, runY + 18], [W + 3, l.railY - 2], [140, l.railY - 2]], (x, y) => ((x + y) % 4 < 2 ? P.crimson[1] : P.crimson[3]));
  // 앞쪽 종
  shadedBlob(b, 110, 74, 3, 3, P.brass.slice().reverse(), [-0.6, -0.8]);
  b.outline(OUTLINE);
  return b;
}

/** 큰 동륜 4프레임 (스포크 회전) */
export function drawDriveWheels(r: number): PixelBuffer {
  const size = r * 2 + 3;
  const b = new PixelBuffer(size * 4, size);
  for (let f = 0; f < 4; f++) {
    const cx = f * size + r + 1;
    const cy = r + 1;
    b.circle(cx, cy, r, TRAIN_PAL.crimson[3]);
    b.circle(cx, cy, r - 2, TRAIN_PAL.crimson[1]);
    b.circle(cx, cy, r - 4, '#2a1a22');
    for (let k = 0; k < 8; k++) {
      const a = ((f * 11.25 + k * 45) * Math.PI) / 180;
      line(b, cx + Math.cos(a) * 3, cy + Math.sin(a) * 3, cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4), TRAIN_PAL.crimson[0]);
    }
    b.circle(cx, cy, 3, TRAIN_PAL.brass[1]);
    // 평형추
    const ca = ((f * 11.25 + 180) * Math.PI) / 180;
    shadedBlob(b, Math.round(cx + Math.cos(ca) * (r - 8)), Math.round(cy + Math.sin(ca) * (r - 8)), 4, 3, [TRAIN_PAL.crimson[3], TRAIN_PAL.crimson[2]], [0, -1]);
  }
  return b;
}

/** 작은 바퀴 4프레임 */
export function drawSmallWheels(r: number): PixelBuffer {
  const size = r * 2 + 3;
  const b = new PixelBuffer(size * 4, size);
  for (let f = 0; f < 4; f++) {
    const cx = f * size + r + 1;
    const cy = r + 1;
    b.circle(cx, cy, r, TRAIN_PAL.iron[3]);
    b.circle(cx, cy, r - 2, TRAIN_PAL.iron[1]);
    for (let k = 0; k < 4; k++) {
      const a = ((f * 22.5 + k * 90) * Math.PI) / 180;
      line(b, cx, cy, cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2), TRAIN_PAL.iron[3]);
    }
    b.set(cx, cy, TRAIN_PAL.brass[1]);
  }
  return b;
}

/** 연결봉 (두 동륜의 크랭크 핀을 잇는 수평 막대: 회전 없이 원 궤적으로 이동) */
export function drawCouplingRod(length: number): PixelBuffer {
  const b = new PixelBuffer(length + 6, 5);
  b.rect(2, 1, length + 3, 3, TRAIN_PAL.iron[0]);
  b.rect(2, 1, length + 3, 1, '#c8ccdc');
  b.circle(3, 2, 2, TRAIN_PAL.brass[1]);
  b.circle(length + 2, 2, 2, TRAIN_PAL.brass[1]);
  return b;
}

/** 객차 연결기 */
export function drawCoupler(l: TrainLayout): PixelBuffer {
  const b = new PixelBuffer(l.couplerW + 4, 6);
  b.rect(0, 1, l.couplerW + 3, 4, TRAIN_PAL.iron[2]);
  b.rect(0, 1, l.couplerW + 3, 1, TRAIN_PAL.iron[0]);
  return b;
}

/** 철로 타일: 레일 + 침목 끝 + 자갈 둑 (가로 반복) */
export function drawTrack(width: number): PixelBuffer {
  const b = new PixelBuffer(width, 60, true);
  // 자갈 둑
  for (let y = 6; y < 40; y++) {
    const inset = Math.round((y - 6) * -0.0);
    for (let x = inset; x < width; x++) b.set(x, y, pickTone(['#8a8a96', '#74747f', '#5e5e6a', '#4a4a56'], (y - 6) / 34, x, y));
  }
  for (let i = 0; i < 240; i++) {
    const x = (i * 97) % width;
    const y = 8 + ((i * 53) % 30);
    b.set(x, y, i % 3 ? '#a8a8b4' : '#3e3e48');
  }
  // 침목 끝
  for (let x = 0; x < width; x += 16) {
    b.rect(x, 4, x + 9, 8, '#6a4430');
    b.rect(x, 4, x + 9, 4, '#8a5c3c');
  }
  // 레일
  b.rect(0, 0, width - 1, 0, '#e8ecf4');
  b.rect(0, 1, width - 1, 2, '#9aa0b0');
  b.rect(0, 3, width - 1, 3, '#4a4e5e');
  // 아래 풀 경계
  for (let x = 0; x < width; x++) {
    const h = 2 + ((x * 7) % 5);
    for (let y = 40 - h; y < 60; y++) b.set(x, y, y < 42 ? '#5ea44c' : pickTone(['#4a9444', '#3a7e3c', '#2c6634'], (y - 42) / 18, x, y));
  }
  return b;
}
