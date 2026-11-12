/**
 * 슬라이드 이동 (추천안 A, 2026-11-10): 승인된 한 장짜리 캐릭터 PNG를 그대로 쓰고,
 * 움직이는 동안만 그림 전체를 1픽셀(원본 그림 픽셀) 위아래로 반동시킨다. 늘이기·기울이기·회전은 없다.
 * 방향: 움직이면 진행 방향, 멈추면 마지막 방향(resolveFacing). 그림 원래 방향과 다르면 가로 반전.
 */
import { WALK_FRAME_MS } from './walkSprites';

export type Facing = -1 | 1;

/** 반동: 움직이는 동안 120ms마다 0 ↔ 1 (위로 올라가는 원본 픽셀 수). 멈추면 0 */
export function slideBob(moving: boolean, now: number): 0 | 1 {
  return moving && Math.floor(now / WALK_FRAME_MS) % 2 === 1 ? 1 : 0;
}

/** 그림 원래 방향 (AvatarSpec.idleFacing, 없으면 오른쪽) */
export function baseFacingOf(idleFacing: 'left' | 'right' | undefined): Facing {
  return idleFacing === 'left' ? -1 : 1;
}

/** 지금 바라보는 방향이 그림 원래 방향과 다르면 가로 반전 */
export function slideFlip(facing: Facing, base: Facing): boolean {
  return facing !== base;
}
