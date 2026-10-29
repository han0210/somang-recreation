/**
 * 치비(큰 머리) 캐릭터 v2 — 32x40.
 * 레퍼런스(사진 기반 치비 픽셀 캐릭터)처럼 머리 비율을 크게 해서
 * 버스 창문 안에서도 얼굴·안경·헤어가 읽히도록 한 규격.
 *   0~29행: 머리 32x30 (사진 기반 얼굴 PNG로 교체 가능한 영역, 확대 초상화에도 사용)
 *  26~39행: 목·상반신(파츠 조합)
 * 표정: normal / blink / happy / cheer(주먹 번쩍) / surprised
 */
import { PixelBuffer } from './pixelBuffer';
import { shade } from './palette';

export const CHIBI_W = 32;
export const CHIBI_H = 40;
export const CHIBI_HEAD_H = 30;

export type ChibiHair = 'short' | 'twoblock' | 'bob' | 'long' | 'ponytail' | 'curly' | 'buzz' | 'cap';
export type ChibiOutfit = 'tee' | 'jacket' | 'hoodie' | 'cardigan';
export type ChibiExpression = 'normal' | 'blink' | 'happy' | 'cheer' | 'surprised';
export const CHIBI_EXPRESSIONS: ChibiExpression[] = ['normal', 'blink', 'happy', 'cheer', 'surprised'];

export interface ChibiSpec {
  skin: number;
  hair: ChibiHair;
  hairColor: number;
  glasses: 'none' | 'round' | 'square';
  outfit: ChibiOutfit;
  outfitColor: number;
  accent: number; // 모자·안쪽 셔츠 등 보조색
}

const SKIN = ['#ffe0c8', '#f7cfae', '#e9b892', '#cf9a70'];
const HAIR = ['#231a1f', '#3a2a26', '#5a3a28', '#7e5434', '#a87a44'];
const OUTFIT = ['#2f5f7a', '#e8554e', '#f2a53a', '#5cae6a', '#5b6ee1', '#9b5de5', '#f06292', '#f4f1de', '#3a3a4a', '#7a8a96', '#c8a070', '#2fa0a8'];
const ACCENT = ['#ffffff', '#f4d35e', '#e8554e', '#3fa7d6', '#ffb3c6'];
const OUTLINE = '#2a1a24';
const EYE = '#2b1d24';
const IRIS = '#6b4434';
const MOUTH = '#6a2a34';
const TONGUE = '#e0607a';
const BLUSH = '#f6a3a3';
const GLASS = '#2e2a3a';

type Span = readonly [number, number, number];
const FACE: Span[] = [
  [8, 9, 22], [9, 7, 24], [10, 6, 25], [11, 5, 26],
  ...Array.from({ length: 12 }, (_, i) => [12 + i, 5, 26] as const),
  [24, 6, 25], [25, 7, 24], [26, 9, 22], [27, 12, 19],
];

