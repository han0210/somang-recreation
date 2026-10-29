import { describe, expect, it } from 'vitest';
import { levelFromExp, levelProgress } from './level';

describe('levelFromExp', () => {
  it('0 EXP는 레벨 1', () => expect(levelFromExp(0, 100)).toBe(1));
  it('99 EXP는 레벨 1, 100 EXP는 레벨 2', () => {
    expect(levelFromExp(99, 100)).toBe(1);
    expect(levelFromExp(100, 100)).toBe(2);
  });
  it('음수 EXP는 0으로 취급', () => expect(levelFromExp(-50, 100)).toBe(1));
});

describe('levelProgress', () => {
  it('현재 레벨 안에서의 진행도를 반환', () => {
    expect(levelProgress(175, 100)).toEqual({ level: 2, current: 75, needed: 100 });
  });
});
