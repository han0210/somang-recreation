import { describe, expect, it } from 'vitest';
import { idleSpriteFor, isSafeIdleSpritePath, opaqueRows } from './idleSprites';

/** width×height RGBA, 지정한 (x,y)만 알파 a */
function rgba(width: number, height: number, pixels: Array<[number, number, number]>): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (const [x, y, a] of pixels) data[(y * width + x) * 4 + 3] = a;
  return data;
}

describe('opaqueRows (발 기준선·머리 위치)', () => {
  it('가장 위·아래 불투명 줄', () => {
    expect(opaqueRows(rgba(4, 6, [[1, 1, 255], [2, 4, 255]]), 4, 6)).toEqual({ top: 1, bottom: 4 });
  });
  it('아주 옅은 가장자리 픽셀(알파 < 128)은 발 위치에서 뺀다', () => {
    expect(opaqueRows(rgba(4, 6, [[1, 1, 255], [2, 3, 255], [2, 5, 40]]), 4, 6)).toEqual({ top: 1, bottom: 3 });
  });
  it('보이는 픽셀이 없으면 null', () => {
    expect(opaqueRows(rgba(2, 2, []), 2, 2)).toBeNull();
  });
});

describe('isSafeIdleSpritePath', () => {
  it('public/assets/characters 아래 PNG만 허용', () => {
    expect(isSafeIdleSpritePath('/assets/characters/test/yoo-young-hoon-idle-v1-64x64.png')).toBe(true);
    for (const bad of ['https://evil.example/x.png', '/assets/characters/../x.png', '/assets/lobby/a.png', 'assets/characters/a.png', '/assets/characters/a.gif', 42, undefined]) {
      expect(isSafeIdleSpritePath(bad)).toBe(false);
    }
  });
  it('허용되지 않은 경로·브라우저가 아닌 환경에서는 null (기존 캐릭터로 대신)', () => {
    expect(idleSpriteFor('https://evil.example/x.png')).toBeNull();
    expect(idleSpriteFor(undefined)).toBeNull();
    expect(idleSpriteFor('/assets/characters/test/yoo-young-hoon-idle-v1-64x64.png')).toBeNull(); // 테스트 환경엔 Image가 없다
  });
});
