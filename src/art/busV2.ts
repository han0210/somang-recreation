/**
 * 소망부 버스 v2 — 노랑 + 파랑, 레퍼런스의 밝고 둥근 인상.
 * 레이아웃(창문 수·층수)은 busLayout.ts가 계산하고, 여기서는 그 수치대로 그린다.
 */
import { line, pickTone, shadedBlob } from './brush';
import { type BusLayout, slotPosition } from './busLayout';
import { PixelBuffer } from './pixelBuffer';

const YELLOW = ['#fff3b0', '#ffdc5a', '#f8c83a', '#ecb22a', '#d4961e'];
const BLUE = ['#9cc8ff', '#5a96f2', '#3a72dc', '#2856b4', '#1c3f88'];
const NAVY = '#1d2747';
const NAVY_LIGHT = '#3a4a78';
const GLASS = ['#d6f1ff', '#b0e0f8', '#8ccbee'];
const SEAT = ['#2a4aa8', '#3f64cc', '#6a8ee6'];
const CHROME = ['#4e5468', '#8e96aa', '#d0d6e4', '#ffffff'];
const OUTLINE = '#151a30';

function roundRectCut(b: PixelBuffer, x0: number, y0: number, x1: number, y1: number, r: number): void {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x < x0 + r ? x0 + r - x : x > x1 - r ? x - (x1 - r) : 0;
    const dy = y < y0 + r ? y0 + r - y : y > y1 - r ? y - (y1 - r) : 0;
    if (dx && dy && dx * dx + dy * dy > r * r) b.set(x, y, null);
  }
}

function glassPane(b: PixelBuffer, x0: number, y0: number, x1: number, y1: number): void {
  for (let y = y0 - 2; y <= y1 + 2; y++) for (let x = x0 - 2; x <= x1 + 2; x++) b.set(x, y, NAVY);
  b.rect(x0 - 2, y0 - 2, x1 + 2, y0 - 2, NAVY_LIGHT);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) b.set(x, y, pickTone(GLASS, (y - y0) / (y1 - y0), x, y, 0.4));
  for (const [x, y] of [[x0 - 2, y0 - 2], [x1 + 2, y0 - 2], [x0 - 2, y1 + 2], [x1 + 2, y1 + 2]]) b.set(x!, y!, null);
}

