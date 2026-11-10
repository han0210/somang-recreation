/**
 * 승인된 스테이지 이름 (GAME_DESIGN.md 6장). 단계 사이 로비의 입구 이름·안내 문구에 쓴다.
 * Stage 3의 승인 이름은 「사라진 종착역」이다. 현재 데모 콘텐츠의 Stage 3(「최후의 성」 퀴즈)는 최종 설계가 아니므로
 * 입구 이름은 콘텐츠 제목보다 이 표를 우선한다 (2026-11-06 지시). 표에 없는 스테이지는 콘텐츠 제목을 쓴다.
 */
import type { StageId } from './types';

export const APPROVED_STAGE_TITLES: Readonly<Record<number, string>> = { 1: '기도의 숲', 2: '기억의 도서관', 3: '사라진 종착역' };

/** 입구·안내에 표시할 스테이지 이름 */
export function approvedStageTitle(stageId: StageId, fallback?: string): string {
  return APPROVED_STAGE_TITLES[stageId] ?? fallback ?? `STAGE ${stageId}`;
}
