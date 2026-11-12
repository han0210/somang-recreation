/**
 * 공식 게임 제목 (프로젝트 소유자 승인, 2026-10-30). 철자·대소문자·한글 문구를 바꾸지 않는다.
 * - "Patience of hope" (hope는 소문자)
 * - 이전 제목 "소망부 구원열차"는 더 이상 게임 제목이 아니다. 열차의 공식 이름은 소망호 (SOMANG EXPRESS, 2026-11-11 확정). "구원열차"는 더 이상 쓰지 않는다.
 * 화면·문서 어디서든 이 상수를 가져다 쓴다.
 */
export const GAME_TITLE = 'Patience of hope';
export const GAME_SUBTITLE = '소망으로 이어지는 우리의 여정';

/** 브라우저 탭 제목: "Patience of hope · 운영자" 형태 (구역 이름이 없으면 제목 + 부제) */
export function pageTitle(section?: string): string {
  return section ? `${GAME_TITLE} · ${section}` : `${GAME_TITLE} — ${GAME_SUBTITLE}`;
}
