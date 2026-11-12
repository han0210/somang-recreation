/**
 * 승인 캐릭터 걷기 시트 (가로 6프레임 PNG) 불러오기·프레임 고르기·그리기 — 로비 렌더러 전용.
 *
 * 해상도는 캐스트 공통 기준 128×128 프레임(가로 768×128, 40색 이하). 64×64 프레임도 읽을 수 있다(표시 크기는 같음).
 * 프레임 구조는 기존 걷는 캐릭터(art/chibiWalker.ts)와 같다:
 *   0 대기 · 1 눈 깜빡임 · 2 왼발 디딤 · 3 첫 번째 지나가는 자세 · 4 오른발 디딤 · 5 두 번째 지나가는 자세
 * - 시트는 오른쪽을 보는 방향을 기준으로 만든다. 왼쪽은 실행 중에 같은 프레임을 Canvas scale(-1, 1)로만 뒤집는다
 *   (왼쪽용 그림 파일을 따로 두지 않는다).
 * - 불러올 때 알파만 정리하고(로비 에셋과 같은 snapAlpha) 색·크기는 바꾸지 않는다.
 * - 머리 위 줄은 모든 프레임의 최솟값, 발 줄은 최댓값으로 고정 → 걷는 동안 이름표가 튀지 않는다.
 * - 경로가 허용되지 않거나, 형식이 맞지 않거나, 불러오기에 실패하면 null → 렌더러는 Idle PNG → 기존 캐릭터 순으로 대신 그린다.
 */
import { snapAlpha } from './lobbyArt';
import { IDLE_SPRITE_SIZE, isSafeIdleSpritePath, OPAQUE_ALPHA, opaqueRows } from './idleSprites';

export const WALK_FRAME_COUNT = 6;
/** 걷기 프레임 간격 (기존 캐릭터와 같음) */
export const WALK_FRAME_MS = 120;
/** 프레임 사이 발 기준선 허용 차이 (픽셀) */
export const MAX_FOOT_DRIFT = 1;

/**
 * 캐릭터 표시 배율: 화면에서 차지하는 크기는 기존 64×64 PNG × scale과 같게 맞춘다.
 * 캐스트 공통 기준(cast-b128-p40-v1: 128×128 · 게임 1배)의 128 프레임은 scale 2일 때 1배로 그려진다.
 * @param frameWidth 시트 한 프레임 폭 (64 또는 128)
 * @param scale      렌더러 캐릭터 배율 (기본 CHAR_SCALE = 2, 입장 연출 중에는 줄어듦)
 */
export function walkUnitScale(frameWidth: number, scale: number): number {
  return (scale * IDLE_SPRITE_SIZE) / frameWidth;
}

/** 외부 주소나 임의 경로를 막는다: 이 앱의 public/assets/characters/ 아래 PNG만 (Idle PNG와 같은 규칙) */
export function isSafeWalkSpritePath(path: unknown): path is string {
  return isSafeIdleSpritePath(path);
}

export interface WalkSheetInfo {
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
  /** 모든 프레임 중 가장 위 불투명 줄 (이름표 높이 기준, 걷는 동안 고정) */
  topRow: number;
  /** 모든 프레임 중 가장 아래 불투명 줄 (발 기준선) */
  footRow: number;
  /** 프레임별 발바닥 줄 (검사용) */
  frameFootRows: number[];
}

export interface WalkSprite extends WalkSheetInfo {
  image: CanvasImageSource;
}

/**
 * 시트 해석: 가로 = 세로 × 6 (정사각 프레임 6개). 프레임별 위·아래 불투명 줄을 재고,
 * 빈 프레임이 있거나 발 기준선이 1픽셀 넘게 어긋나면 거부한다(throw).
 */
export function analyzeWalkSheet(rgba: ArrayLike<number>, width: number, height: number): WalkSheetInfo {
  if (height <= 0 || width !== height * WALK_FRAME_COUNT) throw new Error(`걷기 시트는 가로가 세로의 ${WALK_FRAME_COUNT}배여야 합니다 (${width}×${height})`);
  const fw = width / WALK_FRAME_COUNT;
  const tops: number[] = [];
  const foots: number[] = [];
  for (let f = 0; f < WALK_FRAME_COUNT; f++) {
    // 한 프레임만 잘라 재기
    const part = new Uint8ClampedArray(fw * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < fw; x++) part[(y * fw + x) * 4 + 3] = rgba[(y * width + f * fw + x) * 4 + 3]!;
    }
    const rows = opaqueRows(part, fw, height, OPAQUE_ALPHA);
    if (!rows) throw new Error(`프레임 ${f}에 보이는 픽셀이 없습니다`);
    tops.push(rows.top);
    foots.push(rows.bottom);
  }
  if (Math.max(...foots) - Math.min(...foots) > MAX_FOOT_DRIFT) throw new Error(`프레임 사이 발 기준선 차이가 ${MAX_FOOT_DRIFT}픽셀을 넘습니다 (${foots.join(',')})`);
  return { frameWidth: fw, frameHeight: height, frameCount: WALK_FRAME_COUNT, topRow: Math.min(...tops), footRow: Math.max(...foots), frameFootRows: foots };
}

