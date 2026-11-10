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
