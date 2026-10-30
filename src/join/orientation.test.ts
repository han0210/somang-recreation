import { describe, expect, it } from 'vitest';
import { keyboardOpen, resolveOrientation } from './orientation';

describe('방향 판단', () => {
  it('가로·세로 비율', () => {
    expect(resolveOrientation({ width: 844, height: 390, inputFocused: false, previous: null })).toBe('landscape');
    expect(resolveOrientation({ width: 390, height: 844, inputFocused: false, previous: null })).toBe('portrait');
  });
  it('이름 입력 중(키보드)에는 비율이 바뀌어도 직전 방향 유지 → 입력한 이름·화면이 사라지지 않음', () => {
    expect(resolveOrientation({ width: 390, height: 300, inputFocused: true, previous: 'portrait' })).toBe('portrait');
    expect(resolveOrientation({ width: 844, height: 900, inputFocused: true, previous: 'landscape' })).toBe('landscape');
  });
  it('키보드가 화면의 1/4 이상 가리면 좁은 배치', () => {
    expect(keyboardOpen(390, 180)).toBe(true);
    expect(keyboardOpen(390, 380)).toBe(false);
    expect(keyboardOpen(390, null)).toBe(false);
  });
});