/**
 * 지금 그릴 프레임. 움직이면 2–5를 120ms마다, 멈추면 0 (가끔 1 = 눈 깜빡임).
 * 깜빡임 주기·길이는 기존 캐릭터와 같다 (seed로 사람마다 시점이 다름).
 */
export function walkFrameIndex(moving: boolean, now: number, seed: number): number {
  if (moving) return 2 + (Math.floor(now / WALK_FRAME_MS) % 4);
  return (now + seed * 997) % 4200 < 140 ? 1 : 0;
}

/** 바라보는 방향: 움직이면 그 방향, 멈추면 마지막으로 움직인 방향. 처음(기록 없음)은 시트 기준인 오른쪽 */
export function resolveFacing(prev: -1 | 1 | undefined, dir: -1 | 0 | 1): -1 | 1 {
  if (dir !== 0) return dir;
  return prev ?? 1;
}

/** 그리는 방식 우선순위: 걷기 시트 → Idle PNG → 기존 캐릭터(chibiWalker) */
export function characterRenderMode(hasWalk: boolean, hasIdle: boolean): 'walk' | 'idle' | 'chibi' {
  return hasWalk ? 'walk' : hasIdle ? 'idle' : 'chibi';
}

/** drawWalkFrame이 쓰는 Canvas 기능만 (테스트에서 가짜로 바꿀 수 있게) */
export interface WalkDrawContext {
  imageSmoothingEnabled: boolean;
  globalAlpha: number;
  save(): void;
  restore(): void;
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
  translate(x: number, y: number): void;
  scale(x: number, y: number): void;
  drawImage(image: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void;
}

/**
 * 프레임 하나 그리기 (기기 픽셀 공간, 원본 1픽셀 = 정수 n 기기 픽셀, 최근접).
 * @param place.cx       캐릭터 가운데 x (기기 픽셀, 정수)
 * @param place.baseline 발 기준선 y (기기 픽셀, 정수). 시트의 footRow가 여기에 닿는다
 * @param facing         1 = 시트 그대로(오른쪽), -1 = 같은 프레임을 가운데 기준으로 가로 반전(왼쪽)
 * 프레임 폭이 짝수라 반전해도 가운데·발 위치가 같다 (이름표·포털 판정 위치는 x만 쓰므로 영향 없음).
 */
export function drawWalkFrame(
  ctx: WalkDrawContext, sprite: WalkSprite, frame: number, facing: -1 | 1,
  place: { cx: number; baseline: number; n: number; alpha: number },
): void {
  const { frameWidth: fw, frameHeight: fh } = sprite;
  const { cx, baseline, n } = place;
  const f = ((frame % sprite.frameCount) + sprite.frameCount) % sprite.frameCount;
  const w = fw * n;
  const top = baseline - (sprite.footRow + 1) * n;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = place.alpha;
  if (facing < 0) {
    ctx.translate(cx, 0);
    ctx.scale(-1, 1); // 왼쪽: 같은 프레임을 가로로만 반전 (늘이기·기울이기 없음)
    ctx.drawImage(sprite.image, f * fw, 0, fw, fh, -w / 2, top, w, fh * n);
  } else {
    ctx.drawImage(sprite.image, f * fw, 0, fw, fh, cx - w / 2, top, w, fh * n);
  }
  ctx.restore();
}

const cache = new Map<string, WalkSprite | 'loading' | 'failed'>();

/**
 * 경로의 걷기 시트. 처음 부르면 불러오기를 시작하고 null(그동안은 Idle PNG 또는 기존 캐릭터).
 * 다 불러오면 다음 프레임부터 시트로 그린다. 실패하면 계속 null.
 */
export function walkSpriteFor(path: string | undefined): WalkSprite | null {
  if (!isSafeWalkSpritePath(path)) return null;
  const hit = cache.get(path);
  if (hit && hit !== 'loading' && hit !== 'failed') return hit;
  if (!hit && typeof Image !== 'undefined') {
    cache.set(path, 'loading');
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const g = c.getContext('2d')!;
        g.imageSmoothingEnabled = false;
        g.drawImage(img, 0, 0);
        const data = g.getImageData(0, 0, c.width, c.height);
        snapAlpha(data.data);
        g.putImageData(data, 0, 0);
        cache.set(path, { image: c, ...analyzeWalkSheet(data.data, c.width, c.height) });
      } catch (err) {
        console.error('[lobby] 걷기 시트를 쓸 수 없어 Idle PNG/기존 캐릭터로 그립니다', path, err);
        cache.set(path, 'failed');
      }
    };
    img.onerror = () => {
      console.error('[lobby] 걷기 시트를 불러오지 못해 Idle PNG/기존 캐릭터로 그립니다', path);
      cache.set(path, 'failed');
    };
    img.src = path;
  }
  return null;
}
