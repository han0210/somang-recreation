/**
 * 소망부 버스 (측면, 오른쪽이 앞) — 4단계 명암, 크롬 부품, 운전기사, 유리 반사.
 * 좌석 배치: 창문 10개 × 2명 = 20석. 좌석 번호 0~19는 왼쪽 창문부터 순서대로.
 * BUS_LAYOUT 수치는 Phaser 씬에서 캐릭터·이름표 위치 계산에 그대로 사용한다.
 */
import { pickTone, shadedBlob, line } from './brush';
import { PAL } from './palette';
import { PixelBuffer } from './pixelBuffer';

export const BUS_LAYOUT = {
  width: 860,
  height: 140,
  windowCount: 10,
  windowX0: 14,
  windowY: 12,
  windowW: 74,
  windowH: 52,
  windowGap: 5,
  slotW: 36,
  nameStripY: 68,
  nameStripH: 16,
  logoY: 97,
  wheelXs: [130, 720],
  wheelY: 132,
  wheelR: 17,
} as const;

export const WHEEL_FRAMES = 4;

const BODY = ['#fff2b8', '#ffdc66', '#f8c84a', '#eeb63c', '#dca230', '#c08626'];
const FRAME = '#3d3a4b';
const FRAME_LIGHT = '#6e6a86';
const GLASS = ['#b4e4f4', '#98d4ee', '#7cc2e4'];
const SEAT = ['#3f4fb8', '#5b6ee1', '#8496f2'];
const CHROME = ['#4e4e5e', '#8e8ea0', '#cfcfdc', '#ffffff'];
const RED = ['#b83a36', '#e8554e', '#ff8a7a'];

/** 좌석 번호 → 창문 안 캐릭터 슬롯의 왼쪽 x (버스 기준 좌표) */
export function seatSlotX(seat: number): number {
  const L = BUS_LAYOUT;
  const win = Math.floor(seat / 2);
  const side = seat % 2;
  return L.windowX0 + win * (L.windowW + L.windowGap) + 1 + side * L.slotW;
}

function windowRect(b: PixelBuffer, x0: number, y0: number, x1: number, y1: number): void {
  b.rect(x0 - 2, y0 - 2, x1 + 2, y1 + 2, FRAME);
  b.rect(x0 - 2, y0 - 2, x1 + 2, y0 - 2, FRAME_LIGHT);
  b.rect(x0 - 2, y0 - 2, x0 - 2, y1 + 2, FRAME_LIGHT);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) b.set(x, y, pickTone(GLASS, (y - y0) / (y1 - y0), x, y, 0.4));
}

export function drawBus(): PixelBuffer {
  const L = BUS_LAYOUT;
  const W = L.width;
  const bottom = 124;
  const b = new PixelBuffer(W, L.height);

  // 차체 그라디언트 (위: 빛 → 아래: 그림자)
  for (let y = 0; y <= bottom; y++) for (let x = 0; x < W; x++) {
    b.set(x, y, pickTone(BODY, y < 3 ? 0 : 0.12 + (y / bottom) * 0.88, x, y, 0.5));
  }
  // 둥근 모서리 (뒤쪽 위, 앞쪽 위는 크게)
  for (const [x, y] of [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2], [1, 1]]) b.set(x!, y!, null);
  for (let y = 0; y < 8; y++) for (let x = W - 8 + y; x < W; x++) if ((x - (W - 9)) ** 2 + (y - 8) ** 2 > 64) b.set(x, y, null);
  // 지붕 하이라이트, 에어컨
  b.rect(3, 0, W - 10, 1, '#fffbe6');
  b.rect(300, 0, 420, 0, '#e0d6b8');
  // 빨간 띠 (3톤)
  b.rect(0, 109, W - 1, 109, RED[2]!);
  b.rect(0, 110, W - 1, 111, RED[1]!);
  b.rect(0, 112, W - 1, 112, RED[0]!);
  // 패널 이음새
  for (let i = 1; i < L.windowCount; i++) {
    const x = L.windowX0 + i * (L.windowW + L.windowGap) - 3;
    for (let y = 88; y < 108; y++) b.set(x, y, '#d49a2e');
  }

  // 승객 창문 + 좌석
  for (let i = 0; i < L.windowCount; i++) {
    const x0 = L.windowX0 + i * (L.windowW + L.windowGap);
    windowRect(b, x0, L.windowY, x0 + L.windowW - 1, L.windowY + L.windowH - 1);
    for (let s = 0; s < 2; s++) {
      const sx = x0 + 1 + s * L.slotW;
      for (let y = L.windowY + 24; y < L.windowY + L.windowH; y++) for (let x = sx + 3; x <= sx + L.slotW - 4; x++) {
        b.set(x, y, pickTone(SEAT, 1 - (x - sx - 3) / (L.slotW - 7), x, y, 0.4));
      }
      b.rect(sx + 3, L.windowY + 24, sx + L.slotW - 4, L.windowY + 24, SEAT[2]!);
      b.rect(sx + 6, L.windowY + 22, sx + L.slotW - 7, L.windowY + 23, '#c8d0f8'); // 머리 받침
    }
  }

  // 이름표 띠
  const stripX1 = L.windowX0 + 10 * (L.windowW + L.windowGap) - L.windowGap + 1;
  b.rect(L.windowX0 - 2, L.nameStripY, stripX1, L.nameStripY + L.nameStripH - 1, '#2e2c3c');
  b.rect(L.windowX0 - 2, L.nameStripY, stripX1, L.nameStripY, '#5a566e');
  b.rect(L.windowX0 - 2, L.nameStripY + L.nameStripH - 1, stripX1, L.nameStripY + L.nameStripH - 1, '#1e1c28');

  // 앞 유리 + 운전기사 + 와이퍼
  const fx = W - 50;
  windowRect(b, fx, L.windowY, W - 6, L.windowY + L.windowH - 1);
  shadedBlob(b, fx + 16, L.windowY + 26, 7, 7, ['#2a2a3a', '#3e3e52', '#5a5a70'], [0.6, -0.8]); // 기사 머리
  b.rect(fx + 8, L.windowY + 33, fx + 24, L.windowY + L.windowH - 1, '#2c3e66');
  b.rect(fx + 10, L.windowY + 20, fx + 22, L.windowY + 21, '#1e2a48'); // 모자 챙
  shadedBlob(b, W - 20, L.windowY + 42, 7, 7, CHROME.slice(0, 3), [0.6, -0.8]); // 핸들
  shadedBlob(b, W - 20, L.windowY + 42, 4, 4, ['#3a3a4a'], [0, 0]);
  line(b, W - 30, L.windowY + L.windowH - 2, W - 12, L.windowY + 30, '#2a2730');
  // 사이드 미러
  b.rect(W - 4, 6, W - 3, 18, CHROME[1]!);
  b.rect(W - 6, 2, W - 1, 8, CHROME[2]!);

  // 앞쪽: 그릴, 전조등, 방향지시등, 범퍼
  for (let y = 92; y <= 106; y += 3) b.rect(W - 16, y, W - 9, y, FRAME);
  shadedBlob(b, W - 4, 99, 4, 5, CHROME, [0.6, -0.8]);
  shadedBlob(b, W - 4, 99, 2, 3, ['#fff2b0', '#fffbe0', '#ffffff'], [0.6, -0.8]);
  b.rect(W - 4, 106, W - 1, 108, '#ff9a3c');
  for (let y = 114; y <= 121; y++) b.rect(W - 14, y, W - 1, y, CHROME[Math.min(3, Math.floor((121 - y) / 2))]!);
  // 뒤쪽: 후미등, 범퍼
  b.rect(0, 92, 4, 106, RED[1]!);
  b.rect(1, 93, 2, 96, RED[2]!);
  for (let y = 114; y <= 121; y++) b.rect(0, y, 10, y, CHROME[Math.min(3, Math.floor((121 - y) / 2))]!);

  // 바퀴집
  for (const wx of L.wheelXs) {
    for (let y = -L.wheelR - 4; y <= 6; y++) for (let x = -L.wheelR - 4; x <= L.wheelR + 4; x++) {
      const d = x * x + y * y;
      if (d <= (L.wheelR + 4) ** 2) b.set(wx + x, bottom + 2 + y, d <= (L.wheelR + 2) ** 2 ? '#15131c' : FRAME);
    }
  }
  b.outline(PAL.outline);
  return b;
}

