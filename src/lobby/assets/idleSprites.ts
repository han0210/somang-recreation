/**
 * 한 장짜리 대기(Idle) 캐릭터 PNG 불러오기 (로비 렌더러 전용).
 *
 * - 승인된 64×64 투명 PNG를 그대로 쓴다. 새 프레임을 만들거나 걷기 동작을 흉내 내지 않는다.
 * - 불러올 때 알파만 정리한다(snapAlpha, 로비 에셋과 같은 기준). 색·크기는 바꾸지 않는다.
 * - 발 위치(가장 아래 불투명 줄)와 머리 위치(가장 위 불투명 줄)를 불러올 때 한 번 재서,
 *   그림마다 여백이 달라도 같은 걷기 기준선에 발을 맞추고 이름표를 머리 위에 둔다.
 * - 아직 못 불러왔거나 실패하면 null → 렌더러가 기존 캐릭터로 그린다 (게임 진행과 무관).
 */

export const IDLE_SPRITE_SIZE = 64;
/** 이 값 이상의 알파를 "보이는 픽셀"로 본다 (가장자리의 아주 옅은 픽셀은 발 위치 계산에서 뺀다) */
export const OPAQUE_ALPHA = 128;

import { snapAlpha } from './lobbyArt';

const SAFE_PATH = /^\/assets\/characters\/[a-z0-9_-]+(\/[a-z0-9_-]+)*\.png$/;

/** 외부 주소나 임의 경로를 막는다: 이 앱의 public/assets/characters/ 아래 PNG만 */
export function isSafeIdleSpritePath(path: unknown): path is string {
  return typeof path === 'string' && SAFE_PATH.test(path) && !path.includes('..');
}

/** 불투명 픽셀이 있는 가장 위·아래 줄 (없으면 null). RGBA 바이트 배열 기준 */
export function opaqueRows(rgba: ArrayLike<number>, width: number, height: number, threshold = OPAQUE_ALPHA): { top: number; bottom: number } | null {
  let top = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3]! >= threshold) {
        if (top < 0) top = y;
        bottom = y;
        break;
      }
    }
  }
  return top < 0 ? null : { top, bottom };
}

export interface IdleSprite {
  image: CanvasImageSource;
  width: number;
  height: number;
  /** 가장 위 불투명 줄 (머리 꼭대기) */
  topRow: number;
  /** 가장 아래 불투명 줄 (발바닥) */
  footRow: number;
}

const cache = new Map<string, IdleSprite | 'loading' | 'failed'>();

/**
 * 경로의 스프라이트. 처음 부르면 불러오기를 시작하고 null을 돌려준다(그동안은 기존 캐릭터).
 * 다 불러오면 다음 프레임부터 PNG로 그려진다.
 */
export function idleSpriteFor(path: string | undefined): IdleSprite | null {
  if (!isSafeIdleSpritePath(path)) return null;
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
        // 로비 에셋과 같은 알파 정리: 거의 불투명(≥230)은 완전 불투명, 거의 투명(≤20)은 완전 투명.
        // 원본 몸통 픽셀이 알파 251–254라 배경이 비쳐 탁해 보이는 것을 막는다 (색은 그대로)
        const data = g.getImageData(0, 0, c.width, c.height);
        snapAlpha(data.data);
        g.putImageData(data, 0, 0);
        const rows = opaqueRows(data.data, c.width, c.height);
        if (!rows) throw new Error('보이는 픽셀이 없습니다');
        cache.set(path, { image: c, width: c.width, height: c.height, topRow: rows.top, footRow: rows.bottom });
      } catch (err) {
        console.error('[lobby] 캐릭터 PNG를 쓸 수 없어 기존 캐릭터로 그립니다', path, err);
        cache.set(path, 'failed');
      }
    };
    img.onerror = () => {
      console.error('[lobby] 캐릭터 PNG를 불러오지 못해 기존 캐릭터로 그립니다', path);
      cache.set(path, 'failed');
    };
    img.src = path;
  }
  return null;
}
