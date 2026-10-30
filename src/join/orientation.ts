/**
 * 휴대폰 방향 판단 (가로가 기본 화면).
 * 웹페이지는 iOS Safari를 강제로 가로로 돌릴 수 없으므로, 화면 비율을 보고 세로면 안내만 띄운다.
 * 키보드가 열리면 화면 높이가 줄어 비율이 바뀔 수 있어서, 입력 중에는 직전 판단을 유지한다.
 */
export type Orientation = 'landscape' | 'portrait';

export function resolveOrientation(input: {
  width: number;
  height: number;
  inputFocused: boolean;
  previous: Orientation | null;
}): Orientation {
  if (input.inputFocused && input.previous) return input.previous;
  return input.width >= input.height ? 'landscape' : 'portrait';
}

/** 키보드가 화면을 크게 가렸는지 (visualViewport 높이 기준) → 입력창만 남기는 좁은 배치 */
export function keyboardOpen(layoutHeight: number, visualHeight: number | null): boolean {
  if (visualHeight === null || layoutHeight <= 0) return false;
  return visualHeight < layoutHeight * 0.75;
}
