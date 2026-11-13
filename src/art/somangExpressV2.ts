/**
 * 소망호(SOMANG EXPRESS) classic v2 열차 그림 (2026-11-13 승인) — 원본 치수·사각형·기준점과 배치 계산 (순수 함수, 테스트 대상).
 *
 * - 그림: public/assets/train/somang-express-v2/ (manifest.json이 원본). 아래 값은 manifest와 같아야 한다 (somangExpressV2.test.ts가 대조).
 * - 오른쪽을 향한 1680 × 262 RGBA 한 장(train-body.png): 문 닫힘, 두 등 켜짐, 두 객차 옆면에 SOMANG EXPRESS 글자가 이미 있다
 *   → v2를 그릴 때는 앱이 열차 옆 글자를 따로 그리지 않는다.
 * - 바퀴가 레일에 닿는 행 = 261 (원본 픽셀). 장면마다 기존 표시 폭에서:
 *     scale = 표시 폭 / 1680, 높이 = 262 × scale, top = 레일 y − 261 × scale
 * - 상태 그림(문·등·효과)은 열차와 같은 원점·같은 배율: 사각형 = 원점 + scale × rect.xy (크기 scale × rect.wh),
 *   효과 = 원점 + scale × (mount − anchor).
 * - 예전 그림(/assets/lobby/train/salvation-train.png)은 되돌리기용으로 그 자리에 남겨 둔다 (화면에서는 쓰지 않음).
 */
export const SX2_BASE = '/assets/train/somang-express-v2/';
const u = (f: string) => `${SX2_BASE}${f}`;
/** 되돌리기용 예전 열차 그림 (2172 × 724, 바퀴 674행). 화면에서는 쓰지 않는다 */
export const LEGACY_TRAIN = { url: '/assets/lobby/train/salvation-train.png', w: 2172, h: 724, wheelBottom: 674 } as const;

export type Rect = readonly [x: number, y: number, w: number, h: number];
export type Point = readonly [x: number, y: number];
export interface Box { x: number; y: number; w: number; h: number }

export const SX2 = {
  w: 1680,
  h: 262,
  wheelContactY: 261,
  body: u('train-body.png'),
  doors: {
    rear: { anchor: [102, 187] as Point, rect: [68, 60, 69, 137] as Rect, open: u('door-rear-open.png'), closed: u('door-rear-closed.png') },
    front: { anchor: [919, 187] as Point, rect: [886, 61, 67, 136] as Rect, open: u('door-front-open.png'), closed: u('door-front-closed.png') },
  },
  /** 창 10개 (뒤 객차 1–5, 앞 객차 6–10), 창마다 두 자리 */
  windows: [
    { rect: [170, 75, 108, 61] as Rect, seats: [[197, 133], [251, 133]] as Point[] },
    { rect: [298, 75, 106, 61] as Rect, seats: [[324, 133], [378, 133]] as Point[] },
    { rect: [427, 75, 106, 61] as Rect, seats: [[453, 133], [507, 133]] as Point[] },
    { rect: [553, 75, 108, 61] as Rect, seats: [[580, 133], [634, 133]] as Point[] },
    { rect: [680, 75, 110, 61] as Rect, seats: [[707, 133], [763, 133]] as Point[] },
    { rect: [982, 75, 97, 61] as Rect, seats: [[1006, 133], [1055, 133]] as Point[] },
    { rect: [1100, 75, 100, 61] as Rect, seats: [[1125, 133], [1175, 133]] as Point[] },
    { rect: [1218, 75, 96, 61] as Rect, seats: [[1242, 133], [1290, 133]] as Point[] },
    { rect: [1334, 75, 98, 61] as Rect, seats: [[1358, 133], [1408, 133]] as Point[] },
    { rect: [1451, 75, 97, 61] as Rect, seats: [[1475, 133], [1524, 133]] as Point[] },
  ],
  windowClip: u('window-clip.png'), // 1680 × 262, 창 모양 알파
  windowGlass: u('window-glass-overlay.png'), // 1680 × 262, 창 유리 (앉은 사람 위에 선택)
  lights: {
    marker: { rect: [1605, 30, 28, 28] as Rect, on: u('light-marker-on.png'), off: u('light-marker-off.png') },
    main: { rect: [1612, 138, 64, 36] as Rect, on: u('light-main-on.png'), off: u('light-main-off.png') },
  },
  effects: {
    bloom: { url: u('headlight-bloom.png'), size: [212, 132] as Point, anchor: [73, 65] as Point, mount: [1643, 155] as Point },
    warning: { url: u('warning-light.png'), size: [36, 20] as Point, anchor: [18, 10] as Point, mount: [1575, 211] as Point },
    /** 4프레임 가로 시트 (84 × 60 한 칸, 왼쪽부터 차례로) */
    repair: { url: u('repair-sparks-4f.png'), size: [84, 60] as Point, frames: 4, anchor: [42, 48] as Point, mount: [1439, 23] as Point },
  },
  steps: { url: u('boarding-steps.png'), size: [88, 104] as Point, topAnchor: [44, 0] as Point, bottomAnchor: [44, 104] as Point, treads: 5 },
  previewCapacity: 20,
} as const;

