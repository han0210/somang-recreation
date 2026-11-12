import { describe, expect, it } from 'vitest';
import { previewPixelSize } from './characterPreviewScale';

describe('휴대폰 캐릭터 미리보기: 승인 그림 1픽셀 = 정수 기기 픽셀 (2026-11-12)', () => {
  it('캐릭터 키가 미리보기 칸 안에 들어가는 가장 큰 정수 배율', () => {
    expect(previewPixelSize(96 * 3, 116)).toBe(2);   // 목록 (CSS 96px, 기기 배율 3)
    expect(previewPixelSize(192 * 3, 116)).toBe(4);  // 확인 화면 (CSS 192px)
    expect(previewPixelSize(192 * 2, 116)).toBe(3);
  });
  it('칸이 캐릭터보다 작으면 칸 높이에 맞춘 1 미만 배율 (잘리지 않게)', () => {
    expect(previewPixelSize(96, 116)).toBeCloseTo(96 / 116);
  });
  it('잘못된 값은 1', () => {
    expect(previewPixelSize(0, 116)).toBe(1);
    expect(previewPixelSize(96, 0)).toBe(1);
  });
});
