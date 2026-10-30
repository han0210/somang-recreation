import { describe, expect, it } from 'vitest';
import type { AvatarSpec } from '../../game/types';
import { drawWalkerFrame, WALKER_FOOT, WALKER_FRAMES, WALKER_H, WALKER_W } from './chibiWalker';

const specs: AvatarSpec[] = [
  { skin: 0, hairStyle: 'short', hairColor: 0, glasses: 'none', shirt: 0 },
  { skin: 1, hairStyle: 'long', hairColor: 2, glasses: 'round', shirt: 4 },
  { skin: 2, hairStyle: 'ponytail', hairColor: 3, glasses: 'square', shirt: 6 },
];
const lowestRow = (b: ReturnType<typeof drawWalkerFrame>) => {
  for (let y = b.height - 1; y >= 0; y--) for (let x = 0; x < b.width; x++) if (b.get(x, y)) return y;
  return -1;
};
const rowKey = (b: ReturnType<typeof drawWalkerFrame>, y0: number, y1: number) =>
  Array.from({ length: (y1 - y0 + 1) * b.width }, (_, i) => b.get(i % b.width, y0 + Math.floor(i / b.width))).join();

describe('로비 걷기 캐릭터 (32 × 48, 6프레임)', () => {
  it('모든 프레임이 같은 크기이고 발이 같은 줄에 닿는다 (걷기 반동 제외 ±1)', () => {
    for (const spec of specs) for (let f = 0; f < WALKER_FRAMES; f++) {
      const b = drawWalkerFrame(spec, f);
      expect([b.width, b.height]).toEqual([WALKER_W, WALKER_H]);
      expect(Math.abs(lowestRow(b) - WALKER_FOOT)).toBeLessThanOrEqual(1);
    }
  });
  it('걷기 프레임은 다리 모양이 서로 다르다', () => {
    const keys = [2, 3, 4, 5].map((f) => rowKey(drawWalkerFrame(specs[0]!, f), 39, 47));
    expect(new Set(keys).size).toBeGreaterThanOrEqual(3);
  });
  it('참가자마다 모습이 다르다 (머리 모양·안경·옷 색)', () => {
    const keys = specs.map((s) => rowKey(drawWalkerFrame(s, 0), 0, 47));
    expect(new Set(keys).size).toBe(3);
  });
});
