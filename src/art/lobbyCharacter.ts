/**
 * ⚠ 기술 테스트용 임시 캐릭터 (디자인 반려됨). 최종 캐릭터는 승인된 스프라이트(docs/LOBBY_ASSETS.md 4.4)로 교체한다.
 *
 * 로비용 전신 캐릭터 프레임 (24 × 40).
 * 기존 아바타(24 × 32 상반신, avatar.ts)를 그대로 위에 쓰고 아래에 다리·신발 8줄을 붙인다.
 * → 열차·스테이지 화면의 캐릭터와 얼굴·옷이 같다. 뒷모습 프레임은 만들지 않는다(정면 + 좌우 걷기).
 *
 * 프레임: 0 대기, 1 대기(눈 깜빡임), 2 걷기 A, 3 걷기 B
 * 왼쪽으로 걸을 때는 그리는 쪽에서 좌우 반전한다.
 */
import type { AvatarSpec } from '../game/types';
import { AVATAR_H, AVATAR_W, drawAvatar, drawBody, FACE_SIZE } from './avatar';
import { PAL, shade } from './palette';
import { PixelBuffer } from './pixelBuffer';

export const BODY_W = AVATAR_W;
export const BODY_H = AVATAR_H + 8;
export const FRAME_COUNT = 4;

const PANTS = ['#2e3a5c', '#3b4f7a', '#4a3b2e', '#2b2b33', '#5a6b8c'];
const SHOE = '#1d1a24';

/** 다리 한 쪽: x0 왼쪽 끝, lift 들어 올린 픽셀 수, forward 앞(옆)으로 내민 픽셀 수 */
function leg(buf: PixelBuffer, x0: number, pants: string, lift: number, forward: number): void {
  const top = AVATAR_H;
  const bottom = BODY_H - 1 - lift;
  buf.rect(x0, top, x0 + 3, bottom - 2, pants);
  buf.rect(x0 + 3, top, x0 + 3, bottom - 2, shade(pants, -0.25));
  buf.rect(x0 + forward, bottom - 1, x0 + 3 + forward, bottom, SHOE);
}

function legs(buf: PixelBuffer, spec: AvatarSpec, phase: 0 | 1 | 2): void {
  const pants = PANTS[(spec.shirt + spec.skin) % PANTS.length]!;
  if (phase === 0) {
    leg(buf, 7, pants, 0, 0);
    leg(buf, 13, pants, 0, 0);
  } else if (phase === 1) {
    leg(buf, 6, pants, 0, 0);
    leg(buf, 14, pants, 1, 1); // 오른발을 들고 앞으로
  } else {
    leg(buf, 6, pants, 1, -1);
    leg(buf, 14, pants, 0, 0);
  }
  // 다리 외곽선
  for (let y = AVATAR_H; y < BODY_H; y++) {
    for (let x = 0; x < BODY_W; x++) {
      if (buf.get(x, y) !== null) continue;
      const n = [buf.get(x - 1, y), buf.get(x + 1, y), buf.get(x, y + 1)];
      if (n.some((c) => c !== null && c !== PAL.outline)) buf.set(x, y, PAL.outline);
    }
  }
}

/** 프레임 버퍼 (faceImage가 있으면 머리는 그리지 않고, 캔버스 단계에서 얼굴 PNG를 덮는다) */
export function drawLobbyFrame(spec: AvatarSpec, frame: number): PixelBuffer {
  const buf = new PixelBuffer(BODY_W, BODY_H);
  const top = spec.faceImage ? drawBody(spec) : drawAvatar(spec, frame === 1 ? 'blink' : 'normal');
  legs(buf, spec, frame === 2 ? 1 : frame === 3 ? 2 : 0);
  buf.blit(top, 0, 0);
  return buf;
}

/** 프레임 4칸을 가로로 이어 붙인 시트 (캔버스) */
export function createLobbySheet(spec: AvatarSpec, face?: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = BODY_W * FRAME_COUNT;
  canvas.height = BODY_H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  for (let f = 0; f < FRAME_COUNT; f++) {
    ctx.drawImage(drawLobbyFrame(spec, f).toCanvas(1), f * BODY_W, 0);
    if (face) ctx.drawImage(face, f * BODY_W, 0, FACE_SIZE, FACE_SIZE);
  }
  return canvas;
}
