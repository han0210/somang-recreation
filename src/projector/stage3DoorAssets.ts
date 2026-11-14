/**
 * Stage 3 방 전환 문 (ROOM 1 → ROOM 2, ROOM 2 → ROOM 3 공용, 2026-11-14 승인 그림).
 * 두 장 모두 960 × 1080 = 16:9 스테이지의 절반. 가운데(x = 960)에서 맞붙으면 승인된 닫힌 문 한 장이 된다.
 * 놋쇠 테두리·걸쇠는 그림에 들어 있다 → CSS로 테두리·그림자를 더하지 않는다.
 * 열림 방향·시간·계단식 움직임·동작 줄이기 설정은 기존 CSS(pr-door-left/right 애니메이션) 그대로.
 */
export const STAGE3_DOOR_BASE = '/assets/stage3/transition-doors/v1/';
export const STAGE3_DOOR_ASSETS = {
  left: `${STAGE3_DOOR_BASE}door-leaf-left.png`,
  right: `${STAGE3_DOOR_BASE}door-leaf-right.png`,
} as const;
/** 원본 크기 (1920 × 1080 스테이지의 절반) */
export const STAGE3_DOOR_LEAF = { w: 960, h: 1080 } as const;

/** 문짝 배경 스타일: 문짝 상자(스테이지 폭 50% × 높이 100%)를 그림 한 장이 그대로 채운다 */
export const doorLeafStyle = (side: 'left' | 'right') => ({ backgroundImage: `url(${STAGE3_DOOR_ASSETS[side]})` });