export function drawBusV2(l: BusLayout): PixelBuffer {
  const W = l.width;
  const top = l.topPad;
  const b = new PixelBuffer(W, l.height);

  // 차체: 노란 윗부분(그라디언트) + 파란 치마
  for (let y = top; y <= l.bodyBottom; y++) for (let x = 0; x < W; x++) {
    if (y >= l.skirtY) b.set(x, y, pickTone(BLUE.slice(1), (y - l.skirtY) / 14, x, y, 0.4));
    else b.set(x, y, pickTone(YELLOW, y < top + 3 ? 0 : 0.15 + ((y - top) / (l.skirtY - top)) * 0.7, x, y, 0.45));
  }
  roundRectCut(b, 0, top, W - 1, l.bodyBottom, 6);
  // 앞쪽 위 모서리는 더 둥글게
  for (let y = top; y < top + 14; y++) for (let x = W - 14; x < W; x++) if ((x - (W - 15)) ** 2 + (y - (top + 14)) ** 2 > 196) b.set(x, y, null);
  // 지붕 라인 + 에어컨 + 지붕 하이라이트
  b.rect(6, top, W - 16, top + 1, '#fffbe0');
  b.rect(4, top + 6, W - 8, top + 7, BLUE[2]!);
  for (const cx of [Math.round(W * 0.3), Math.round(W * 0.62)]) {
    for (let y = top - 7; y < top; y++) for (let x = cx - 22; x <= cx + 22; x++) b.set(x, y, pickTone(['#eef2fa', '#c8d0e0', '#9aa4bc'], (y - (top - 7)) / 7, x, y));
    for (let x = cx - 18; x <= cx + 18; x += 4) b.set(x, top - 4, '#7a849c');
  }

  // 층별 이름표 띠(파랑) + 창문 + 좌석
  for (let d = 0; d < l.decks; d++) {
    const py = l.deckPlateY[d]!;
    b.rect(2, py - 1, W - l.frontW + 4, py + l.plateH, BLUE[3]!);
    b.rect(2, py - 1, W - l.frontW + 4, py - 1, '#ffffff');
    b.rect(2, py + l.plateH, W - l.frontW + 4, py + l.plateH, BLUE[4]!);
    for (let w = 0; w < l.windowsPerDeck; w++) {
      const x0 = l.rearW + w * (l.windowW + l.gap);
      const y0 = l.deckWindowY[d]!;
      glassPane(b, x0, y0, x0 + l.windowW - 1, y0 + l.windowH - 1);
      for (let s = 0; s < 2; s++) {
        const sx = x0 + 2 + s * l.slotW;
        const seatW = Math.min(l.slotW - 6, 30);
        const cx = sx + Math.floor(l.slotW / 2);
        for (let y = y0 + 24; y < y0 + l.windowH; y++) for (let x = cx - seatW / 2; x < cx + seatW / 2; x++) {
          b.set(x, y, pickTone(SEAT, 1 - (x - (cx - seatW / 2)) / seatW, x, y, 0.4));
        }
        b.rect(cx - seatW / 2 + 3, y0 + 22, cx + seatW / 2 - 4, y0 + 23, '#d8e2ff');
      }
    }
  }

  // 로고 띠 아래 장식선
  b.rect(2, l.skirtY - 2, W - 3, l.skirtY - 1, '#ffffff');

  // 앞쪽: 문(접이식) + 앞유리 + 기사 + 전조등
  const fx = W - l.frontW + 6;
  const doorX0 = fx;
  const doorX1 = fx + 22;
  const glassTop = l.deckWindowY[l.decks - 1]!;
  const doorBottom = l.skirtY - 4;
  glassPane(b, doorX0, glassTop, doorX0 + 9, doorBottom);
  glassPane(b, doorX0 + 12, glassTop, doorX1, doorBottom);
  b.rect(doorX0 + 3, doorBottom - 6, doorX1 - 3, doorBottom - 5, NAVY_LIGHT);
  const wsX0 = doorX1 + 6;
  const wsX1 = W - 6;
  glassPane(b, wsX0, l.deckWindowY[0]!, wsX1, l.deckWindowY[0]! + (l.decks === 1 ? l.windowH + 4 : l.windowH));
  if (l.decks === 2) glassPane(b, wsX0, glassTop, wsX1, glassTop + l.windowH - 1);
  const dY = glassTop + 24;
  shadedBlob(b, wsX0 + 10, dY, 7, 7, ['#2a2a3a', '#3e3e52', '#5a5a70'], [0.6, -0.8]);
  b.rect(wsX0 + 3, dY - 7, wsX0 + 17, dY - 5, '#1c3f88'); // 기사 모자
  b.rect(wsX0 + 2, dY + 7, wsX0 + 18, glassTop + l.windowH - 1, '#1c3f88');
  shadedBlob(b, W - 14, dY + 14, 7, 7, CHROME.slice(0, 3), [0.6, -0.8]);
  line(b, wsX1 - 18, l.deckWindowY[0]! + 2, wsX1 - 4, l.deckWindowY[0]! + 22, '#ffffff99');
  // 사이드 미러
  b.rect(W - 3, top + 2, W - 2, top + 16, CHROME[1]!);
  b.rect(W - 5, top - 2, W - 1, top + 4, CHROME[2]!);
  // 전조등, 방향지시등, 그릴, 범퍼
  const hy = l.logoY + 10;
  shadedBlob(b, W - 6, hy, 5, 5, CHROME, [0.6, -0.8]);
  shadedBlob(b, W - 6, hy, 3, 3, ['#fff2b0', '#fffbe0', '#ffffff'], [0.6, -0.8]);
  b.rect(W - 4, hy + 7, W - 1, hy + 9, '#ff9a3c');
  for (let y = hy - 4; y <= hy + 6; y += 3) b.rect(W - 20, y, W - 12, y, NAVY);
  for (let y = l.bodyBottom - 6; y <= l.bodyBottom + 1; y++) b.rect(W - 16, y, W - 1, y, CHROME[Math.min(3, Math.floor((l.bodyBottom + 1 - y) / 2))]!);
  // 뒤쪽: 후미등, 범퍼
  b.rect(0, l.logoY + 2, 4, l.logoY + 18, '#e8554e');
  b.rect(1, l.logoY + 3, 2, l.logoY + 7, '#ff9a8a');
  for (let y = l.bodyBottom - 6; y <= l.bodyBottom + 1; y++) b.rect(0, y, 12, y, CHROME[Math.min(3, Math.floor((l.bodyBottom + 1 - y) / 2))]!);

  // 바퀴집
  for (const wx of l.wheelXs) {
    for (let y = -l.wheelR - 4; y <= 6; y++) for (let x = -l.wheelR - 4; x <= l.wheelR + 4; x++) {
      const d = x * x + y * y;
      if (d <= (l.wheelR + 4) ** 2) b.set(wx + x, l.bodyBottom + 2 + y, d <= (l.wheelR + 2) ** 2 ? '#0f1224' : NAVY);
    }
  }
  b.outline(OUTLINE);
  return b;
}