/** 머리카락 픽셀 집합: front(얼굴 위) / back(얼굴·몸 뒤) */
function hairMask(style: ChibiHair): { front: Set<string>; back: Set<string> } {
  const front = new Set<string>();
  const back = new Set<string>();
  const add = (set: Set<string>, x: number, y: number) => { if (x >= 0 && x < CHIBI_W && y >= 0 && y < CHIBI_H) set.add(`${x},${y}`); };
  const dome = (maxY: number, rx = 14.5, ry = 12.5, cy = 12.5) => {
    for (let y = 0; y <= maxY; y++) for (let x = 0; x < CHIBI_W; x++) {
      if (((x - 15.5) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) add(front, x, y);
    }
  };
  const bangs = (bottom: (x: number) => number, x0 = 5, x1 = 26) => {
    for (let x = x0; x <= x1; x++) for (let y = 6; y <= bottom(x); y++) add(front, x, y);
  };
  const side = (set: Set<string>, x0: number, x1: number, y0: number, y1: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) add(set, x, y);
  };
  const jag = [0, 1, 2, 1, 0, 1, 2, 3, 2, 1, 1, 2, 2, 1, 0, 1, 2, 1, 1, 0, 1, 1];
  switch (style) {
    case 'short':
      dome(13); bangs((x) => 12 + (jag[x - 5] ?? 0));
      side(front, 4, 6, 11, 17); side(front, 25, 27, 11, 17);
      break;
    case 'twoblock':
      dome(13); bangs((x) => Math.round(16 - (x - 5) * 0.3) - ((x % 3) === 0 ? 1 : 0));
      side(front, 4, 5, 11, 15); side(front, 26, 27, 11, 15);
      break;
    case 'bob':
      dome(13); bangs(() => 12);
      side(front, 3, 6, 11, 23); side(front, 25, 28, 11, 23);
      side(front, 4, 7, 24, 24); side(front, 24, 27, 24, 24);
      break;
    case 'long':
      dome(13); bangs((x) => (x >= 14 && x <= 17 ? 9 : 13 - (Math.abs(x - 15.5) > 7 ? 0 : 1)));
      side(back, 3, 28, 12, 35);
      side(front, 3, 5, 11, 31); side(front, 26, 28, 11, 31);
      break;
    case 'ponytail':
      dome(13); bangs((x) => Math.round(11 + (26 - x) * 0.18));
      side(front, 4, 5, 11, 16); side(front, 26, 27, 11, 16);
      for (let y = 6; y <= 24; y++) for (let x = 26; x <= 31; x++) {
        if (((x - 28.5) / 3) ** 2 + ((y - 15) / 9) ** 2 <= 1) add(back, x, y);
      }
      break;
    case 'curly':
      for (const [cx, cy, r] of [[8, 9, 5], [13, 5, 5], [19, 5, 5], [24, 9, 5], [6, 14, 4], [26, 14, 4], [16, 3, 5], [11, 9, 4], [21, 9, 4]] as const) {
        for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) add(front, x, y);
      }
      side(front, 3, 6, 12, 19); side(front, 25, 28, 12, 19);
      break;
    case 'buzz':
      dome(10, 13.5, 11, 12.5); side(front, 5, 6, 10, 13); side(front, 25, 26, 10, 13);
      break;
    case 'cap':
      side(front, 4, 5, 12, 17); side(front, 26, 27, 12, 17);
      break;
  }
  return { front, back };
}

function drawEyes(b: PixelBuffer, exp: ChibiExpression, browColor: string): void {
  for (const ex of [9, 19]) {
    if (exp === 'blink') {
      b.rect(ex, 17, ex + 3, 17, EYE); b.rect(ex + 1, 18, ex + 2, 18, EYE);
    } else if (exp === 'happy' || exp === 'cheer') {
      b.rect(ex + 1, 16, ex + 2, 16, EYE); b.set(ex, 17, EYE); b.set(ex + 3, 17, EYE); b.set(ex, 18, EYE); b.set(ex + 3, 18, EYE);
    } else {
      const top = exp === 'surprised' ? 14 : 15;
      b.rect(ex + 1, top, ex + 2, top, EYE);
      b.rect(ex, top + 1, ex + 3, 18, EYE);
      b.rect(ex + 1, 19, ex + 2, 19, EYE);
      b.rect(ex + 1, 17, ex + 2, 18, IRIS);
      b.set(ex + 1, top + 1, '#ffffff');
      b.set(ex + 1, top + 2, '#ffffff');
    }
    const browY = exp === 'surprised' ? 11 : 12;
    b.rect(ex, browY, ex + 3, browY, browColor);
  }
}

function drawMouth(b: PixelBuffer, exp: ChibiExpression, skinShade: string): void {
  if (exp === 'happy' || exp === 'cheer') {
    b.set(13, 21, MOUTH); b.rect(14, 21, 17, 21, '#ffffff'); b.set(18, 21, MOUTH);
    b.set(13, 22, MOUTH); b.rect(14, 22, 17, 22, TONGUE); b.set(18, 22, MOUTH);
    b.rect(14, 23, 17, 23, MOUTH);
  } else if (exp === 'surprised') {
    b.rect(15, 21, 16, 23, MOUTH); b.rect(15, 22, 16, 22, TONGUE);
  } else {
    b.set(13, 22, MOUTH); b.rect(14, 23, 17, 23, MOUTH); b.set(18, 22, MOUTH);
  }
  b.set(15, 20, skinShade); // 코
}

