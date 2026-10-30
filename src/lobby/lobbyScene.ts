/**
 * ⚠ 기술 테스트용 임시 그림 (디자인 반려됨, 2026-10-30). 최종 그림이 아니며 승인된 에셋으로 교체한다.
 *   에셋 규격: docs/LOBBY_ASSETS.md
 *
 * 로비 배경 (저녁의 판타지 기차역, 960 × 540 논리 픽셀) — 한 번만 그려 캐시한다.
 * 층: 하늘(남보라 저녁) → 별·달 → 먼 산과 성 실루엣 → 나무 → 역 건물 → 레일과 정차한 구원열차 → 플랫폼.
 * 움직이는 것(포털·가로등 불빛·캐릭터)은 lobbyRenderer가 매 프레임 그 위에 그린다.
 * 열차는 다른 장면과 같은 그림(art/train.ts)을 써서 디자인을 통일한다.
 */
import { drawCar, drawCarGlass, drawCoupler, drawDriveWheels, drawLoco, drawSmallWheels } from '../art/train';
import { computeTrainLayout } from '../art/trainLayout';
import { FONT } from '../shared/fonts';
import { GROUND_Y, WORLD_H, WORLD_W } from './geometry';

export const RAIL_Y = 410;
export const PLATFORM_Y = 432;
/** 가로등 위치 (불빛은 매 프레임 그린다) */
export const LANTERN_X = [96, 300, 660, 864];
export const LANTERN_TOP = 336;

