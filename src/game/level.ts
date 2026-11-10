/**
 * ⚠ 레벨은 게임 화면에서 폐지됨 (2026-11-03, 점수 표시로 전환). 예전 디자인 미리보기 페이지만 이 계산을 쓴다.
 * 누적 EXP → 레벨 변환.
 * 레벨은 1부터 시작하며 expPerLevel마다 1씩 오른다 (선형).
 */
export function levelFromExp(exp: number, expPerLevel: number): number {
  return 1 + Math.floor(Math.max(0, exp) / expPerLevel);
}

/** 현재 레벨과 레벨 안에서의 진행도(EXP 바 표시용) */
export function levelProgress(exp: number, expPerLevel: number) {
  const safe = Math.max(0, exp);
  return { level: levelFromExp(safe, expPerLevel), current: safe % expPerLevel, needed: expPerLevel };
}

/** 예전 디자인 미리보기(#/design2, #/train 등) 전용: 점수 → 예전 레벨 표시 */
export function legacyLevel(points: number): number {
  return levelFromExp(points, 100);
}
