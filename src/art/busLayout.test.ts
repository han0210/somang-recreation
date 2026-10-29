import { describe, expect, it } from 'vitest';
import { computeBusLayout, slotPosition } from './busLayout';

describe('computeBusLayout (1층 A안)', () => {
  it('20명이면 창문 10개, 화면(960) 안에 들어간다', () => {
    const l = computeBusLayout(20, 1);
    expect(l.windowsPerDeck).toBe(10);
    expect(l.width).toBeLessThanOrEqual(940);
  });
  it('인원이 적으면 버스가 짧아진다 (10명 → 창문 5개, 15명 → 8개)', () => {
    expect(computeBusLayout(10, 1).windowsPerDeck).toBe(5);
    expect(computeBusLayout(15, 1).windowsPerDeck).toBe(8);
    expect(computeBusLayout(10, 1).width).toBeLessThan(computeBusLayout(20, 1).width);
  });
  it('좌석 폭은 캐릭터(32px)보다 넓다', () => {
    expect(computeBusLayout(20, 1).slotW).toBeGreaterThanOrEqual(34);
  });
});

describe('computeBusLayout (2층 B안)', () => {
  it('20명이면 층마다 창문 5개, 좌석 폭이 A안의 약 2배', () => {
    const a = computeBusLayout(20, 1);
    const b = computeBusLayout(20, 2);
    expect(b.windowsPerDeck).toBe(5);
    expect(b.slotW).toBeGreaterThanOrEqual(a.slotW * 1.8);
    expect(b.width).toBeLessThanOrEqual(940);
    expect(b.deckWindowY).toHaveLength(2);
  });
});

describe('slotPosition', () => {
  it('좌석 0,1은 첫 창문, 2는 두 번째 창문 (2명씩)', () => {
    const l = computeBusLayout(20, 1);
    const s0 = slotPosition(l, 0);
    const s1 = slotPosition(l, 1);
    const s2 = slotPosition(l, 2);
    expect(s1.centerX - s0.centerX).toBe(l.slotW);
    expect(s2.centerX - s1.centerX).toBe(l.slotW + 4 + l.gap);
    expect(s0.deck).toBe(0);
  });
  it('2층 버스는 위층을 먼저 채우고 아래층으로', () => {
    const l = computeBusLayout(20, 2);
    expect(slotPosition(l, 9).deck).toBe(0);
    expect(slotPosition(l, 10).deck).toBe(1);
    expect(slotPosition(l, 10).centerX).toBe(slotPosition(l, 0).centerX);
  });
  it('모든 좌석이 버스 안에 있고 서로 겹치지 않는다', () => {
    for (const decks of [1, 2] as const) {
      const l = computeBusLayout(20, decks);
      const keys = new Set<string>();
      for (let s = 0; s < 20; s++) {
        const p = slotPosition(l, s);
        expect(p.centerX - l.slotW / 2).toBeGreaterThanOrEqual(0);
        expect(p.centerX + l.slotW / 2).toBeLessThanOrEqual(l.width);
        keys.add(`${p.deck}:${p.centerX}`);
      }
      expect(keys.size).toBe(20);
    }
  });
});
