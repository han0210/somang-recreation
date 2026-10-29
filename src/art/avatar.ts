/**
 * 파츠 조합 아바타 (24x32).
 * - 0~23행: 머리(얼굴+헤어) 영역 → 사진 기반 얼굴 PNG(24x24)로 교체 가능한 영역
 * - 20~31행: 목·상의 (파츠 조합, 항상 생성)
 * 버스 창문 안에서는 상반신만 보이므로 다리는 그리지 않는다.
 */
import type { AvatarSpec, HairStyle } from '../game/types';
import { PAL, shade } from './palette';
import { PixelBuffer } from './pixelBuffer';

export const AVATAR_W = 24;
export const AVATAR_H = 32;
export const FACE_SIZE = 24;

type Span = readonly [number, number, number];

const FACE: Span[] = [
  [5, 8, 15], [6, 7, 16], ...Array.from({ length: 10 }, (_, i) => [7 + i, 6, 17] as const),
  [17, 7, 16], [18, 8, 15], [19, 9, 14],
];

const CAP: Span[] = [[2, 9, 14], [3, 7, 16], [4, 6, 17], [5, 5, 18], [6, 5, 18], [7, 5, 18]];

/** 헤어스타일별 픽셀 구간 */
const HAIR: Record<HairStyle, Span[]> = {
  short: [...CAP, [8, 5, 8], [8, 13, 18], [9, 5, 6], [9, 17, 18], [10, 5, 5], [10, 18, 18]],
  buzz: [[3, 8, 15], [4, 6, 17], [5, 6, 17], [6, 6, 6], [6, 17, 17]],
  bob: [
    ...CAP, [8, 5, 9], [8, 14, 18],
    ...Array.from({ length: 8 }, (_, i) => [[9 + i, 4, 6], [9 + i, 17, 19]] as Span[]).flat(),
    [17, 4, 7], [17, 16, 19],
  ],
  long: [
    ...CAP, [8, 5, 8], [8, 15, 18],
    ...Array.from({ length: 15 }, (_, i) => [[9 + i, 4, 6], [9 + i, 17, 19]] as Span[]).flat(),
  ],
  ponytail: [
    ...CAP, [8, 5, 8], [8, 13, 18], [9, 5, 6], [9, 17, 18],
    ...Array.from({ length: 9 }, (_, i) => [6 + i, 19, 21] as const), [15, 20, 21],
  ],
  curly: [
    [1, 8, 8], [1, 10, 10], [1, 13, 13], [1, 15, 15], [2, 7, 16], [3, 6, 17], [4, 5, 18],
    [5, 4, 19], [6, 4, 19], [7, 4, 19], [8, 4, 7], [8, 10, 11], [8, 16, 19],
    ...Array.from({ length: 5 }, (_, i) => [[9 + i, 4, 6], [9 + i, 17, 19]] as Span[]).flat(),
  ],
};

function drawGlasses(buf: PixelBuffer, style: AvatarSpec['glasses']): void {
  if (style === 'none') return;
  const c = PAL.glasses;
  for (const x0 of [7, 13]) {
    const x1 = x0 + 3;
    buf.rect(x0 + 1, 9, x1 - 1, 9, c);
    buf.rect(x0 + 1, 13, x1 - 1, 13, c);
    buf.rect(x0, 10, x0, 12, c);
    buf.rect(x1, 10, x1, 12, c);
    if (style === 'square') [[x0, 9], [x1, 9], [x0, 13], [x1, 13]].forEach(([x, y]) => buf.set(x!, y!, c));
  }
  buf.rect(11, 10, 12, 10, c); // 브리지
  buf.set(6, 10, c);
  buf.set(17, 10, c);
}

/** 표정 프레임: 기본 / 눈 깜빡임 / 환호(정답·레벨업) */
export type Expression = 'normal' | 'blink' | 'cheer';
export const EXPRESSIONS: Expression[] = ['normal', 'blink', 'cheer'];

function drawEyesAndMouth(buf: PixelBuffer, expression: Expression, skin: string): void {
  if (expression === 'normal') {
    for (const x of [8, 14]) {
      buf.rect(x, 11, x + 1, 12, PAL.eye);
      buf.set(x + 1, 11, '#ffffff'); // 눈 반짝임
    }
    buf.rect(11, 15, 12, 15, PAL.mouth);
  } else if (expression === 'blink') {
    for (const x of [8, 14]) buf.rect(x, 12, x + 1, 12, PAL.eye);
    buf.rect(11, 15, 12, 15, PAL.mouth);
  } else {
    // 웃는 눈(^ ^) + 벌린 입
    for (const x of [8, 14]) {
      buf.set(x - 1, 12, PAL.eye); buf.set(x, 11, PAL.eye); buf.set(x + 1, 11, PAL.eye); buf.set(x + 2, 12, PAL.eye);
    }
    buf.rect(10, 15, 13, 15, '#6a1a2a');
    buf.rect(11, 16, 12, 16, '#e86a7a');
    buf.set(10, 16, shade(skin, -0.12));
  }
}

