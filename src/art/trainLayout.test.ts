import { describe, expect, it } from 'vitest';
import { computeTrainLayout, trainSlot } from './trainLayout';

describe('computeTrainLayout', () => {
  it('20명 → 객차 4량, 기관차 포함 전체가 화면(960) 안에 들어간다', () => {
    const l = computeTrainLayout(20);
    expect(l.cars).toBe(4);
    expect(l.width).toBeLessThanOrEqual(940);
  });
  it('객차당 5명, 인원이 적으면 객차 수가 줄어든다', () => {
    expect(computeTrainLayout(15).cars).toBe(3);
    expect(computeTrainLayout(10).cars).toBe(2);
    expect(computeTrainLayout(11).cars).toBe(3);
    expect(computeTrainLayout(1).cars).toBe(1);
  });
  it('좌석 폭은 캐릭터(32px)보다 넓다', () => {
    expect(computeTrainLayout(20).slotW).toBeGreaterThanOrEqual(34);
  });
  it('기관차는 맨 오른쪽(진행 방향 앞)', () => {
    const l = computeTrainLayout(20);
    expect(l.locoX).toBeGreaterThan(Math.max(...l.carX));
    expect(l.locoX + l.locoW).toBe(l.width);
  });
});

describe('trainSlot', () => {
  it('좌석 0~4는 1호차(기관차 바로 뒤), 5는 2호차', () => {
    const l = computeTrainLayout(20);
    expect(trainSlot(l, 0).car).toBe(0);
    expect(trainSlot(l, 4).car).toBe(0);
    expect(trainSlot(l, 5).car).toBe(1);
    expect(l.carX[0]).toBeGreaterThan(l.carX[1]!);
  });
  it('모든 좌석이 자기 객차 안에 있고 겹치지 않는다', () => {
    const l = computeTrainLayout(20);
    const xs = new Set<number>();
    for (let s = 0; s < 20; s++) {
      const p = trainSlot(l, s);
      const carLeft = l.carX[p.car]!;
      expect(p.centerX - l.slotW / 2).toBeGreaterThanOrEqual(carLeft);
      expect(p.centerX + l.slotW / 2).toBeLessThanOrEqual(carLeft + l.carW);
      xs.add(p.centerX);
    }
    expect(xs.size).toBe(20);
  });
  it('같은 객차 안 좌석은 왼쪽부터 순서대로', () => {
    const l = computeTrainLayout(20);
    expect(trainSlot(l, 1).centerX - trainSlot(l, 0).centerX).toBe(l.slotW);
  });
});
