/**
 * STAGE 3 · ROOM 1 화면 그림 경로 (public/assets/stage3/room1/v1/).
 * 디자인 아틀라스(design-references/escape-room/room1-v1/)에서
 * tools/extract-room1-runtime-assets.py로 잘라낸 개별 투명 PNG. 글자·이름·숫자·정답은 들어 있지 않다 (앱이 그림).
 * 실제 사진은 여기에 없다 (사진은 로컬 전달, src/shared/localPhotos.ts).
 */
export const STAGE3_ROOM1_ASSET_BASE = '/assets/stage3/room1/v1/';

const a = (file: string) => `${STAGE3_ROOM1_ASSET_BASE}${file}`;

export const ROOM1_ASSETS = {
  wall: a('room1-wall-v1.png'), // 864×372 목재 벽 (배경, cover)
  photoFrame: a('room1-photo-frame-v1.png'), // 617×375, 안쪽 투명. 9-slice 69 53 57 54
  parchment: a('room1-parchment-v1.png'), // 617×396 양피지 판 (위 장식 제거). 9-slice 60
  crest: a('room1-crest-v1.png'), // 130×40 양피지 판 위 장식 (판 윗변에 18줄째가 닿음)
  card: a('room1-card-v1.png'), // 149×205 가면 카드
  passwordPanel: a('room1-password-panel-v1.png'), // 726×206 비밀번호 장치 (칸 5개)
  lantern: a('room1-lantern-v1.png'), // 185×190
  ivyHang: a('room1-ivy-hang-v1.png'), // 176×187
  ivyVine: a('room1-ivy-vine-v1.png'), // 394×133
} as const;

/** 얼굴 전체 가면 5종 (가면 번호 순). 380×512 내외, 불투명 타원 */
export const ROOM1_FACE_MASKS = [1, 2, 3, 4, 5].map((n) => a(`room1-face-mask-${n}-v1.png`));

/**
 * 가면 크기: 데이터 rect(얼굴 상자)의 가운데를 중심으로 가로·세로 이 배율.
 * private/stage3-room1-mask.py의 MASK_SCALE과 같아야 한다 (사진에 입힌 가면이 앱 가면 밖으로 보이지 않게).
 */
export const FACE_MASK_SCALE = 1.15;

/** 비밀번호 장치의 칸 5개 (패널 기준 비율, assets.json에서 측정) */
export const PASSWORD_SLOTS = [
  { x: 0.1901, w: 0.0909 }, { x: 0.3085, w: 0.0895 }, { x: 0.4256, w: 0.0895 }, { x: 0.5427, w: 0.0895 }, { x: 0.6598, w: 0.0895 },
].map((s) => ({ ...s, y: 0.3252, h: 0.3932 }));

/** 가면 rect → 화면 위 가면 상자 (사진 기준 %, 가운데 고정·FACE_MASK_SCALE배) */
export function faceMaskBox(rect: { x: number; y: number; w: number; h: number }, scale = FACE_MASK_SCALE) {
  const w = rect.w * scale;
  const h = rect.h * scale;
  return { left: rect.x + rect.w / 2 - w / 2, top: rect.y + rect.h / 2 - h / 2, width: w, height: h };
}

// ───────────────────────── 승인 콘셉트 v1 (2026-11-10) ─────────────────────────
/**
 * 승인 콘셉트(design-references/escape-room/room1-concept-v1/) 배치용 개별 그림 21장.
 * public/assets/stage3/room1/approved-concept-v1/ (HANDOFF.md · layout.json). 글자·순위·숫자는 들어 있지 않다 (앱이 그림).
 * 위 v1 그림(ROOM1_ASSETS)은 다른 곳에서 쓸 수 있도록 그대로 둔다.
 */
export const STAGE3_ROOM1_CONCEPT_BASE = '/assets/stage3/room1/approved-concept-v1/';
const c = (file: string) => `${STAGE3_ROOM1_CONCEPT_BASE}${file}`;

