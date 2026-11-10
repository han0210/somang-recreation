/**
 * STAGE 3 · ROOM 2 「사계절의 봉인」 화면 그림 경로와 그림 안 위치 (public/assets/stage3/room2/v1/).
 * 검토용 아틀라스(design-references/escape-room/room2-v1/assets/room2-modular-atlas-v1.png)에서
 * tools/extract-room2-runtime-assets.py로 잘라낸 개별 투명 PNG. 글자·숫자·사진·정답 순서는 들어 있지 않다 (앱이 그림).
 * 위치 값은 assets.json에 기록된 측정값을 그림 크기로 나눈 비율이다.
 */
import type { Season } from '../game/seasonsRoom';

export const STAGE3_ROOM2_ASSET_BASE = '/assets/stage3/room2/v1/';
const a = (file: string) => `${STAGE3_ROOM2_ASSET_BASE}${file}`;

export const ROOM2_ASSETS = {
  roomBg: a('room2-room-bg-v1.png'), // 1096×616 (16:9) 화면 전체 배경: 벽 띠를 책장·판자째 아래로 늘린 방 (불투명). 창 유리는 계절 없는 호박색 격자
  photoBoard: a('room2-photo-board-v1.png'), // 885×375 사진 액자 판 (계절 패 자리까지 세로로 늘린 판), 창 4개 투명
  medalBoard: a('room2-medal-board-v1.png'), // 837×317 메달 판, 안쪽 원판 자리 4개 투명 (베젤·다이아몬드는 고정)
  arrowUp: a('room2-arrow-up-v1.png'), // 56×48
  arrowDown: a('room2-arrow-down-v1.png'), // 57×46
  books: a('room2-books-v1.png'), // 109×79
  envelope: a('room2-envelope-v1.png'), // 64×57
  hourglass: a('room2-hourglass-v1.png'), // 63×104
} as const;

/** 계절 문양 육각 패 (약 117×134) */
export const ROOM2_SEASON_TILES: Record<Season, string> = {
  winter: a('room2-season-winter-v1.png'), spring: a('room2-season-spring-v1.png'), summer: a('room2-season-summer-v1.png'), autumn: a('room2-season-autumn-v1.png'),
};

/** 돌아가는 안쪽 메달 원판 (143×143, 원 밖 투명). 0°일 때 문양이 바로 선 모습 */
export const ROOM2_MEDAL_DISCS: Record<Season, string> = {
  winter: a('room2-medal-winter-v1.png'), spring: a('room2-medal-spring-v1.png'), summer: a('room2-medal-summer-v1.png'), autumn: a('room2-medal-autumn-v1.png'),
};

type Rect = { x: number; y: number; w: number; h: number };
const rect = (x0: number, y0: number, x1: number, y1: number, W: number, H: number): Rect => ({ x: x0 / W, y: y0 / H, w: (x1 - x0 + 1) / W, h: (y1 - y0 + 1) / H });

export const PHOTO_BOARD_RATIO = 885 / 375;
/** 사진 판의 투명 창 4개 (판 기준 비율) */
export const PHOTO_WINDOWS: Rect[] = [[63, 216], [266, 419], [468, 621], [671, 824]].map(([x0, x1]) => rect(x0!, 91, x1!, 219, 885, 375));
/** 계절 패 자리 (판 기준 비율): 각 창 가운데 아래, 판 안쪽 늘린 나무 면 */
export const PHOTO_DIAL_BAND = { cy: 305 / 375, w: 82 / 885, h: 94 / 375 };

export const MEDAL_BOARD_RATIO = 837 / 317;
/** 메달 원판 4개 (판 기준 비율): 중심 x·y, 지름 (가로 기준·세로 기준) */
export const MEDAL_SLOTS = [135, 324, 513, 702].map((cx) => ({ cx: cx / 837, cy: 178 / 317, dw: 143 / 837, dh: 143 / 317 }));
/** 판 안쪽 테두리 (물길 홈을 그릴 좌우 끝, 판 기준 비율) */
export const MEDAL_BOARD_INNER = { left: 40 / 837, right: 797 / 837 };

/**
 * 숫자 자물쇠(PHASE C)도 시안처럼 같은 메달 판을 장치로 쓴다: 원판 자리 = 숫자 칸, 위·아래 다이아몬드 자리 = ▲▼.
 * 다이아몬드 중심 높이 (판 기준 비율, 베젤 바깥 반지름 88 측정값)
 */
