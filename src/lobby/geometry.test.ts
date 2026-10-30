import { describe, expect, it } from 'vitest';
import { clampX, MAX_X, MIN_X, nearPortal, PORTAL_ENTER_RANGE, PORTAL_RANGE, PORTAL_X, spawnX } from './geometry';

describe('로비 좌표', () => {
  it('포털은 가운데, 서버 허용 범위가 화면 범위보다 넓다 (지연 여유)', () => {
    expect(PORTAL_X).toBe(480);
    expect(PORTAL_ENTER_RANGE).toBeGreaterThan(PORTAL_RANGE);
    expect(nearPortal(PORTAL_X + PORTAL_RANGE)).toBe(true);
    expect(nearPortal(PORTAL_X + PORTAL_RANGE + 1)).toBe(false);
  });
  it('명단 앞 10명은 포털 왼쪽, 뒤 10명은 오른쪽에서 시작 (형제 왼쪽·자매 오른쪽)', () => {
    for (let seat = 0; seat < 20; seat++) expect(spawnX(seat) < PORTAL_X).toBe(seat < 10);
  });
  it('20명의 시작 위치는 모두 다르고, 포털 범위 밖, 화면 안이다', () => {
    const xs = Array.from({ length: 20 }, (_, seat) => spawnX(seat));
    expect(new Set(xs).size).toBe(20);
    for (const x of xs) {
      expect(nearPortal(x)).toBe(false);
      expect(x).toBeGreaterThanOrEqual(MIN_X);
      expect(x).toBeLessThanOrEqual(MAX_X);
    }
  });
  it('가장자리 밖으로 나가지 않는다', () => {
    expect(clampX(-50)).toBe(MIN_X);
    expect(clampX(9999)).toBe(MAX_X);
  });
});
