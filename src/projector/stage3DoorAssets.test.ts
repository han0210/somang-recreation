import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STAGE3_DOOR_ASSETS, STAGE3_DOOR_LEAF } from './stage3DoorAssets';

/** PNG 머리(IHDR)에서 가로·세로 */
const pngSize = (path: string) => { const b = readFileSync(path); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };

describe('Stage 3 방 전환 문 그림', () => {
  it('두 문짝은 public 아래 실제 파일이고 각각 960 × 1080 (16:9 스테이지의 절반)', () => {
    for (const url of Object.values(STAGE3_DOOR_ASSETS)) {
      const file = `public${url}`;
      expect(existsSync(file)).toBe(true);
      expect(pngSize(file)).toEqual(STAGE3_DOOR_LEAF);
    }
    expect((STAGE3_DOOR_LEAF.w * 2) / STAGE3_DOOR_LEAF.h).toBeCloseTo(16 / 9);
  });
});
