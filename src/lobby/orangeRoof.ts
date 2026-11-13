/**
 * 처음 로비 「주황색 지붕 소망역」 (승인 lobby-morning-concept-v1/orange-roof, 2026-11-12) — 배치 기준 (순수 값, 테스트 대상).
 *
 * - 시안: design-references/lobby-morning-concept-v1/orange-roof/ (역 전경 · 참가자 대기 · 직접 탑승) — 배치 참고만.
 * - 그림: public/assets/lobby/orange-roof-approved-v1/ (ASSET_QA_REPORT). 열차는 소망호 classic v2 (art/somangExpressV2, 2026-11-13).
 *   열차 표시 폭(862)·정차 x(1010)·레일 y(855)는 승인 로비 그대로, 높이·top은 v2 비율로 다시 계산한다.
 * - 좌표는 1920 × 1080 기준. 로비 캔버스(1672 × 941 에셋 픽셀)에는 REF_TO_ART배, 게임 좌표(960 × 540)에는 ÷ 2.
 * - 단계 사이 로비·엔딩 광장은 이 값을 쓰지 않는다 (기존 그림·기존 좌표 그대로).
 * - UI 틀 위치는 시안에 틀 PNG를 맞춰 잰 값 (왼쪽 위 = PNG 왼쪽 위, 틀 본체는 PNG 안 (4, 4)부터).
 */
import { type DoorId, patchBox, placeTrain, stairsBox, SX2, type TrainPlacement } from '../art/somangExpressV2';

export const OR_BASE = '/assets/lobby/orange-roof-approved-v1/';
export const ORANGE_ROOF_FILES = {
  background: 'station-background.png', // 1920×1080 불투명: 역사·빈 역명판·단선·승강장
  steps: 'boarding-steps.png', // 81×108 예전 객차 문 계단 (v2부터 화면에서는 v2 계단 사용, 되돌리기용)
  title: 'title-frame.png', // 444×115
  count: 'participant-count-frame.png', // 315×123
  qr: 'qr-frame.png', // 281×271
  connection: 'connection-frame.png', // 748×167
  journey: 'journey-frame.png', // 1073×167
  boarding: 'boarding-frame.png', // 273×65
  operatorWait: 'operator-wait-frame.png', // 385×85
} as const;
export const orangeRoofUrl = (k: keyof typeof ORANGE_ROOF_FILES) => `${OR_BASE}${ORANGE_ROOF_FILES[k]}`;
export const ORANGE_ROOF_SIZES: Record<keyof typeof ORANGE_ROOF_FILES, [number, number]> = {
  background: [1920, 1080], steps: [81, 108], title: [444, 115], count: [315, 123], qr: [281, 271],
  connection: [748, 167], journey: [1073, 167], boarding: [273, 65], operatorWait: [385, 85],
};

export const REF_W = 1920;
export const REF_H = 1080;
/** 1920 기준 → 로비 캔버스 에셋 픽셀 (1672 × 941) */
export const REF_TO_ART = 1672 / REF_W;
/** 1920 기준 → 게임 좌표 (960 × 540) */
export const REF_TO_GAME = 960 / REF_W;

export interface Box { x: number; y: number; w: number; h: number }
const b = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });

/** 열차: 표시 폭 862, 정차 x 1010, 바퀴 = 레일 y 855 (승인 로비 값 그대로, 그림은 v2) */
export const TRAIN_W = 862;
export const TRAIN_X = 1010;
export const TRAIN_RAIL_Y = 855;
export const trainBox = (): TrainPlacement => placeTrain(TRAIN_W, TRAIN_X, TRAIN_RAIL_Y);
/** 참가자 발 기준선 (시안의 걷는 줄) */
export const WALK_Y = 903;
/**
 * 탑승 문 = v2 뒤 객차 문 (2026-11-13). v2 시안은 앞 객차 문이지만 이 로비에서는 앞 문이 x ≈ 1486(오른쪽 대기 줄 한가운데)이라,
 * 승인 로비의 탑승 줄(예전 계단 가운데 x ≈ 1081)에 가까운 뒤 문(x ≈ 1068)을 쓴다. 문은 탑승 가능한 동안 열림.
 */
export const BOARDING_DOOR: DoorId = 'rear';
/** 객차 문 계단: 위 = 문턱, 아래 = 걷는 줄, 폭 = 열차 배율 (v2 계단 5단을 세로로만 맞춤) */
export const STEPS = stairsBox(trainBox(), BOARDING_DOOR, WALK_Y);
/** 문(열림/닫힘 그림) 자리 */
export const DOOR_BOX = patchBox(trainBox(), SX2.doors[BOARDING_DOOR].rect);
/** 탑승 목적지 = 계단(객차 문) 가운데. 게임 좌표로는 DOOR_X × REF_TO_GAME */
export const DOOR_X = STEPS.x + STEPS.w / 2;
/** 탑승 연출: 계단 위(문턱)까지 오른다 — 발 기준선에서 계단 윗면까지 */
export const DOOR_RISE = WALK_Y - STEPS.y;

/** 배경 역명판 빈 판 가운데와 글자 줄 (앱이 그림: 소망역 / SOMANG STATION) */
export const STATION_SIGN = { cx: 359, ko: { y: 587, size: 27 }, en: { y: 610, size: 19 } } as const;

/** UI 틀 자리 (PNG 왼쪽 위 기준, 시안에 맞춰 잰 값). scale은 PNG 대비 배율 (QR 틀만 0.86) */
export const HUD = {
  title: { ...b(60, 42, 444, 115), scale: 1 },
  count: { ...b(1552, 44, 315, 123), scale: 1 },
  qr: { ...b(841, 191, 281 * 0.86, 271 * 0.86), scale: 0.86 },
  /** 아래 두 판은 시안에서 9-slice로 늘인 크기 (틀 본체 50–783 × 921–1066 · 812–1868) */
  connection: { ...b(46, 917, 741, 153), scale: 1 },
  journey: { ...b(808, 917, 1064, 153), scale: 1 },
  boarding: { ...b(947, 564, 273, 65), scale: 1 },
  operatorWait: { ...b(1476, 57, 385, 85), scale: 1 },
} as const;
/** 틀 PNG 안 본체 시작 (투명 여백) */
export const FRAME_PAD = 4;
/** 9-slice 보존 테두리 (QA 보고서: 바깥 20px) */
export const FRAME_SLICE = 20;

/**
 * 화면 구성 (시안 두 장): 운영자가 QR을 보이는 동안 = 참가자 대기(QR·입장 인원),
 * 운영자가 QR을 숨기면 = 직접 탑승(객차 문 위 「소망호 탑승하기」 · 오른쪽 위 「운영자 출발 대기」).
 * 접속 방법·여정 안내는 대기 화면에서만 (탑승 시안에는 없음).
 */
export function orangeRoofHudMode(qrVisible: boolean): { qr: boolean; count: boolean; guides: boolean; boardingSign: boolean; operatorWait: boolean } {
  return qrVisible
    ? { qr: true, count: true, guides: true, boardingSign: false, operatorWait: false }
    : { qr: false, count: false, guides: false, boardingSign: true, operatorWait: true };
}