/** 결정적 난수 (매번 같은 배경) */
function rand(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** 계단식 띠 그라데이션 (픽셀아트 느낌을 위해 부드러운 그라데이션 대신 색 띠) */
function bands(ctx: CanvasRenderingContext2D, y0: number, y1: number, colors: string[]) {
  const h = (y1 - y0) / colors.length;
  colors.forEach((c, i) => px(ctx, 0, y0 + i * h, WORLD_W, h + 1, c));
}

function silhouette(ctx: CanvasRenderingContext2D, baseY: number, amp: number, period: number, seed: number, color: string) {
  const r = rand(seed);
  const peaks = Array.from({ length: Math.ceil(WORLD_W / period) + 2 }, () => r());
  ctx.fillStyle = color;
  for (let x = 0; x < WORLD_W; x += 2) {
    const i = Math.floor(x / period);
    const t = (x % period) / period;
    const a = peaks[i]!;
    const b = peaks[i + 1]!;
    const h = (a + (b - a) * (3 * t * t - 2 * t * t * t)) * amp;
    ctx.fillRect(x, Math.round(baseY - h), 2, Math.round(h) + 200);
  }
}

function tree(ctx: CanvasRenderingContext2D, cx: number, baseY: number, size: number, seed: number) {
  const r = rand(seed);
  px(ctx, cx - 4, baseY - size * 0.6, 8, size * 0.6, '#3a2433');
  const tones = ['#163a3f', '#1f4f4c', '#2c6a58', '#3f8a63'];
  for (let i = 0; i < 9; i++) {
    const ox = (r() - 0.5) * size * 0.9;
    const oy = -size * 0.7 - r() * size * 0.7;
    const rad = size * (0.28 + r() * 0.18);
    tones.forEach((c, k) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(Math.round(cx + ox - k * 1.5), Math.round(baseY + oy - k * 2), Math.max(2, rad - k * 4), 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

function station(ctx: CanvasRenderingContext2D) {
  const x0 = 628;
  const x1 = 900;
  const top = 236;
  // 지붕
  ctx.fillStyle = '#5a2340';
  ctx.beginPath();
  ctx.moveTo(x0 - 14, top + 30);
  ctx.lineTo((x0 + x1) / 2, top - 22);
  ctx.lineTo(x1 + 14, top + 30);
  ctx.fill();
  px(ctx, x0 - 14, top + 26, x1 - x0 + 28, 8, '#7a3352');
  // 벽
  px(ctx, x0, top + 34, x1 - x0, RAIL_Y - top - 34, '#7b5a6e');
  for (let y = top + 40; y < RAIL_Y; y += 10) px(ctx, x0, y, x1 - x0, 1, '#6a4b60');
  // 시계탑
  px(ctx, 748, top - 64, 32, 58, '#7b5a6e');
  ctx.fillStyle = '#5a2340';
  ctx.beginPath(); ctx.moveTo(742, top - 62); ctx.lineTo(764, top - 92); ctx.lineTo(786, top - 62); ctx.fill();
  ctx.fillStyle = '#fff1c4';
  ctx.beginPath(); ctx.arc(764, top - 40, 10, 0, Math.PI * 2); ctx.fill();
  px(ctx, 763, top - 47, 2, 8, '#3a2433');
  px(ctx, 763, top - 41, 6, 2, '#3a2433');
  // 따뜻한 아치 창문
  for (const wx of [648, 700, 812, 864]) {
    px(ctx, wx - 2, top + 58, 26, 54, '#3a2433');
    ctx.fillStyle = '#ffcf6e';
    ctx.beginPath(); ctx.arc(wx + 11, top + 70, 11, Math.PI, 0); ctx.fill();
    px(ctx, wx, top + 70, 22, 40, '#ffcf6e');
    px(ctx, wx, top + 92, 22, 18, '#f5a94a');
    px(ctx, wx + 10, top + 60, 2, 50, '#3a2433');
  }
  // 문
  px(ctx, 740, top + 76, 48, RAIL_Y - top - 76, '#3a2433');
  px(ctx, 744, top + 80, 40, RAIL_Y - top - 80, '#ffb85c');
  // 역 이름판
  px(ctx, 718, top + 38, 92, 26, '#2a1d3f');
  px(ctx, 720, top + 40, 88, 22, '#f2c94c');
  ctx.fillStyle = '#2a1d3f';
  ctx.font = `700 15px ${FONT.base}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('소망역', 764, top + 52);
}

function parkedTrain(ctx: CanvasRenderingContext2D) {
  const l = computeTrainLayout(5); // 객차 1량 + 기관차
  const ox = 24;
  const oy = RAIL_Y - l.railY;
  const draw = (c: HTMLCanvasElement, x: number, y: number) => ctx.drawImage(c, Math.round(x), Math.round(y));
  draw(drawCar(l, 1).toCanvas(), ox + l.carX[0]!, oy);
  draw(drawCarGlass(l).toCanvas(), ox + l.carX[0]!, oy);
  const small = drawSmallWheels(l.bogieR).toCanvas();
  const sw = l.bogieR * 2 + 3;
  for (const wx of [20, 40, l.carW - 40, l.carW - 20]) {
    ctx.drawImage(small, 0, 0, sw, small.height, ox + l.carX[0]! + wx - sw / 2, oy + l.bogieY - small.height / 2, sw, small.height);
  }
  draw(drawCoupler(l).toCanvas(), ox + l.carX[0]! + l.carW - 2, oy + l.floorY + 2);
  draw(drawLoco(l).toCanvas(), ox + l.locoX, oy);
  const drive = drawDriveWheels(l.driveR).toCanvas();
  const dw = l.driveR * 2 + 3;
  for (const dx of [62, 104]) {
    ctx.drawImage(drive, 0, 0, dw, drive.height, ox + l.locoX + dx - dw / 2, oy + l.driveY - drive.height / 2, dw, drive.height);
  }
}

/** 배경 전체를 그린 캔버스 (960 × 540) */
export function drawLobbyBackground(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_W;
  canvas.height = WORLD_H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  bands(ctx, 0, 340, ['#140f38', '#1b1546', '#241b57', '#2e2268', '#3b2a78', '#4c3386', '#5f3d8e', '#784892', '#975690', '#b76888', '#d07f80']);
  const r = rand(7);
  for (let i = 0; i < 90; i++) {
    const x = r() * WORLD_W;
    const y = r() * 220;
    px(ctx, x, y, r() < 0.15 ? 2 : 1, r() < 0.15 ? 2 : 1, r() < 0.5 ? '#fff6d8' : '#cfd8ff');
  }
  // 달
  ctx.fillStyle = 'rgba(255,240,200,0.12)';
  ctx.beginPath(); ctx.arc(150, 84, 40, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff1c4';
  ctx.beginPath(); ctx.arc(150, 84, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ecd9a6';
  ctx.beginPath(); ctx.arc(142, 78, 5, 0, Math.PI * 2); ctx.arc(158, 92, 3, 0, Math.PI * 2); ctx.fill();

  silhouette(ctx, 300, 90, 120, 3, '#3a2b72');
  // 먼 성 (불 켜진 창)
  px(ctx, 520, 236, 14, 60, '#302460'); px(ctx, 540, 216, 18, 80, '#302460'); px(ctx, 562, 246, 12, 50, '#302460');
  ctx.fillStyle = '#302460';
  for (const [x, w, t] of [[520, 14, 236], [540, 18, 216], [562, 12, 246]] as const) {
    ctx.beginPath(); ctx.moveTo(x - 2, t); ctx.lineTo(x + w / 2, t - 18); ctx.lineTo(x + w + 2, t); ctx.fill();
  }
  for (const [x, y] of [[525, 250], [546, 232], [552, 256], [565, 262]] as const) px(ctx, x, y, 3, 4, '#ffd27a');
  silhouette(ctx, 340, 60, 90, 11, '#2a2060');
  silhouette(ctx, 372, 34, 60, 19, '#211a4f');

  // 나무 (양 끝)
  tree(ctx, 30, 420, 90, 5);
  tree(ctx, 600, 410, 70, 9);
  tree(ctx, 940, 420, 96, 13);

  station(ctx);

  // 레일
  px(ctx, 0, RAIL_Y - 2, WORLD_W, 4, '#4a4e66');
  px(ctx, 0, RAIL_Y + 2, WORLD_W, 2, '#20223a');
  for (let x = 0; x < WORLD_W; x += 16) px(ctx, x, RAIL_Y + 4, 10, 4, '#3a2433');

  parkedTrain(ctx);

  // 플랫폼 가장자리와 노란 안전선
  px(ctx, 0, PLATFORM_Y - 18, WORLD_W, 18, '#4b3f6e');
  px(ctx, 0, PLATFORM_Y - 18, WORLD_W, 2, '#6a5c94');
  px(ctx, 0, PLATFORM_Y - 4, WORLD_W, 4, '#f2c94c');
  // 바닥 타일
  bands(ctx, PLATFORM_Y, WORLD_H, ['#6e5a86', '#67547f', '#5f4d77', '#57466e', '#4f3f65', '#473a5c']);
  for (let y = PLATFORM_Y + 12; y < WORLD_H; y += 18) px(ctx, 0, y, WORLD_W, 1, '#4a3b60');
  for (let y = PLATFORM_Y; y < WORLD_H; y += 18) {
    const off = ((y - PLATFORM_Y) / 18) % 2 ? 24 : 0;
    for (let x = off; x < WORLD_W; x += 48) px(ctx, x, y, 1, 12, '#4a3b60');
  }
  // 가로등 기둥
  for (const lx of LANTERN_X) {
    px(ctx, lx - 3, LANTERN_TOP + 14, 6, PLATFORM_Y - LANTERN_TOP - 14, '#2a2240');
    px(ctx, lx - 6, PLATFORM_Y - 6, 12, 6, '#2a2240');
    px(ctx, lx - 8, LANTERN_TOP, 16, 4, '#2a2240');
    px(ctx, lx - 6, LANTERN_TOP + 4, 12, 12, '#3a2f55');
  }
  // 앞쪽 꽃밭
  const fr = rand(23);
  const petals = ['#ff8fb1', '#ffd166', '#9be7ff', '#c7a0ff', '#ff6b6b'];
  for (let x = 4; x < WORLD_W; x += 10 + Math.floor(fr() * 8)) {
    if (Math.abs(x - WORLD_W / 2) < 90) continue; // 포털 앞은 비움
    const y = WORLD_H - 10 - Math.floor(fr() * 6);
    px(ctx, x, y + 3, 2, 8, '#2f7a4a');
    px(ctx, x - 2, y, 6, 4, petals[Math.floor(fr() * petals.length)]!);
    px(ctx, x, y + 1, 2, 2, '#fff6d8');
  }
  // 포털 받침돌
  px(ctx, WORLD_W / 2 - 64, GROUND_Y - 4, 128, 10, '#3a2f55');
  px(ctx, WORLD_W / 2 - 56, GROUND_Y - 8, 112, 4, '#5a4b80');
  return canvas;
}