/** 유리 반사 (승객 위에 겹침) */
export function drawGlassV2(l: BusLayout): PixelBuffer {
  const b = new PixelBuffer(l.width, l.height);
  for (let d = 0; d < l.decks; d++) for (let w = 0; w < l.windowsPerDeck; w++) {
    const x0 = l.rearW + w * (l.windowW + l.gap);
    const y0 = l.deckWindowY[d]!;
    for (let k = 0; k < 16; k++) {
      b.set(x0 + 5 + k, y0 + 1 + k, '#ffffff55');
      b.set(x0 + 6 + k, y0 + 1 + k, '#ffffff40');
      b.set(x0 + 12 + k, y0 + 1 + k, '#ffffff30');
    }
    b.rect(x0, y0, x0 + l.windowW - 1, y0, '#ffffff66');
  }
  return b;
}

/** 정답자 좌석 강조 테두리 (금색) */
export function drawSlotHighlight(l: BusLayout): PixelBuffer {
  const w = l.slotW + 2;
  const h = l.windowH + 2;
  const b = new PixelBuffer(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const edge = x < 2 || y < 2 || x >= w - 2 || y >= h - 2;
    if (edge) b.set(x, y, (x + y) % 4 < 2 ? '#ffe066' : '#ffb703');
  }
  return b;
}

/** 이름표 없는 모드용 작은 레벨 배지 "Lv3" (3x5 숫자 폰트) */
const DIGITS: Record<string, string[]> = {
  L: ['100', '100', '100', '100', '111'], v: ['000', '101', '101', '101', '010'],
  0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'],
};

export function drawLevelBadge(level: number): PixelBuffer {
  const text = `Lv${level}`;
  const w = text.length * 4 + 3;
  const b = new PixelBuffer(w, 9);
  b.rect(1, 0, w - 2, 8, NAVY);
  b.rect(0, 1, w - 1, 7, NAVY);
  [...text].forEach((ch, i) => {
    const rows = DIGITS[ch];
    if (!rows) return;
    rows.forEach((row, ry) => [...row].forEach((bit, rx) => { if (bit === '1') b.set(2 + i * 4 + rx, 2 + ry, i < 2 ? '#9cc8ff' : '#ffe066'); }));
  });
  return b;
}

/** 버스 그림자 */
export function drawBusShadowV2(l: BusLayout): PixelBuffer {
  const w = l.width + 40;
  const b = new PixelBuffer(w, 12);
  for (let y = 0; y < 12; y++) for (let x = 0; x < w; x++) {
    const nx = (x - w / 2) / (w / 2);
    const ny = (y - 6) / 6;
    if (nx * nx * 0.6 + ny * ny <= 1) b.set(x, y, '#10081866');
  }
  return b;
}

/** 버스 측면 엠블럼: 웃는 구름 + 하트 (소망부 오리지널 마스코트 시안) 30x18 */
export function drawCloudEmblem(): PixelBuffer {
  const b = new PixelBuffer(34, 20);
  for (const [cx, cy, r] of [[8, 12, 6], [15, 8, 7], [23, 10, 6], [27, 13, 4]] as const) {
    shadedBlob(b, cx, cy, r, r, ['#c8d8f0', '#e8f0fc', '#ffffff'], [-0.4, -0.9]);
  }
  b.rect(4, 14, 30, 17, '#ffffff');
  b.rect(12, 11, 12, 12, '#1d2747'); b.rect(19, 11, 19, 12, '#1d2747');
  b.set(14, 14, '#1d2747'); b.rect(15, 15, 16, 15, '#1d2747'); b.set(17, 14, '#1d2747');
  b.rect(9, 13, 10, 13, '#ffb3c6'); b.rect(21, 13, 22, 13, '#ffb3c6');
  b.outline('#2856b4');
  return b;
}

export { slotPosition };
