import { describe, expect, it } from 'vitest';
import { resolveFacing } from './walkSprites';
import { baseFacingOf, slideBob, slideFlip } from './slideMotion';
import { idleUnitScale } from '../lobbyRenderer';

describe('추천안 A: 승인 그림 슬라이드 이동', () => {
  it('움직이는 동안만 120ms마다 1픽셀 반동, 멈추면 0', () => {
    expect([0, 120, 240, 360].map((t) => slideBob(true, t))).toEqual([0, 1, 0, 1]);
    expect([0, 120, 240].map((t) => slideBob(false, t))).toEqual([0, 0, 0]);
  });
  it('그림이 왼쪽을 보면: 처음엔 그대로(왼쪽), 오른쪽으로 가면 반전, 멈춰도 오른쪽 유지, 왼쪽으로 가면 원래대로', () => {
    const base = baseFacingOf('left');
    let f = resolveFacing(base, 0);
    expect(slideFlip(f, base)).toBe(false); // 승인 그림 그대로
    f = resolveFacing(f, 1);
    expect(slideFlip(f, base)).toBe(true);
    f = resolveFacing(f, 0);
    expect(slideFlip(f, base)).toBe(true); // 멈춰도 마지막 방향
    f = resolveFacing(f, -1);
    expect(slideFlip(f, base)).toBe(false);
  });
  it('방향을 모르는 그림은 오른쪽으로 간주', () => {
    expect(baseFacingOf(undefined)).toBe(1);
  });
  it('128 그림은 1배, 64 그림은 2배 → 화면 크기 같음', () => {
    expect(idleUnitScale({ width: 128 }, 2)).toBe(1);
    expect(idleUnitScale({ width: 64 }, 2)).toBe(2);
  });
});
