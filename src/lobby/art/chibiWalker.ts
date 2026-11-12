/**
 * 로비용 전신 치비 캐릭터 (32 × 48 픽셀, 승인된 로비 레퍼런스 비율).
 * - 머리가 키의 약 55% (레퍼런스: 큰 둥근 머리, 짧은 몸, 짧은 다리)
 * - 정면 기준 그림을 걸을 때 얼굴을 진행 방향으로 1픽셀 돌려 3/4 느낌을 낸다 (뒷모습 없음)
 * - 오른쪽 기준으로 그리고, 왼쪽은 그리는 쪽에서 좌우 반전한다.
 *
 * 프레임 (가로 한 줄 시트):
 *   0 대기   1 대기(눈 깜빡)   2~5 걷기 4단계
 * 참가자 모습은 기존 AvatarSpec(피부·머리 모양·머리색·안경·옷 색)에서 그대로 만든다 (명단 데이터 변경 없음).
 */
import type { AvatarSpec, HairStyle } from '../../game/types';
import { shade } from '../../art/palette';
import { PixelBuffer } from '../../art/pixelBuffer';

export const WALKER_W = 32;
export const WALKER_H = 48;
export const WALKER_FRAMES = 6;
/** 발바닥 행 (프레임 안 y) */
export const WALKER_FOOT = 47;

const OUTLINE = '#24161f';
const SKIN = [
  ['#fbe3cf', '#f2c9aa', '#d9a07c'],
  ['#f3d0b0', '#e3b08a', '#c48a66'],
  ['#e0b08a', '#c99068', '#a46a4a'],
];
const HAIR = [
  ['#3a2a30', '#241a20', '#5a4248'],
  ['#6b3a22', '#4a2616', '#8e5232'],
  ['#8a5a32', '#62401f', '#b07a48'],
  ['#c08850', '#94622e', '#e0aa6c'],
];
/** 옷 색: 레퍼런스의 빨강·보라·파랑·노랑·초록 재킷 */
const JACKET = ['#e2453a', '#f0a13a', '#f2cf4a', '#4fae5a', '#3d8ee0', '#5566d8', '#9a5ad8', '#e8689a', '#d8d2c0', '#4a4e64'];
const PANTS = ['#33354b', '#3a3f5c', '#4a3a36', '#2c3040'];
const SHOE = '#3a2a2e';
const EYE = '#2a1820';
const MOUTH = '#a8404e';
const BLUSH = '#f39a9a';
const GLASS = '#1e1820';

interface Pose {
  bob: number; // 몸 전체를 위로 올리는 픽셀 (걷기 반동)
  legL: [number, number]; // [x 이동, 들어올림]
  legR: [number, number];
  armL: number; // 팔 앞뒤 (x 이동)
  armR: number;
  look: number; // 얼굴 방향 (오른쪽 +1)
  blink: boolean;
}

const POSES: Pose[] = [
  { bob: 0, legL: [0, 0], legR: [0, 0], armL: 0, armR: 0, look: 0, blink: false },
  { bob: 0, legL: [0, 0], legR: [0, 0], armL: 0, armR: 0, look: 0, blink: true },
  { bob: 1, legL: [-2, 0], legR: [2, 1], armL: 1, armR: -1, look: 1, blink: false },
  { bob: 0, legL: [-1, 0], legR: [1, 0], armL: 0, armR: 0, look: 1, blink: false },
  { bob: 1, legL: [2, 1], legR: [-2, 0], armL: -1, armR: 1, look: 1, blink: false },
  { bob: 0, legL: [1, 0], legR: [-1, 0], armL: 0, armR: 0, look: 1, blink: false },
];

/** 타원 안쪽 판정 */
const inEllipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) =>
  ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

/** 머리 모양 마스크: 앞머리(얼굴 위)와 뒷머리(머리 뒤·어깨) */
function hairShape(style: HairStyle, x: number, y: number, look: number): 'front' | 'back' | null {
  const cx = 15.5 + look * 0.5;
  const crown = inEllipse(x, y, cx, 12, 13.5, 11.5);
  // 앞머리 아랫선: 가운데가 조금 내려온 물결
  const fringe = 9 + Math.round(Math.sin((x - cx) * 0.9) * 1.2) + (Math.abs(x - cx) > 8 ? 2 : 0);
  if (style === 'buzz') {
    if (inEllipse(x, y, cx, 11, 12.5, 9.5) && y <= 8) return 'front';
    return null;
  }
  if (crown && y <= fringe) return 'front';
  const side = Math.abs(x - cx);
  switch (style) {
    case 'short':
      if (crown && y <= 15 && side >= 10.5) return 'front';
      return null;
    case 'curly':
      if (inEllipse(x, y, cx, 11, 15, 12.5) && (y <= fringe + 1 || side >= 10)) return 'front';
      return null;
    case 'bob':
      if (y >= 6 && y <= 23 && side >= 9.5 && side <= 14.5) return 'front';
      return null;
    case 'long':
      if (y >= 6 && y <= 33 && side >= 9.5 && side <= 14.5) return y > 23 ? 'back' : 'front';
      return null;
    case 'ponytail':
      if (crown && y <= 14 && side >= 10.5) return 'front';
      // 옆으로 묶은 머리 (레퍼런스의 양갈래 느낌)
      if (inEllipse(x, y, cx - 14, 18, 3, 7) || inEllipse(x, y, cx + 14, 18, 3, 7)) return 'back';
      return null;
  }
}

