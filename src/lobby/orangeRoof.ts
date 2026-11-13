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

/**
 * 처음 로비 QR 화면 — Spring Frame v2 (2026-11-13 승인, design-references/lobby-morning-concept-v1/orange-roof/qr-modes/).
 * 틀 그림 5장: public/assets/lobby/orange-roof-qr-spring-v2/ (SPRING_FRAME_V2_ASSET_QA.md). 글자·QR·인원 수는 앱이 그린다.
 * 위치는 QA 보고서의 "보이는 틀" 왼쪽 위(1920 × 1080). PNG는 둘레 4px 투명 여백이 있어 (4, 4)를 빼서 놓는다.
 */
export const QR2_BASE = '/assets/lobby/orange-roof-qr-spring-v2/';
export const QR2_FILES = {
  info: 'qr-information-frame.png', // QR ON: 제목·QR·접속 방법
  journey: 'journey-frame.png', // QR ON: 아래 여정 안내
  title: 'title-frame.png', // QR OFF: 위 가운데 제목
  count: 'participant-count-frame.png', // 두 모드 공통 오른쪽 위 입장 인원
  boarding: 'boarding-frame.png', // QR OFF: 「소망호 탑승하기」 (아래 화살표 포함)
} as const;
export type Qr2Frame = keyof typeof QR2_FILES;
export const qr2Url = (k: Qr2Frame) => `${QR2_BASE}${QR2_FILES[k]}`;
/** PNG 캔버스 크기 */
export const QR2_SIZES: Record<Qr2Frame, [number, number]> = { info: [913, 644], journey: [993, 131], title: [413, 86], count: [257, 94], boarding: [273, 68] };
/** 보이는 틀 왼쪽 위 (QA 보고서) */
export const QR2_VISIBLE: Record<Qr2Frame, [number, number]> = { info: [510, 225], journey: [470, 921], title: [760, 46], count: [1608, 46], boarding: [950.68, 530.51] };
/** 틀 PNG 안 본체 시작 (투명 여백) */
export const FRAME_PAD = 4;
/** PNG 캔버스 자리 = 보이는 틀 − (4, 4) */
export const qr2Box = (k: Qr2Frame): Box => b(QR2_VISIBLE[k][0] - FRAME_PAD, QR2_VISIBLE[k][1] - FRAME_PAD, QR2_SIZES[k][0], QR2_SIZES[k][1]);
/** QR ON 배경 어둡게 (시안 실측: 같은 자리 밝기 약 36% 낮음) */
export const QR_DIM_ALPHA = 0.36;
/** QR ON 여정 안내 (2026-11-13 승인 문구) */
export const JOURNEY_ROUTE = ['소망역', '기도의 숲', '기억의 도서관', '사라진 종착역'] as const;

/**
 * 운영자 QR 보이기/숨기기(기존 공유 신호) → 화면 구성. 한 번에 바뀌는 묶음:
 *  - QR ON (안내): 어둡게 + 가운데 큰 안내 틀(제목·실제 접속 QR·접속 방법) + 아래 여정 틀
 *  - QR OFF (역 전경): 위 가운데 작은 제목 + 객차 문 위 「소망호 탑승하기」 — 큰 틀 없이 역·열차가 다 보임
 *  - 오른쪽 위 입장 인원은 두 모드 모두 같은 자리
 * 보이는 것만 바뀐다: 접속·캐릭터 위치·탑승·점수·늦은 참가·운영자 출발 권한은 그대로.
 */
export function lobbyQrMode(qrVisible: boolean): { dim: boolean; info: boolean; journey: boolean; title: boolean; count: boolean; boardingSign: boolean } {
  return qrVisible
    ? { dim: true, info: true, journey: true, title: false, count: true, boardingSign: false }
    : { dim: false, info: false, journey: false, title: true, count: true, boardingSign: true };
}