function drawGlasses(b: PixelBuffer, style: ChibiSpec['glasses']): void {
  if (style === 'none') return;
  for (const cx of [10.5, 20.5]) {
    for (let y = 12; y <= 21; y++) for (let x = Math.floor(cx - 5); x <= Math.ceil(cx + 5); x++) {
      const dx = x - cx;
      const dy = y - 16.5;
      const onRing = style === 'round'
        ? Math.abs(Math.hypot(dx, dy * 1.05) - 4.3) < 0.55
        : (Math.abs(dx) <= 4 && Math.abs(dy) <= 3.5) && (Math.abs(dx) > 3 || Math.abs(dy) > 2.5);
      if (onRing) b.set(x, y, GLASS);
    }
    b.set(Math.round(cx + 2), 14, '#e8f4ff');
  }
  b.rect(15, 15, 16, 15, GLASS);
  b.set(5, 15, GLASS); b.set(26, 15, GLASS);
}

function drawBody(b: PixelBuffer, spec: ChibiSpec, exp: ChibiExpression): void {
  const skin = SKIN[spec.skin % SKIN.length]!;
  const main = OUTFIT[spec.outfitColor % OUTFIT.length]!;
  const accent = ACCENT[spec.accent % ACCENT.length]!;
  const dark = shade(main, -0.25);
  const light = shade(main, 0.2);
  if (spec.outfit === 'hoodie') b.rect(8, 26, 23, 30, shade(main, -0.12)); // 후드
  b.rect(13, 26, 18, 30, shade(skin, -0.12)); // 목
  const rows: Span[] = [[30, 7, 24], [31, 5, 26], ...Array.from({ length: 8 }, (_, i) => [32 + i, 3, 28] as const)];
  for (const [y, x0, x1] of rows) for (let x = x0; x <= x1; x++) {
    b.set(x, y, x >= x1 - 3 || y >= 38 ? dark : x <= x0 + 1 ? light : main);
  }
  if (spec.outfit === 'jacket') {
    // 안쪽 흰 셔츠 + 칼라 (레퍼런스의 재킷+셔츠 조합)
    for (let y = 30; y < 40; y++) { const w = Math.max(1, 4 - Math.floor((y - 30) / 3)); b.rect(16 - w, y, 15 + w, y, accent); }
    b.set(12, 30, '#ffffff'); b.set(13, 31, '#ffffff'); b.set(19, 30, '#ffffff'); b.set(18, 31, '#ffffff');
    b.rect(15, 34, 16, 39, shade(accent, -0.15));
  } else if (spec.outfit === 'hoodie') {
    b.rect(13, 32, 13, 35, '#ffffff'); b.rect(18, 32, 18, 35, '#ffffff');
    b.rect(9, 36, 22, 36, dark);
  } else if (spec.outfit === 'cardigan') {
    for (let y = 30; y < 40; y++) { const w = Math.max(0, 3 - Math.floor((y - 30) / 3)); b.rect(16 - w, y, 15 + w, y, accent); }
    b.set(14, 34, '#f4d35e'); b.set(14, 37, '#f4d35e');
  } else {
    b.rect(13, 30, 18, 30, shade(main, -0.35)); // 둥근 목선
  }
  if (exp === 'cheer') {
    // 번쩍 든 주먹
    for (const x0 of [1, 25]) {
      b.rect(x0 + 1, 25, x0 + 5, 30, skin);
      b.rect(x0 + 1, 25, x0 + 5, 25, shade(skin, 0.1));
      b.rect(x0 + 5, 26, x0 + 5, 30, shade(skin, -0.15));
      b.rect(x0 + 2, 31, x0 + 4, 33, main);
    }
  }
}

