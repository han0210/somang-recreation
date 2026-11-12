import { describe, expect, it } from 'vitest';
import { resolveFacing } from '../lobby/assets/walkSprites';
import { WALK_SPEED } from '../lobby/geometry';
import { castPreviewWalk, manualStep } from './HeadPreview';
import { MAX_X, MIN_X } from '../lobby/geometry';

describe('걷기 시각 테스트 순서 (#/head?cast=1)', () => {
  it('2초 오른쪽 → 멈춤 → 2초 왼쪽 → 멈춤, 기존 걷기 속도 그대로', () => {
    expect(castPreviewWalk(1000, 100)).toEqual({ x: 100 + WALK_SPEED, dir: 1 });
    expect(castPreviewWalk(2500, 100)).toEqual({ x: 100 + WALK_SPEED * 2, dir: 0 });
    expect(castPreviewWalk(4000, 100)).toEqual({ x: 100 + WALK_SPEED, dir: -1 });
    expect(castPreviewWalk(6000, 100)).toEqual({ x: 100, dir: 0 });
  });
  it('렌더러 방향 기억과 합치면: 멈춘 뒤에도 마지막(왼쪽) 방향을 본다', () => {
    let facing: -1 | 1 | undefined;
    for (let t = 0; t < 7000; t += 100) facing = resolveFacing(facing, castPreviewWalk(t, 100).dir);
    expect(facing).toBe(-1);
  });
  it('직접 조작: 누른 방향으로 기존 걷기 속도, 화면 끝에서 멈춤, 프레임 사이가 길어도 한 번에 크게 튀지 않음', () => {
    expect(manualStep(500, 1, 100)).toBe(500 + WALK_SPEED / 10);
    expect(manualStep(500, -1, 100)).toBe(500 - WALK_SPEED / 10);
    expect(manualStep(500, 0, 100)).toBe(500);
    expect(manualStep(MAX_X - 1, 1, 100)).toBe(MAX_X);
    expect(manualStep(MIN_X + 1, -1, 100)).toBe(MIN_X);
    expect(manualStep(500, 1, 5000)).toBe(500 + WALK_SPEED / 10);
  });
});
