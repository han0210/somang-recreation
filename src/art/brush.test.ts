import { describe, expect, it } from 'vitest';
import { bayer, fbm, hash, noise, pickTone, shadedBlob, vGradient } from './brush';
import { PixelBuffer } from './pixelBuffer';

describe('bayer', () => {
  it('0~1 사이 16단계 임계값', () => {
    const values = new Set<number>();
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) values.add(bayer(x, y));
    expect(values.size).toBe(16);
    values.forEach((v) => { expect(v).toBeGreaterThan(0); expect(v).toBeLessThan(1); });
  });
});

describe('pickTone', () => {
  const tones = ['#000000', '#888888', '#ffffff'];
  it('양 끝값은 첫/마지막 색', () => {
    expect(pickTone(tones, 0, 3, 1)).toBe('#000000');
    expect(pickTone(tones, 1, 3, 1)).toBe('#ffffff');
  });
  it('범위를 벗어나도 안전', () => {
    expect(pickTone(tones, -5, 0, 0)).toBe('#000000');
    expect(pickTone(tones, 9, 0, 0)).toBe('#ffffff');
  });
  it('중간값은 인접한 두 색만 섞는다(디더링)', () => {
    const seen = new Set<string>();
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) seen.add(pickTone(tones, 0.25, x, y));
    expect([...seen].sort()).toEqual(['#000000', '#888888']);
  });
});

describe('noise / hash', () => {
  it('hash는 결정적이고 0~1', () => {
    expect(hash(1, 5)).toBe(hash(1, 5));
    expect(hash(1, 5)).toBeGreaterThanOrEqual(0);
    expect(hash(1, 5)).toBeLessThan(1);
  });
  it('noise는 주기(period)마다 반복된다 → 타일 이음새 없음', () => {
    for (const x of [0, 13, 77.5, 200]) {
      expect(noise(x, 40, 7, 480)).toBeCloseTo(noise(x + 480, 40, 7, 480), 10);
      expect(fbm(x, 40, 7, 480)).toBeCloseTo(fbm(x + 480, 40, 7, 480), 10);
    }
  });
});

describe('PixelBuffer wrapX', () => {
  it('가로 래핑 버퍼는 범위를 넘는 x를 반대편에 그린다', () => {
    const b = new PixelBuffer(10, 2, true);
    b.set(-1, 0, '#ff0000');
    b.set(12, 1, '#00ff00');
    expect(b.get(9, 0)).toBe('#ff0000');
    expect(b.get(2, 1)).toBe('#00ff00');
  });
  it('일반 버퍼는 범위 밖을 무시', () => {
    const b = new PixelBuffer(10, 2);
    b.set(-1, 0, '#ff0000');
    expect(b.data.every((c) => c === null)).toBe(true);
  });
});

describe('vGradient / shadedBlob', () => {
  it('그라디언트는 위쪽이 첫 색, 아래쪽이 마지막 색', () => {
    const b = new PixelBuffer(4, 10);
    vGradient(b, 0, 0, 3, 9, ['#000000', '#ffffff']);
    expect(b.get(0, 0)).toBe('#000000');
    expect(b.get(0, 9)).toBe('#ffffff');
  });
  it('음영 덩어리는 빛 방향(오른쪽 위)이 밝다', () => {
    const b = new PixelBuffer(40, 40);
    const tones = ['#000000', '#555555', '#aaaaaa', '#ffffff'];
    shadedBlob(b, 20, 20, 15, 15, tones, [0.6, -0.8]);
    expect(b.get(28, 10)).toBe('#ffffff');
    expect(b.get(10, 30)).toBe('#000000');
    expect(b.get(0, 0)).toBeNull();
  });
});
