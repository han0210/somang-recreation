/** 진행 지도용 12x12 픽셀 아이콘 (나무 / 책 / 성) */
import { PixelBuffer } from './pixelBuffer';

export function drawStageIcon(stage: 1 | 2 | 3): PixelBuffer {
  const b = new PixelBuffer(12, 12);
  if (stage === 1) {
    b.circle(6, 4, 4, '#3f8646'); b.circle(5, 3, 2, '#8cc454'); b.rect(5, 8, 6, 11, '#845638');
  } else if (stage === 2) {
    b.rect(1, 2, 10, 10, '#c8603a'); b.rect(2, 3, 9, 9, '#e8d8b8'); b.rect(5, 2, 6, 10, '#7a2a20'); b.rect(3, 5, 4, 5, '#9a8a70'); b.rect(7, 5, 8, 5, '#9a8a70');
  } else {
    b.rect(2, 4, 9, 11, '#6a6290'); b.rect(1, 2, 3, 11, '#7d76a0'); b.rect(8, 2, 10, 11, '#7d76a0'); b.rect(5, 8, 6, 11, '#2a2546'); b.set(9, 0, '#e8554e'); b.set(9, 1, '#7d76a0');
  }
  b.outline('#1d2747');
  return b;
}
