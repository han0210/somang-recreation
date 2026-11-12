/**
 * 게임 기본 캐릭터(chibiWalker) 몸 + 승인 캐릭터 머리 PNG 테스트 (2026-11-10, 로컬 테스트 출연자만).
 *
 * 머리 시트: 가로 2프레임 (0 눈 뜸, 1 깜빡임), 오른쪽 기준. 각 프레임의 아래 줄 = 턱, 가로 가운데 = 턱 가운데.
 * 머리 1픽셀 = 에셋 1픽셀 (캐릭터 배율 2에서 몸 1픽셀 = 에셋 2픽셀 → 머리가 몸보다 2배 촘촘함, 테스트에서 확인할 점).
 * 경로 규칙·불러오기 실패 시 대체는 Idle PNG와 같다: 못 불러오면 null → 기존 캐릭터 머리 그대로.
 */
import { snapAlpha } from './lobbyArt';
import { isSafeIdleSpritePath } from './idleSprites';

export const HEAD_FRAMES = 2;

export interface HeadSprite {
  image: CanvasImageSource;
  frameWidth: number;
  frameHeight: number;
}

export function isSafeHeadSpritePath(path: unknown): path is string {
  return isSafeIdleSpritePath(path);
}

/** 시트 크기 검사: 가로가 2프레임으로 나누어떨어져야 한다 */
export function headSheetInfo(width: number, height: number): { frameWidth: number; frameHeight: number } {
  if (height <= 0 || width <= 0 || width % HEAD_FRAMES !== 0) throw new Error(`머리 시트 크기가 올바르지 않습니다 (${width}×${height})`);
  return { frameWidth: width / HEAD_FRAMES, frameHeight: height };
}

/**
 * 머리를 그릴 자리 (캐릭터 프레임 기준 좌표, 에셋 픽셀. 캐릭터 가운데 x = 0, 프레임 위 = 0).
 * @param walkerFrame 기존 캐릭터 프레임 (1 = 깜빡임, 2·4 = 들썩임)
 * @param charPx      기존 캐릭터 1픽셀의 에셋 픽셀 수 (렌더러 scale, 기본 2)
 * @param neckY       몸통 윗줄 (캐릭터 픽셀)
 * @param bob         이 프레임의 들썩임 (캐릭터 픽셀)
 */
export function headPlacement(head: { frameWidth: number; frameHeight: number }, walkerFrame: number, charPx: number, neckY: number, bob: number) {
  const k = charPx / 2; // 입장 연출로 캐릭터가 줄어들면 머리도 같이
  const dw = head.frameWidth * k;
  const dh = head.frameHeight * k;
  const chin = (neckY + 1 - bob) * charPx; // 턱이 몸통 윗줄을 1픽셀 덮게 (목 이음새 감춤)
  return {
    sx: (walkerFrame === 1 ? 1 : 0) * head.frameWidth,
    dx: -dw / 2,
    dy: chin - dh,
    dw,
    dh,
  };
}

const cache = new Map<string, HeadSprite | 'loading' | 'failed'>();

export function headSpriteFor(path: string | undefined): HeadSprite | null {
  if (!isSafeHeadSpritePath(path)) return null;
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
        cache.set(path, { image: c, ...headSheetInfo(c.width, c.height) });
      } catch (err) {
        console.error('[lobby] 머리 PNG를 쓸 수 없어 기존 캐릭터 머리로 그립니다', path, err);
        cache.set(path, 'failed');
      }
    };
    img.onerror = () => {
      console.error('[lobby] 머리 PNG를 불러오지 못해 기존 캐릭터 머리로 그립니다', path);
      cache.set(path, 'failed');
    };
    img.src = path;
  }
  return null;
}