/**
 * 소망호 공통 표시 배율 (2026-11-13 승인): 처음 로비와 Stage 1이 같은 1920 × 1080 좌표에서 같은 크기로 보이도록.
 * 1680 × 262 → 1142.4 × 178.16. 캐릭터 키(약 133)의 1.34배, 문 안쪽 높이 121 × 0.68 ≈ 82.
 * 로비에서 기관차 앞부분까지 화면 안에 두고(오른쪽 끝 ≤ 1910), 탑승 문이 처음 나타나는 자리 밖에 있는 가장 큰 값.
 * (Stage 2·마지막 스테이지는 아직 각자의 표시 폭을 쓴다)
 */
export const SOMANG_EXPRESS_SCALE = 0.68;
/** 공통 배율로 그린 열차 폭 (1920 기준) */
export const SOMANG_EXPRESS_W = SX2.w * SOMANG_EXPRESS_SCALE;

export type DoorId = keyof typeof SX2.doors;
export type EffectId = keyof typeof SX2.effects;

/** 열차 상자: 표시 폭·왼쪽 x·레일 y (모두 장면 좌표) → 바퀴(261행)가 레일에 닿는 상자. 가로 이동은 x만 바뀐다 */
export interface TrainPlacement extends Box { scale: number }
export function placeTrain(displayedWidth: number, x: number, railY: number): TrainPlacement {
  const scale = displayedWidth / SX2.w;
  return { x, y: railY - SX2.wheelContactY * scale, w: displayedWidth, h: SX2.h * scale, scale };
}

/** 원본 사각형 → 장면 상자 (열차 원점·배율 그대로) */
export function patchBox(t: Pick<TrainPlacement, 'x' | 'y' | 'scale'>, rect: Rect): Box {
  return { x: t.x + rect[0] * t.scale, y: t.y + rect[1] * t.scale, w: rect[2] * t.scale, h: rect[3] * t.scale };
}

/** 효과 상자: 원점 + scale × (mount − anchor), 크기 scale × size */
export function effectBox(t: Pick<TrainPlacement, 'x' | 'y' | 'scale'>, id: EffectId): Box {
  const e = SX2.effects[id];
  return { x: t.x + (e.mount[0] - e.anchor[0]) * t.scale, y: t.y + (e.mount[1] - e.anchor[1]) * t.scale, w: e.size[0] * t.scale, h: e.size[1] * t.scale };
}

/** 문 기준점(문턱 가운데)의 장면 좌표 */
export function doorSill(t: Pick<TrainPlacement, 'x' | 'y' | 'scale'>, door: DoorId): { x: number; y: number } {
  const a = SX2.doors[door].anchor;
  return { x: t.x + a[0] * t.scale, y: t.y + a[1] * t.scale };
}

/**
 * 계단 상자: 윗 기준점(44, 0)을 문턱에, 아래 기준점(44, 104)을 걷는 줄에 맞춘다.
 * 폭은 열차 배율 그대로(88 × scale), 높이는 장면의 문턱–걷는 줄 높이에 맞춰 세로로만 맞춘다.
 */
export function stairsBox(t: Pick<TrainPlacement, 'x' | 'y' | 'scale'>, door: DoorId, walkY: number): Box {
  const sill = doorSill(t, door);
  const w = SX2.steps.size[0] * t.scale;
  return { x: sill.x - SX2.steps.topAnchor[0] * t.scale, y: sill.y, w, h: walkY - sill.y };
}

/**
 * 창 자리: k번째 사람(0부터) → 창 (k ÷ 2), 그 창의 (k mod 2)번째 자리. 뒤 객차 왼쪽 창부터 차례로.
 * 보이는 자리는 20개(창 10 × 2). 넘치는 사람은 null (자리가 없어도 탑승 자격·탑승은 그대로).
 */
export function seatOf(k: number): { window: number; seat: Point; rect: Rect } | null {
  if (k < 0 || k >= SX2.previewCapacity) return null;
  const w = SX2.windows[Math.floor(k / 2)]!;
  return { window: Math.floor(k / 2), seat: w.seats[k % 2]!, rect: w.rect };
}