/** 한 프레임 그리기 */
/**
 * @param opts.headless true면 머리(뒷머리·얼굴·귀·앞머리·눈·볼·입·안경)를 그리지 않는다.
 *   승인 캐릭터 머리 PNG(headSprite)를 몸 위에 따로 얹는 테스트용 (2026-11-10, 로컬 테스트 출연자만).
 */
export function drawWalkerFrame(spec: AvatarSpec, frame: number, opts: { headless?: boolean } = {}): PixelBuffer {
  const pose = POSES[frame % WALKER_FRAMES]!;
  const buf = new PixelBuffer(WALKER_W, WALKER_H);
  const skin = SKIN[spec.skin % SKIN.length]!;
  const hair = HAIR[spec.hairColor % HAIR.length]!;
  const jacket = JACKET[spec.shirt % JACKET.length]!;
  const jacketTones = [shade(jacket, -0.35), shade(jacket, -0.15), jacket, shade(jacket, 0.25)];
  const pants = PANTS[(spec.shirt + spec.skin) % PANTS.length]!;
  const up = pose.bob; // 위로 올림
  const look = pose.look;

  // ── 다리 (몸통 아래) ──
  const legTop = 39 - up;
  const drawLeg = (x0: number, [dx, lift]: [number, number]) => {
    const bottom = WALKER_FOOT - lift;
    for (let y = legTop; y <= bottom - 2; y++) for (let x = x0 + dx; x <= x0 + dx + 3; x++) {
      buf.set(x, y, x === x0 + dx + 3 ? shade(pants, -0.25) : pants);
    }
    // 신발 (앞코가 진행 방향으로)
    for (let x = x0 + dx - (look < 0 ? 1 : 0); x <= x0 + dx + 3 + (look > 0 ? 1 : 0); x++) {
      buf.set(x, bottom - 1, SHOE);
      buf.set(x, bottom, shade(SHOE, -0.3));
    }
    buf.set(x0 + dx + 1, bottom - 1, shade(SHOE, 0.35));
  };
  drawLeg(10, pose.legL);
  drawLeg(18, pose.legR);

  // ── 뒷머리 (몸 뒤) ──
  if (!opts.headless) for (let y = 0; y < WALKER_H; y++) for (let x = 0; x < WALKER_W; x++) {
    if (hairShape(spec.hairStyle, x, y + up, look) === 'back') buf.set(x, y, hair[1]!);
  }

  // ── 몸통 (재킷) ──
  const bodyTop = 27 - up;
  const bodyBottom = 39 - up;
  for (let y = bodyTop; y <= bodyBottom; y++) {
    const inset = y === bodyTop ? 2 : y === bodyTop + 1 ? 1 : 0;
    for (let x = 8 + inset; x <= 23 - inset; x++) {
      // 셀 음영: 왼쪽 어깨 밝게, 오른쪽 3줄 어둡게
      buf.set(x, y, x <= 9 + inset && y < bodyTop + 6 ? jacketTones[3]! : x >= 21 - inset ? jacketTones[1]! : jacketTones[2]!);
    }
  }
  // 안쪽 흰 티 + 지퍼 라인
  for (let y = bodyTop; y <= bodyTop + 4; y++) {
    const w = Math.max(0, 2 - (y - bodyTop) / 2);
    for (let x = Math.round(14.5 - w); x <= Math.round(16.5 + w); x++) buf.set(x, y, '#f4f1e8');
  }
  for (let y = bodyTop + 5; y <= bodyBottom; y++) buf.set(15 + (look > 0 ? 1 : 0), y, shade(jacket, -0.4));
  // 밑단
  for (let x = 8; x <= 23; x++) buf.set(x, bodyBottom, shade(jacket, -0.3));

  // ── 팔 + 손 ──
  const drawArm = (x0: number, swing: number) => {
    for (let y = bodyTop + 2; y <= bodyTop + 9; y++) for (let x = x0; x <= x0 + 2; x++) {
      buf.set(x + (y > bodyTop + 5 ? swing : 0), y, x === x0 ? jacketTones[1]! : jacketTones[2]!);
    }
    buf.rect(x0 + swing, bodyTop + 10, x0 + 2 + swing, bodyTop + 11, skin[0]!);
    buf.set(x0 + 2 + swing, bodyTop + 11, skin[1]!);
  };
  drawArm(5, -pose.armL);
  drawArm(24, pose.armR);

  // ── 머리 ── (headless면 몸만: 외곽선만 그리고 끝)
  if (opts.headless) { buf.outline(OUTLINE); return buf; }
  const headCx = 15.5 + look * 0.5;
  const faceTop = 6 - up;
  // 얼굴(피부): 둥근 형태, 셀 음영 (오른쪽·아래 가장자리만 어둡게)
  const faceIn = (x: number, y: number) => inEllipse(x, y + up, headCx, 15, 11.5, 11) && y + up >= 5;
  for (let y = 0; y < 30; y++) for (let x = 0; x < WALKER_W; x++) {
    if (!faceIn(x, y)) continue;
    const edge = !faceIn(x + 2, y) || !faceIn(x, y + 2);
    buf.set(x, y, edge ? skin[1]! : skin[0]!);
  }
  // 귀
  buf.rect(3 + Math.min(0, look), 15 - up, 4 + Math.min(0, look), 18 - up, skin[1]!);
  buf.rect(27 + Math.max(0, look), 15 - up, 28 + Math.max(0, look), 18 - up, skin[1]!);
  // 앞머리
  for (let y = 0; y < 30; y++) for (let x = 0; x < WALKER_W; x++) {
    if (hairShape(spec.hairStyle, x, y + up, look) === 'front') {
      const hl = inEllipse(x, y + up, headCx - 4, 4, 5, 2.2); // 윗머리 반사광
      const dark = hairShape(spec.hairStyle, x + 2, y + up, look) !== 'front' && x > headCx;
      buf.set(x, y, hl ? hair[2]! : dark ? hair[1]! : hair[0]!);
    }
  }
  // 눈 (크게, 흰 반사점). 안경을 쓰면 렌즈 안을 먼저 밝게 칠한다
  const eyeY = 16 - up;
  const eyes = [10 + look, 20 + look];
  if (spec.glasses !== 'none') for (const ex of eyes) buf.rect(ex - 1, eyeY - 1, ex + 3, eyeY + 4, '#eaf2fb');
  for (const ex of eyes) {
    if (pose.blink) {
      buf.rect(ex, eyeY + 2, ex + 2, eyeY + 2, EYE);
    } else {
      buf.rect(ex, eyeY, ex + 2, eyeY + 3, EYE);
      buf.set(ex + 1, eyeY, '#ffffff');
      buf.set(ex + 2, eyeY + 1, '#ffffff');
      buf.set(ex, eyeY + 3, '#5a3a40');
    }
  }
  // 볼·입
  buf.rect(eyes[0]! - 2, eyeY + 4, eyes[0]! - 1, eyeY + 4, BLUSH);
  buf.rect(eyes[1]! + 3, eyeY + 4, eyes[1]! + 4, eyeY + 4, BLUSH);
  buf.rect(15 + look, eyeY + 6, 16 + look, eyeY + 6, MOUTH);
  // 안경
  if (spec.glasses !== 'none') {
    for (const ex of eyes) {
      const x0 = ex - 2;
      const x1 = ex + 4;
      buf.rect(x0, eyeY - 2, x1, eyeY - 2, GLASS);
      buf.rect(x0, eyeY + 5, x1, eyeY + 5, GLASS);
      buf.rect(x0, eyeY - 2, x0, eyeY + 5, GLASS);
      buf.rect(x1, eyeY - 2, x1, eyeY + 5, GLASS);
      if (spec.glasses === 'round') for (const [cx, cy] of [[x0, eyeY - 2], [x1, eyeY - 2], [x0, eyeY + 5], [x1, eyeY + 5]] as const) buf.set(cx, cy, skin[1]!);
    }
    buf.rect(eyes[0]! + 5, eyeY, eyes[1]! - 2, eyeY, GLASS);
  }
  void faceTop;

  buf.outline(OUTLINE);
  return buf;
}

/** 프레임별 몸 들썩임 (위로 올라가는 캐릭터 픽셀 수). 따로 얹는 머리도 같이 움직인다 */
export function walkerBob(frame: number): number {
  return POSES[frame % WALKER_FRAMES]!.bob;
}
/** 몸통 윗줄 (프레임 안 y, 들썩임 0 기준). 따로 얹는 머리의 턱을 여기에 맞춘다 */
export const WALKER_NECK_Y = 27;

/** 6프레임 가로 시트 (캔버스) */
export function createWalkerSheet(spec: AvatarSpec, opts: { headless?: boolean } = {}): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = WALKER_W * WALKER_FRAMES;
  canvas.height = WALKER_H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  for (let f = 0; f < WALKER_FRAMES; f++) ctx.drawImage(drawWalkerFrame(spec, f, opts).toCanvas(1), f * WALKER_W, 0);
  return canvas;
}
