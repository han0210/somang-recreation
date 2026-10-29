import { describe, expect, it } from 'vitest';
import { createNameMask, getChosung, maxNameHints, renderMaskedName } from './mask';

describe('createNameMask', () => {
  it('3글자 이름은 2글자를 가린다', () => {
    const m = createNameMask('최은혜', 'q1');
    expect(m).toHaveLength(2);
    expect(new Set(m).size).toBe(2);
    m.forEach((i) => expect(i).toBeGreaterThanOrEqual(0));
    m.forEach((i) => expect(i).toBeLessThan(3));
  });
  it('같은 시드면 항상 같은 결과(새로고침해도 유지)', () => {
    expect(createNameMask('최은혜', 'q1')).toEqual(createNameMask('최은혜', 'q1'));
  });
  it('시드가 다르면 위치가 달라질 수 있다(무작위성)', () => {
    const results = new Set(
      Array.from({ length: 30 }, (_, i) => createNameMask('최은혜', `seed${i}`).slice().sort().join()),
    );
    expect(results.size).toBeGreaterThan(1);
  });
  it('2글자는 1글자, 4글자는 2글자를 가린다', () => {
    expect(createNameMask('은혜', 's')).toHaveLength(1);
    expect(createNameMask('남궁민수', 's')).toHaveLength(2);
  });
});

describe('getChosung', () => {
  it('한글 음절의 초성을 반환', () => {
    expect(getChosung('최')).toBe('ㅊ');
    expect(getChosung('은')).toBe('ㅇ');
  });
  it('한글이 아니면 그대로', () => expect(getChosung('A')).toBe('A'));
});

describe('renderMaskedName', () => {
  const mask = [1, 2]; // 은, 혜 가림 (공개 순서: 은 → 혜)
  it('힌트 0: 가린 글자는 ○', () => expect(renderMaskedName('최은혜', mask, 0)).toBe('최○○'));
  it('힌트 1: 가린 글자의 초성 공개', () => expect(renderMaskedName('최은혜', mask, 1)).toBe('최ㅇㅎ'));
  it('힌트 2: 가린 글자 하나를 공개', () => expect(renderMaskedName('최은혜', mask, 2)).toBe('최은ㅎ'));
  it('최대 힌트 수는 정답 전체가 드러나지 않도록 가린 글자 수와 같다', () => {
    expect(maxNameHints('최은혜', 'q1')).toBe(2);
    expect(maxNameHints('은혜', 'q1')).toBe(1);
  });
});
