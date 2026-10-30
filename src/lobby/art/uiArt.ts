/**
 * 로비 UI 픽셀 그림: 패널 테두리(9-slice), 아이콘.
 * 승인 레퍼런스의 나무 간판·어두운 안내판·양피지 지도 패널을 따라 만든다.
 * 패널은 CSS border-image로 늘려 쓰므로 모서리(slice) 크기를 고정한다. 글자는 화면(DOM)에서 쓴다.
 */
import { hash, pickTone, shadedBlob } from '../../art/brush';
import { PixelBuffer } from '../../art/pixelBuffer';

/** 9-slice 한 변 크기 (모서리 정사각형) */
export const FRAME_SLICE = 10;
const SIZE = 32;

type Fill = (x: number, y: number) => string;

function frame(border: readonly string[], fill: Fill, nails: boolean): PixelBuffer {
  const b = new PixelBuffer(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const d = Math.min(x, y, SIZE - 1 - x, SIZE - 1 - y);
    const corner = (x < 1 || x > SIZE - 2) && (y < 1 || y > SIZE - 2);
    if (corner) continue; // 모서리 한 픽셀 깎기 (둥근 느낌)
    if (d === 0) b.set(x, y, border[0]!);
    else if (d === 1) b.set(x, y, x === 1 || y === 1 ? border[3]! : border[2]!);
    else if (d < 6) {
      // 나무 테: 결 무늬 + 위·왼쪽 밝게
      const grain = hash(3, (d < 6 && (x < 6 || x > SIZE - 7) ? x * 7 : y * 7)) > 0.7;
      b.set(x, y, d === 5 ? border[0]! : grain ? border[1]! : (x < 6 || y < 6) ? border[2]! : border[1]!);
    } else b.set(x, y, fill(x, y));
  }
  if (nails) for (const [x, y] of [[3, 3], [SIZE - 4, 3], [3, SIZE - 4], [SIZE - 4, SIZE - 4]] as const) {
    b.set(x, y, '#f2d27a');
    b.set(x + 1, y + 1, '#7a5420');
    b.set(x + 1, y, '#c89a40');
  }
  return b;
}

const WOOD = ['#1e120e', '#4a2e1e', '#7a5032', '#a8784a'];

/** 나무 간판 (제목·인원 판): 짙은 나무 판 */
export const woodPanel = () => frame(WOOD, (x, y) => ((y + (x > 15 ? 3 : 0)) % 6 === 0 ? '#2a1a14' : pickTone(['#3a2418', '#45291c'], hash(5, y * 3) , x, y)), true);
/** 어두운 안내판 (설명 패널) */
export const darkPanel = () => frame(WOOD, (x, y) => pickTone(['#1c1a26', '#22202e'], ((x + y) % 7) / 7, x, y, 0.3), true);
/** 양피지 (여정 지도) */
export const parchmentPanel = () => frame(['#3a2414', '#6a4424', '#8e6436', '#b88a52'], (x, y) => pickTone(['#c9a06a', '#d8b47c', '#e6c690'], 0.55 + (hash(8, x * 31 + y) - 0.5) * 0.5, x, y, 0.6), true);
/** QR 패널: 나무 테 + 크림색 안쪽 (QR 흰 여백과 어울림) */
export const qrPanel = () => frame(WOOD, (x, y) => pickTone(['#e8d6b0', '#f2e4c4'], 0.6 + (hash(9, x * 17 + y) - 0.5) * 0.3, x, y, 0.5), true);

/** 덩굴 장식 (제목판 모서리용), 48 × 24 */
export function vineCorner(): PixelBuffer {
  const b = new PixelBuffer(48, 24);
  for (let i = 0; i < 16; i++) {
    const x = Math.round(4 + i * 2.7 + Math.sin(i) * 2);
    const y = Math.round(6 + Math.sin(i * 0.7) * 4 + (i > 10 ? (i - 10) * 1.5 : 0));
    shadedBlob(b, x, y, 3, 2, ['#2d4a2a', '#3f6b3a', '#5f8f3f', '#8fb24f'], [-0.4, -0.9], 0.5, i);
    if (i % 3 === 1) b.set(x + 1, y - 2, ['#ffd86a', '#ffb3c8', '#ffffff'][i % 3]!);
  }
  return b;
}

/** 아이콘 공통: 외곽선 */
function outlined(b: PixelBuffer): PixelBuffer {
  b.outline('#1a1424');
  return b;
}

/** 파란 기관차 (제목판 아이콘, 레퍼런스 왼쪽 위) 40 × 22 */
export function iconTrain(): PixelBuffer {
  const b = new PixelBuffer(40, 22);
  const blue = ['#1e4a9a', '#2f6ad0', '#4f8ef0', '#8ab8ff'];
  b.rect(2, 6, 28, 16, blue[1]!);
  b.rect(2, 6, 28, 7, blue[3]!);
  b.rect(2, 15, 28, 16, blue[0]!);
  b.rect(28, 9, 36, 16, blue[2]!);
  b.rect(31, 4, 34, 9, blue[1]!);
  b.rect(30, 3, 35, 4, '#1a1424');
  for (const x of [5, 12, 19]) { b.rect(x, 9, x + 4, 12, '#ffe7a0'); b.set(x, 9, '#fff6d0'); }
  b.rect(36, 13, 38, 16, '#c8302a');
  for (const x of [7, 17, 30]) { b.rect(x - 2, 17, x + 2, 20, '#2a2232'); b.set(x, 18, '#8a8aa0'); }
  return outlined(b);
}