/** 유리 반사 (승객 위에 반투명으로 겹치는 사선 하이라이트) */
export function drawGlassReflection(): PixelBuffer {
  const L = BUS_LAYOUT;
  const b = new PixelBuffer(L.width, L.height);
  for (let i = 0; i < L.windowCount; i++) {
    const x0 = L.windowX0 + i * (L.windowW + L.windowGap);
    for (let d = 0; d < 14; d++) {
      b.set(x0 + 4 + d, L.windowY + 1 + d, '#ffffff66');
      b.set(x0 + 5 + d, L.windowY + 1 + d, '#ffffff44');
      b.set(x0 + 10 + d, L.windowY + 1 + d, '#ffffff33');
    }
    b.rect(x0, L.windowY, x0 + L.windowW - 1, L.windowY, '#ffffff55');
  }
  return b;
}

/** 바퀴 스프라이트 시트 (회전 대신 프레임 애니메이션 → 픽셀이 깨지지 않음) */
export function drawWheelSheet(r: number = BUS_LAYOUT.wheelR): PixelBuffer {
  const size = r * 2 + 3;
  const b = new PixelBuffer(size * WHEEL_FRAMES, size);
  for (let f = 0; f < WHEEL_FRAMES; f++) {
    const cx = f * size + r + 1;
    const cy = r + 1;
    b.circle(cx, cy, r, '#2a2730');
    for (let a = 0; a < 360; a += 6) {
      const rad = (a * Math.PI) / 180;
      if (a > 190 && a < 280) b.set(Math.round(cx + Math.cos(rad) * (r - 1)), Math.round(cy + Math.sin(rad) * (r - 1)), '#4a4656');
    }
    shadedBlob(b, cx, cy, r - 6, r - 6, CHROME, [-0.6, -0.8]);
    for (let k = 0; k < 5; k++) {
      const ang = ((f * 18 + k * 72) * Math.PI) / 180;
      line(b, cx + Math.cos(ang) * 4, cy + Math.sin(ang) * 4, cx + Math.cos(ang) * (r - 7), cy + Math.sin(ang) * (r - 7), '#5a5a6c');
    }
    b.circle(cx, cy, 3, FRAME);
    b.set(cx, cy, '#f4d35e');
  }
  return b;
}

/** 버스 밑 그림자 */
export function drawBusShadow(): PixelBuffer {
  const w = BUS_LAYOUT.width + 40;
  const b = new PixelBuffer(w, 12);
  for (let y = 0; y < 12; y++) for (let x = 0; x < w; x++) {
    const nx = (x - w / 2) / (w / 2);
    const ny = (y - 6) / 6;
    if (nx * nx * 0.6 + ny * ny <= 1) b.set(x, y, '#10081866');
  }
  return b;
}