export const ROOM1_CONCEPT_ASSETS = {
  roomBackground: c('room-background.png'),
  lantern: c('lantern.png'),
  titlePlate: c('title-plate.png'),
  progressPlate: c('progress-plate.png'),
  photographFrame: c('photograph-frame.png'),
  photoPlaceholder: c('photo-placeholder.png'),
  rankingPanel: c('ranking-panel.png'),
  hintPanel: c('hint-panel.png'),
  maskCard: c('mask-card.png'),
  maskIcon: c('mask-icon.png'),
  confirmedIcon: c('confirmed-icon.png'),
  hintLocked: c('hint-locked.png'),
  crowns: [c('crown-gold.png'), c('crown-silver.png'), c('crown-bronze.png')],
  passwordPopup: c('password-popup.png'),
  passwordWheels: [1, 2, 3, 4, 5].map((n) => c(`password-wheel-${n}.png`)),
} as const;

/** layout.json 배치 (1920×1080 설계 캔버스, [x, y, w, h]). 화면에서는 캔버스 비율(%)로 바꿔 그린다 */
export type ConceptRect = readonly [number, number, number, number];
export const CONCEPT_CANVAS = { w: 1920, h: 1080 } as const;
export const R1C = {
  lantern: [24, 10, 138, 142],
  titlePlate: [478, 22, 966, 130],
  progressPlate: [1584, 52, 296, 68],
  photographFrame: [48, 164, 1320, 652],
  /** 사진 자리 = 액자 안쪽 투명 창 (액자 그림에서 측정: 140–1275 × 250–739) */
  photoArea: [140, 250, 1136, 490],
  rankingPanel: [1392, 168, 482, 294],
  hintPanel: [1394, 480, 478, 336],
  passwordPopup: [432, 276, 1056, 492],
} as const satisfies Record<string, ConceptRect>;
/** 순위 5줄·힌트 5줄 가운데 y (HANDOFF.md) */
export const R1C_RANK_ROWS = [253, 294, 335, 376, 417] as const;
export const R1C_HINT_ROWS = [576, 616, 656, 696, 736] as const;
/** 가면 카드 5장 (182×202, x 간격 320) — 카드 안 아이콘 위치는 첫 카드 기준 상대값 */
export const R1C_CARD = { xs: [196, 516, 836, 1156, 1476], y: 830, w: 182, h: 202, maskIcon: [48, 44, 84, 38], confirmedIcon: [44, 22, 94, 82] } as const;
/** 비밀번호 바퀴 5개 (98×140, 중심 y 572) */
export const R1C_WHEELS = { xs: [684, 796, 908, 1020, 1132], y: 502, w: 98, h: 140 } as const;
/**
 * 바퀴 그림 얼굴 가운데에는 보기용 「0」이 새겨져 있다 → 실제 숫자를 그리기 전에 같은 양피지 색 판으로 덮는 자리 (바퀴 기준 px).
 * 측정: 0의 줄무늬는 x 34–64, y 47–92. 얼굴 밝은 면은 y 40–98.
 */
export const R1C_WHEEL_FACE = { x: 24, y: 41, w: 50, h: 58 } as const;

/** 설계 캔버스 rect → 부모(설계 캔버스 전체) 기준 % 위치 */
export function conceptBox(r: ConceptRect, parent: ConceptRect = [0, 0, CONCEPT_CANVAS.w, CONCEPT_CANVAS.h]) {
  const [px, py, pw, ph] = parent;
  return { left: (r[0] - px) / pw, top: (r[1] - py) / ph, width: r[2] / pw, height: r[3] / ph };
}

/**
 * 사진 표시 상자: 사진 자리(가로/세로 비 areaRatio) 안에 사진(photoRatio)을 자르지 않고 가운데 맞춤.
 * 가면·얼굴 공개는 이 상자 기준 % 좌표라서 어떤 화면 크기·사진 비율에서도 실제 사진과 맞는다.
 * @returns 사진 자리 기준 비율 (left, top, width, height)
 */
export function fitPhotoBox(photoRatio: number, areaRatio: number) {
  if (!(photoRatio > 0) || !(areaRatio > 0)) return { left: 0, top: 0, width: 1, height: 1 };
  if (photoRatio >= areaRatio) { const h = areaRatio / photoRatio; return { left: 0, top: (1 - h) / 2, width: 1, height: h }; }
  const w = photoRatio / areaRatio;
  return { left: (1 - w) / 2, top: 0, width: w, height: 1 };
}