export const RING_ARROW = { upY: (178 - 88) / 317, downY: (178 + 88) / 317, w: 56 / 837 };

// ───────────────────────── 승인 콘셉트 v1 (2026-11-10) ─────────────────────────
/**
 * 승인 콘셉트(design-references/escape-room/room2-concept-v1/) 배치용 개별 그림.
 * public/assets/stage3/room2/approved-concept-v1/ (HANDOFF.md · layout.json, 1920×1080 설계 캔버스, [x, y, w, h]).
 * 장치 판(photo-board · medallion-mount · lock-mount)의 창은 투명이고 사진·원판·숫자 바퀴는 그 아래에 앱이 그린다.
 * 위 v1 그림(ROOM2_ASSETS 등)은 기존 호출처를 위해 그대로 둔다.
 */
export const STAGE3_ROOM2_CONCEPT_BASE = '/assets/stage3/room2/approved-concept-v1/';
const cc = (file: string) => `${STAGE3_ROOM2_CONCEPT_BASE}${file}`;

export const ROOM2_CONCEPT_ASSETS = {
  chamber: cc('chamber.png'),
  titlePlate: cc('title-plate.png'),
  phaseBadge: cc('phase-badge.png'),
  instructionPlaque: cc('instruction-plaque.png'),
  photoBoard: cc('photo-board.png'),
  photoSelection: cc('photo-selection.png'),
  medallionMount: cc('medallion-mount.png'),
  lockMount: cc('lock-mount.png'),
  wheels: [1, 2, 3, 4].map((n) => cc(`wheel-${n}.png`)),
  seasons: { winter: cc('season-winter.png'), spring: cc('season-spring.png'), summer: cc('season-summer.png'), autumn: cc('season-autumn.png') } as Record<Season, string>,
  medallions: { winter: cc('medallion-winter.png'), spring: cc('medallion-spring.png'), summer: cc('medallion-summer.png'), autumn: cc('medallion-autumn.png') } as Record<Season, string>,
} as const;

export type R2Rect = readonly [number, number, number, number];
/** layout.json (그대로 옮김) */
export const R2C = {
  titlePlate: [632, 7, 656, 176],
  phaseBadge: [1630, 16, 276, 87],
  instructionPlaque: [396, 832, 1128, 182],
  photoBoard: [220, 180, 1482, 633],
  medallionMount: [222, 180, 1480, 612],
  lockMount: [222, 180, 1480, 654],
} as const satisfies Record<string, R2Rect>;
export const R2C_ANCHORS = {
  photoWindows: [[335, 372, 257, 181], [670, 372, 257, 181], [1004, 372, 258, 181], [1339, 372, 258, 181]],
  photoSelections: [[286, 321, 351, 281], [620, 321, 352, 281], [955, 321, 352, 281], [1290, 321, 351, 281]],
  seasonSlots: [[386, 595, 176, 185], [714, 595, 176, 185], [1042, 595, 176, 185], [1370, 595, 175, 185]],
  medallionSlots: [[332, 368, 249, 248], [667, 368, 249, 248], [1002, 368, 248, 248], [1337, 368, 248, 248]],
  wheelSlots: [[410, 417, 145, 152], [728, 417, 145, 152], [1047, 417, 145, 152], [1365, 417, 145, 152]],
  arrowUp: [[421, 300, 122, 82], [740, 300, 122, 82], [1058, 300, 122, 82], [1377, 300, 122, 82]],
  arrowDown: [[421, 602, 122, 82], [740, 602, 122, 82], [1058, 602, 122, 82], [1377, 602, 122, 82]],
} as const satisfies Record<string, readonly R2Rect[]>;
/** 메달 판 안쪽 좌우 끝 (판의 물길 홈을 그리는 범위, 설계 캔버스 x) */
export const R2C_MEDAL_INNER = { left: 262, right: 1662 } as const;

/** 설계 캔버스 rect → 부모 rect(기본: 캔버스 전체) 기준 비율 */
export function r2Box(r: R2Rect, parent: R2Rect = [0, 0, 1920, 1080]) {
  const [px, py, pw, ph] = parent;
  return { left: (r[0] - px) / pw, top: (r[1] - py) / ph, width: r[2] / pw, height: r[3] / ph };
}
