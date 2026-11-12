/**
 * 휴대폰 캐릭터 미리보기의 승인 그림 배율 (기기 픽셀 기준).
 * @param boxPx    미리보기 칸 높이 (기기 픽셀)
 * @param charRows 캐릭터 머리 위~발바닥 줄 수 (그림 픽셀)
 * @returns 그림 1픽셀당 기기 픽셀 수. 칸 안에 들어가는 가장 큰 정수 (선명하게), 1배도 안 들어가면 칸에 맞춘 배율.
 */
export function previewPixelSize(boxPx: number, charRows: number): number {
  if (!(boxPx > 0) || !(charRows > 0)) return 1;
  const fit = boxPx / charRows;
  return fit >= 1 ? Math.floor(fit) : fit;
}
