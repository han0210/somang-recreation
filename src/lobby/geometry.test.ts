import { describe, expect, it } from 'vitest';
import { clampX, INITIAL_SCENE, MAX_X, MIN_X, nearPortal, PORTAL_ENTER_RANGE, PORTAL_RANGE, PORTAL_X, sceneSpawnX, spawnX, TRANSIT_PORTAL_X, transitScene, WORLD_W } from './geometry';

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

describe('단계 사이 로비 장면 (2026-11-06)', () => {
  it('입구는 오른쪽, 모두 입구 범위 밖 왼쪽·가운데에서 시작, 처음 로비 장면은 기존 그대로', () => {
    const t = transitScene(2, '기억의 도서관');
    expect(t).toMatchObject({ key: 'transit-2', kind: 'transit', portalX: TRANSIT_PORTAL_X, destination: { stageId: 2, title: '기억의 도서관' } });
    expect(TRANSIT_PORTAL_X).toBeGreaterThan(WORLD_W * 0.75);
    expect(TRANSIT_PORTAL_X).toBeLessThanOrEqual(MAX_X - PORTAL_RANGE);
    for (let seat = 0; seat < 20; seat++) {
      const x = sceneSpawnX(t, seat);
      expect(x).toBeGreaterThanOrEqual(MIN_X);
      expect(x).toBeLessThan(WORLD_W / 2 + 40);
      expect(nearPortal(x, PORTAL_ENTER_RANGE, t.portalX)).toBe(false);
      expect(sceneSpawnX(INITIAL_SCENE, seat)).toBe(spawnX(seat));
    }
    expect(nearPortal(TRANSIT_PORTAL_X - 20, PORTAL_RANGE, TRANSIT_PORTAL_X)).toBe(true);
    expect(nearPortal(PORTAL_X, PORTAL_ENTER_RANGE, TRANSIT_PORTAL_X)).toBe(false); // 처음 로비의 포털 자리로는 들어갈 수 없음
  });
});