/** 머리(얼굴+헤어) 24x24. 사진 기반 얼굴이 없을 때의 기본 얼굴 */
export function drawHead(spec: AvatarSpec, expression: Expression = 'normal'): PixelBuffer {
  const buf = new PixelBuffer(FACE_SIZE, FACE_SIZE);
  const skin = PAL.skin[spec.skin % PAL.skin.length]!;
  const skinShade = shade(skin, -0.13);
  const hair = PAL.hair[spec.hairColor % PAL.hair.length]!;

  buf.spans(FACE, skin);
  buf.rect(5, 11, 5, 13, skin); // 귀
  buf.rect(18, 11, 18, 13, skinShade);
  // 오른쪽 아래 그림자 (빛은 왼쪽 위)
  for (const [y, , x1] of FACE) { buf.set(x1, y, skinShade); if (y > 12) buf.set(x1 - 1, y, skinShade); }
  buf.spans(FACE.slice(-3), skinShade);
  buf.set(7, 9, shade(skin, 0.12)); buf.set(7, 10, shade(skin, 0.12)); // 볼 하이라이트
  drawEyesAndMouth(buf, expression, skin);
  buf.rect(6, 14, 7, 14, PAL.blush);
  buf.rect(15, 14, 16, 14, PAL.blush);
  // 헤어: 기본 → 오른쪽·아래 그림자 → 왼쪽 위 하이라이트
  const spans = HAIR[spec.hairStyle];
  buf.spans(spans, hair);
  const hairShade = shade(hair, -0.3);
  for (const [y, x0, x1] of spans) {
    buf.set(x1, y, hairShade);
    if (y > 7) for (let x = x0; x <= x1; x++) if (x > 14 || y > 14) buf.set(x, y, hairShade);
  }
  const hl = shade(hair, 0.4);
  buf.rect(8, 3, 11, 3, hl);
  buf.rect(7, 4, 8, 4, hl);
  buf.set(6, 5, hl);
  // 앞머리 아래 얼굴 그림자
  for (let x = 6; x <= 17; x++) if (buf.get(x, 8) === skin && buf.get(x, 7) === hair) buf.set(x, 8, skinShade);
  drawGlasses(buf, spec.glasses);
  buf.outline(PAL.outline);
  return buf;
}

/** 목·상의 (전체 24x32 좌표계) */
export function drawBody(spec: AvatarSpec): PixelBuffer {
  const buf = new PixelBuffer(AVATAR_W, AVATAR_H);
  const skin = PAL.skin[spec.skin % PAL.skin.length]!;
  const shirt = PAL.shirt[spec.shirt % PAL.shirt.length]!;
  buf.rect(10, 19, 13, 21, skin);
  buf.spans([[21, 8, 15], [22, 6, 17]], shirt);
  buf.rect(4, 23, 19, AVATAR_H - 1, shirt);
  buf.rect(4, 28, 19, AVATAR_H - 1, shade(shirt, -0.15)); // 아래쪽 음영
  buf.rect(16, 23, 19, AVATAR_H - 1, shade(shirt, -0.22)); // 오른쪽 음영
  buf.rect(5, 23, 6, 27, shade(shirt, 0.18)); // 왼쪽 어깨 하이라이트
  buf.rect(8, 26, 8, 30, shade(shirt, -0.1)); // 팔 경계 주름
  buf.rect(15, 26, 15, 30, shade(shirt, -0.28));
  buf.rect(11, 21, 12, 22, skin); // V넥
  buf.set(10, 21, shade(shirt, 0.4));
  buf.set(13, 21, shade(shirt, 0.4));
  buf.outline(PAL.outline, AVATAR_H - 2);
  return buf;
}

/** 아바타 전체 버퍼 (몸 → 머리 순서로 겹침) */
export function drawAvatar(spec: AvatarSpec, expression: Expression = 'normal'): PixelBuffer {
  const buf = drawBody(spec);
  buf.blit(drawHead(spec, expression), 0, 0);
  return buf;
}

/**
 * 표정 프레임을 가로로 이어 붙인 스프라이트 시트 (24x32 × 3).
 * 사진 기반 얼굴(face)이 있으면 표정 변화 없이 같은 얼굴을 3칸에 그린다.
 */
export function createAvatarSheet(spec: AvatarSpec, face?: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = AVATAR_W * EXPRESSIONS.length;
  canvas.height = AVATAR_H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  EXPRESSIONS.forEach((exp, i) => {
    ctx.drawImage(createAvatarCanvas({ ...spec }, 1, face, exp), i * AVATAR_W, 0);
  });
  return canvas;
}

/**
 * 아바타 캔버스 생성. faceImage(사진 기반 얼굴)가 로드되어 있으면 머리 영역을 그 이미지로 교체.
 * @param face 미리 로드된 24x24 얼굴 이미지 (없으면 파츠 얼굴)
 */
export function createAvatarCanvas(spec: AvatarSpec, scale = 1, face?: HTMLImageElement, expression: Expression = 'normal'): HTMLCanvasElement {
  if (!face) return drawAvatar(spec, expression).toCanvas(scale);
  const canvas = drawBody(spec).toCanvas(scale);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(face, 0, 0, FACE_SIZE * scale, FACE_SIZE * scale);
  return canvas;
}
