/**
 * 참가자 휴대폰(/join/) 승인 UI 그림 mobile-approved-v1 (2026-11-14) — 경로·크기·순수 배치 계산 (테스트 대상).
 *
 * - 그림 15장: public/assets/lobby/ui/mobile-approved-v1/ (QA: design-references/mobile-ui-concept-v1/ASSET_QA_REPORT.md).
 *   모두 RGBA, 보이는 틀은 PNG 안 (3, 3)에서 시작한다. 글자·화살표 기호는 앱이 Galmuri로 그린다.
 * - 틀은 CSS 9-slice(border-image)로 늘려 쓴다: 모서리 장식이 들어가는 MOBILE_UI_SLICE 테두리는 늘리지 않는다.
 * - 탑승 문 표시(boarding-marker)는 휴대폰 로비 캔버스에 월드 좌표로 그린다 (카메라와 함께 움직임).
 */
import { DOOR_BOX, DOOR_X, REF_TO_ART, REF_TO_GAME } from '../lobby/orangeRoof';
import type { LobbyScene } from '../lobby/geometry';
import { PHONE_VIEW_H, type WorldMarker } from '../lobby/lobbyRenderer';

export const MOBILE_UI_BASE = '/assets/lobby/ui/mobile-approved-v1/';

export const MOBILE_UI_FILES = {
  entryPanel: 'entry-panel.png',
  characterFrame: 'character-preview-frame.png',
  nameInput: 'name-input-frame.png',
  waitingPanel: 'waiting-panel.png',
  nameChip: 'name-chip.png',
  countChip: 'count-chip.png',
  directionIdle: 'direction-idle.png',
  directionPressed: 'direction-pressed.png',
  directionDisabled: 'direction-disabled.png',
  secondaryAction: 'secondary-action.png',
  primaryAction: 'primary-action.png',
  primaryDisabled: 'primary-disabled.png',
  boardingReady: 'boarding-ready.png',
  boardingDisabled: 'boarding-disabled.png',
  boardingMarker: 'boarding-marker.png',
} as const;
export type MobileUiKey = keyof typeof MOBILE_UI_FILES;

/** PNG 캔버스 크기 (QA 표) */
export const MOBILE_UI_SIZES: Record<MobileUiKey, [number, number]> = {
  entryPanel: [624, 261], characterFrame: [152, 196], nameInput: [394, 61], waitingPanel: [372, 109],
  nameChip: [134, 46], countChip: [148, 46],
  directionIdle: [70, 62], directionPressed: [70, 62], directionDisabled: [70, 62],
  secondaryAction: [179, 62], primaryAction: [193, 62], primaryDisabled: [151, 62],
  boardingReady: [222, 62], boardingDisabled: [222, 62], boardingMarker: [150, 47],
};

/** 보이는 틀 시작 (투명 여백) */
export const MOBILE_UI_FRAME_PAD = 3;

export const mobileUiUrl = (k: MobileUiKey) => `${MOBILE_UI_BASE}${MOBILE_UI_FILES[k]}`;

/**
 * 탑승 문 표시 PNG 안 (실측): 아래 화살표 끝 (화살표 x 95–100, y 38–41 → 가운데 97.5, 아래 42)
 * 글자 자리 = 틀 몸통 가운데 (몸통 x 3–144, y 3–37). 화살표는 몸통 가운데보다 오른쪽에 있다.
 */
export const BOARDING_MARKER_TIP: [number, number] = [97.5, 42];
export const BOARDING_MARKER_TEXT_AT: [number, number] = [74, 20];
export const BOARDING_MARKER_TEXT = '소망호 탑승';
/** 화살표 끝과 문 윗변 사이 (1920 기준 px) */
const MARKER_GAP_REF = 6;
/** 기준 휴대폰 높이 (승인 시안 844 × 390): 이 높이에서 그림 1픽셀 = 화면 1px */
const REF_PHONE_H = 390;

/**
 * 탑승 문 표시 자리 (로비 캔버스 에셋 픽셀). 화살표 끝이 탑승 문 가운데 바로 위를 가리킨다.
 * @returns x·y = PNG 캔버스 왼쪽 위, k = 그림 1픽셀당 에셋 픽셀 (844 × 390에서 화면 1px)
 */
export function boardingMarkerBox(): { x: number; y: number; w: number; h: number; k: number } {
  const cssPerArt = (REF_TO_GAME / REF_TO_ART) * (REF_PHONE_H / PHONE_VIEW_H);
  const k = 1 / cssPerArt;
  const [w, h] = MOBILE_UI_SIZES.boardingMarker;
  const tipX = DOOR_X * REF_TO_ART;
  const tipY = (DOOR_BOX.y - MARKER_GAP_REF) * REF_TO_ART;
  return { x: tipX - BOARDING_MARKER_TIP[0] * k, y: tipY - BOARDING_MARKER_TIP[1] * k, w: w * k, h: h * k, k };
}

/** 탑승 문 표시 글자 크기 (그림 픽셀 = 844 × 390에서 화면 px) */
const MARKER_TEXT_PX = 13;

/** 로비 렌더러에 넘길 탑승 문 표시 (그림을 받은 뒤) */
export function boardingMarker(image: CanvasImageSource): WorldMarker {
  const b = boardingMarkerBox();
  return {
    image, x: b.x, y: b.y, w: b.w, h: b.h,
    text: BOARDING_MARKER_TEXT,
    textX: b.x + BOARDING_MARKER_TEXT_AT[0] * b.k,
    textY: b.y + BOARDING_MARKER_TEXT_AT[1] * b.k,
    textSize: Math.round(MARKER_TEXT_PX * b.k),
  };
}

/**
 * 로비 오른쪽 아래 탑승(입장) 버튼 글자.
 * @param ready 문(입구) 앞이라 누를 수 있음  @param busy 요청 중
 * @returns 엔딩 광장은 버튼이 없어 null
 */
export function lobbyEnterLabel(scene: Pick<LobbyScene, 'kind'>, ready: boolean, busy: boolean): string | null {
  if (scene.kind === 'ending') return null;
  if (scene.kind === 'initial') return busy ? '탑승 중…' : ready ? '소망호 탑승하기' : '탑승하기';
  return busy ? '입장 중…' : '입장하기';
}