/** 사람 둘 (인원 아이콘) 22 × 18 */
export function iconPeople(): PixelBuffer {
  const b = new PixelBuffer(22, 18);
  const c = '#f2e0c0';
  b.circle(7, 5, 3, c);
  b.rect(2, 10, 12, 16, c);
  b.circle(15, 4, 3, '#d8c4a0');
  b.rect(11, 9, 20, 15, '#d8c4a0');
  b.rect(2, 10, 12, 16, c);
  return outlined(b);
}

/** 휴대폰 (안내판 아이콘) 22 × 36 */
export function iconPhone(): PixelBuffer {
  const b = new PixelBuffer(22, 36);
  b.rect(1, 1, 20, 34, '#e8e4dc');
  b.rect(1, 1, 2, 34, '#ffffff');
  for (let y = 5; y <= 28; y++) for (let x = 4; x <= 17; x++) b.set(x, y, pickTone(['#2f5fd0', '#4f8ef0', '#8ac8ff'], 1 - (y - 5) / 30 + (x - 4) / 40, x, y));
  for (let i = 0; i < 8; i++) b.set(13 - i, 8 + i, '#c8e6ff');
  b.rect(9, 30, 12, 32, '#9a968e');
  b.rect(8, 2, 13, 3, '#9a968e');
  return outlined(b);
}

/** 여정 지도 아이콘들 (각 30 × 26) */
export function iconForest(): PixelBuffer {
  const b = new PixelBuffer(30, 26);
  for (const [cx, h] of [[8, 18], [16, 22], [24, 17]] as const) {
    for (let i = 0; i < h; i++) {
      const half = Math.round((i / h) * 6) + 1;
      b.rect(cx - half, 22 - h + i, cx + half, 22 - h + i, pickTone(['#1f5a2e', '#2f7a3a', '#4fa04a', '#8ac85a'], 1 - i / h + (cx % 3) * 0.05, cx, i));
    }
    b.rect(cx - 1, 22, cx + 1, 24, '#5a3a24');
  }
  return outlined(b);
}

export function iconLibrary(): PixelBuffer {
  const b = new PixelBuffer(30, 26);
  b.rect(3, 10, 26, 24, '#b88a5a');
  b.rect(3, 10, 4, 24, '#d8aa72');
  for (let i = 0; i < 9; i++) b.rect(1 + i, 9 - i, 28 - i, 9 - i, i < 2 ? '#7a3a2a' : '#9a4a34');
  for (const x of [6, 12, 18, 23]) b.rect(x, 13, x + 2, 18, '#ffe08a');
  b.rect(13, 19, 16, 24, '#5a3424');
  b.rect(14, 2, 15, 5, '#f2c94c');
  return outlined(b);
}

export function iconCave(): PixelBuffer {
  const b = new PixelBuffer(30, 26);
  for (let y = 4; y < 25; y++) for (let x = 0; x < 30; x++) {
    if (((x - 15) / 14) ** 2 + ((y - 24) / 20) ** 2 <= 1) b.set(x, y, pickTone(['#3a3a44', '#55555e', '#74747c'], 1 - (y - 4) / 22 + (x < 15 ? 0.1 : -0.1), x, y));
  }
  for (let y = 14; y < 25; y++) for (let x = 0; x < 30; x++) if (((x - 15) / 6) ** 2 + ((y - 24) / 10) ** 2 <= 1) b.set(x, y, '#141018');
  b.rect(14, 1, 15, 10, '#f2c94c');
  b.rect(11, 3, 18, 4, '#f2c94c');
  return outlined(b);
}

/** 작은 객차 (지도 첫 칸: 소망역) */
export function iconStation(): PixelBuffer {
  const b = new PixelBuffer(30, 26);
  b.rect(2, 8, 27, 20, '#9a3a34');
  b.rect(2, 8, 27, 9, '#c85a48');
  b.rect(1, 5, 28, 7, '#3a3048');
  for (const x of [5, 12, 19]) b.rect(x, 11, x + 4, 15, '#ffd27a');
  b.rect(24, 11, 25, 18, '#f2c94c');
  for (const x of [7, 21]) { b.rect(x - 2, 21, x + 2, 24, '#2a2232'); b.set(x, 22, '#8a8aa0'); }
  return outlined(b);
}

/** 캐시된 data URL (CSS·img에서 사용, 원본 픽셀 크기) */
const urls = new Map<string, string>();
export function artUrl(key: string, draw: () => PixelBuffer): string {
  let u = urls.get(key);
  if (!u) {
    u = draw().toDataURL(1);
    urls.set(key, u);
  }
  return u;
}