/** 머리 그리기 (얼굴 + 헤어 + 안경). 사진 기반 얼굴을 쓰면 이 부분이 PNG로 대체된다 */
function drawHead(b: PixelBuffer, spec: ChibiSpec, exp: ChibiExpression): void {
  const skin = SKIN[spec.skin % SKIN.length]!;
  const skinShade = shade(skin, -0.12);
  const hair = HAIR[spec.hairColor % HAIR.length]!;
  const { front } = hairMask(spec.hair);

  b.spans(FACE, skin);
  for (const [y, , x1] of FACE) { b.set(x1, y, skinShade); if (y > 17) b.set(x1 - 1, y, skinShade); }
  b.rect(3, 15, 4, 19, skin); b.rect(27, 15, 28, 19, skinShade);
  b.set(4, 17, skinShade); b.set(27, 17, shade(skin, -0.22));
  b.rect(7, 13, 7, 14, shade(skin, 0.1));
  b.rect(6, 20, 8, 21, BLUSH); b.rect(23, 20, 25, 21, BLUSH);
  drawMouth(b, exp, skinShade);
  drawEyes(b, exp, shade(hair, -0.1));

  // 앞머리 + 명암
  const hairShade = shade(hair, -0.28);
  const hairLight = spec.hairColor === 0 ? '#4a4660' : shade(hair, 0.35);
  for (const key of front) {
    const [x, y] = key.split(',').map(Number) as [number, number];
    const below = front.has(`${x},${y + 1}`);
    b.set(x, y, x >= 22 || (!below && y > 8) ? hairShade : hair);
  }
  // 윤기 하이라이트: 왼쪽 위 둥근 띠
  for (const [y, x0, x1] of [[3, 9, 12], [4, 7, 13], [5, 6, 8]] as const) {
    for (let x = x0; x <= x1; x++) if (front.has(`${x},${y}`)) b.set(x, y, hairLight);
  }
  // 앞머리 아래 얼굴 그림자
  for (let x = 5; x <= 26; x++) for (let y = 9; y < 20; y++) {
    if (front.has(`${x},${y - 1}`) && !front.has(`${x},${y}`) && b.get(x, y) === skin) b.set(x, y, skinShade);
  }
  if (spec.hair === 'cap') {
    const cap = ACCENT[spec.accent % ACCENT.length] === '#ffffff' ? '#f4f1de' : ACCENT[spec.accent % ACCENT.length]!;
    for (let y = 0; y <= 11; y++) for (let x = 0; x < CHIBI_W; x++) {
      if (((x - 15.5) / 13.5) ** 2 + ((y - 12) / 11.5) ** 2 <= 1) b.set(x, y, x > 21 ? shade(cap, -0.18) : cap);
    }
    b.rect(3, 11, 28, 12, shade(cap, -0.3));
    b.rect(13, 3, 18, 7, '#e8554e'); // 모자 마크
    b.rect(14, 4, 17, 6, '#ffffff');
  }
  drawGlasses(b, spec.glasses);
}

/** 캐릭터 1프레임 */
export function drawChibi(spec: ChibiSpec, exp: ChibiExpression = 'normal'): PixelBuffer {
  const b = new PixelBuffer(CHIBI_W, CHIBI_H);
  const hair = HAIR[spec.hairColor % HAIR.length]!;
  const { back } = hairMask(spec.hair);
  for (const key of back) { const [x, y] = key.split(',').map(Number) as [number, number]; b.set(x, y, shade(hair, -0.18)); }
  drawBody(b, spec, exp);
  drawHead(b, spec, exp);
  b.outline(OUTLINE, CHIBI_H - 2);
  return b;
}

/** 표정 5종 스프라이트 시트 (32x40 × 5) */
export function createChibiSheet(spec: ChibiSpec): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CHIBI_W * CHIBI_EXPRESSIONS.length;
  canvas.height = CHIBI_H;
  const ctx = canvas.getContext('2d')!;
  CHIBI_EXPRESSIONS.forEach((exp, i) => ctx.drawImage(drawChibi(spec, exp).toCanvas(), i * CHIBI_W, 0));
  return canvas;
}
