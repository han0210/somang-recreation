/**
 * 소망호 창가 탑승자 그리기 (공용, 2026-11-14) — 로비 캔버스와 Stage 1·2·3 DOM 열차가 같은 방법으로 그린다.
 *
 * 열차 원본(1680 × 262) 좌표 × k 크기의 겹층 캔버스에 사람마다 창 사각형으로 잘라 상반신을 그리고,
 * 창 모양 알파(window-clip)로 한 번 더 잘라 창 밖으로 나오지 않게 한다. 그 위에 창 유리 그림을 얹는 것은 부르는 쪽.
 * 자리: 명단(좌석) 순서대로 창 10개 × 2자리 (seatOf). 21번째부터는 그리지 않는다.
 * 캐릭터 그림: 걷기 시트 첫 프레임 → Idle PNG → 기존 작은 캐릭터 순 (그림이 아직 안 왔으면 그 사람은 다음 그리기에서).
 */
import { seatOf, SX2 } from '../art/somangExpressV2';
import type { AvatarSpec } from '../game/types';
import { createWalkerSheet, WALKER_H, WALKER_W } from './art/chibiWalker';
import { idleSpriteFor } from './assets/idleSprites';
import { walkSpriteFor } from './assets/walkSprites';

/** 창 위쪽에서 머리 꼭대기까지 (열차 원본 픽셀) */
export const SEAT_HEAD_TOP = 10;
/** 앉은 사람 높이 (열차 원본 픽셀): 창 안에서만 작게, 전역 캐릭터 크기는 그대로 */
export const SEAT_AVATAR_H = 80;

export interface SeatedPassenger { id: string; avatar: AvatarSpec }

/** 열차 창가에 앉는 사람: 탑승(boarded)한 참가자를 명단 순서로 (순수 함수) */
export function trainPassengers(participants: ReadonlyArray<{ id: string; boarded: boolean; avatar: AvatarSpec }>): SeatedPassenger[] {
  return participants.filter((p) => p.boarded).map((p) => ({ id: p.id, avatar: p.avatar }));
}

const sheets = new Map<string, HTMLCanvasElement>();
function legacySheet(spec: AvatarSpec): HTMLCanvasElement {
  const key = JSON.stringify({ ...spec, faceImage: undefined, headless: false });
  let sheet = sheets.get(key);
  if (!sheet) {
    sheet = createWalkerSheet(spec, { headless: false });
    sheets.set(key, sheet);
  }
  return sheet;
}

/**
 * 앉은 사람 한 명 (서 있는 첫 프레임을 창 안 크기로 부드럽게 축소).
 * @returns 실제 그림(걷기 시트·Idle PNG)으로 그렸으면 true, 아직 그림이 안 와서 기존 캐릭터로 그렸으면 false
 */
export function drawSeatedBust(lc: CanvasRenderingContext2D, spec: AvatarSpec, cx: number, top: number, height: number): boolean {
  lc.imageSmoothingEnabled = true;
  lc.imageSmoothingQuality = 'high';
  const walk = walkSpriteFor(spec.walkSprite);
  if (walk) {
    const sh = walk.footRow + 1 - walk.topRow;
    const w = (walk.frameWidth * height) / sh;
    lc.drawImage(walk.image, 0, walk.topRow, walk.frameWidth, sh, cx - w / 2, top, w, height);
    return true;
  }
  const idle = idleSpriteFor(spec.idleSprite);
  if (idle) {
    const sh = idle.footRow + 1 - idle.topRow;
    const w = (idle.width * height) / sh;
    lc.drawImage(idle.image, 0, idle.topRow, idle.width, sh, cx - w / 2, top, w, height);
    return true;
  }
  lc.imageSmoothingEnabled = false; // 기존 작은 픽셀 캐릭터는 최근접
  const sheet = legacySheet(spec);
  const w = (WALKER_W * height) / WALKER_H;
  lc.drawImage(sheet, 0, 0, WALKER_W, WALKER_H, cx - w / 2, top, w, height);
  return !spec.walkSprite && !spec.idleSprite; // 그림이 지정돼 있는데 아직 안 왔으면 다시 그려야 함
}

/**
 * 겹층 캔버스(layer)에 창가 탑승자를 그린다. layer 크기는 열차 원본 × k로 맞춘다.
 * @param k 열차 원본 픽셀 → 겹층 픽셀 배율
 * @param windowClip 창 모양 알파 그림 (불러온 것). 없으면 창 사각형으로만 자른다
 * @returns 모두 실제 그림으로 그렸으면 true (false면 그림이 오는 대로 다시 그리기)
 */
export function paintSeatedLayer(layer: HTMLCanvasElement, seated: readonly SeatedPassenger[], k: number, windowClip: CanvasImageSource | null): boolean {
  const W = Math.max(1, Math.ceil(SX2.w * k));
  const H = Math.max(1, Math.ceil(SX2.h * k));
  if (layer.width !== W || layer.height !== H) { layer.width = W; layer.height = H; }
  const lc = layer.getContext('2d');
  if (!lc) return true;
  lc.setTransform(1, 0, 0, 1, 0, 0);
  lc.globalCompositeOperation = 'source-over';
  lc.clearRect(0, 0, W, H);
  let complete = true;
  seated.forEach((p, i) => {
    const slot = seatOf(i);
    if (!slot) return; // 21번째부터는 자리 없음
    const [rx, ry, rw, rh] = slot.rect;
    lc.save();
    lc.beginPath();
    lc.rect(rx * k, ry * k, rw * k, rh * k);
    lc.clip();
    if (!drawSeatedBust(lc, p.avatar, slot.seat[0] * k, (ry + SEAT_HEAD_TOP) * k, SEAT_AVATAR_H * k)) complete = false;
    lc.restore();
  });
  if (windowClip) {
    lc.globalCompositeOperation = 'destination-in';
    lc.imageSmoothingEnabled = true;
    lc.drawImage(windowClip, 0, 0, W, H);
    lc.globalCompositeOperation = 'source-over';
  }
  return complete;
}
