/**
 * 승인된 스테이지 이름 (2026-11-10 최종 승인: STAGE 1 — CROSSWORD · STAGE 2 — SPEED QUIZ · FINAL STAGE — ESCAPE ROOM).
 * 화면에 보이는 스테이지 이름은 모두 이 표를 쓴다 (공개 상태의 stage.title도 이 표로 바꿔 내보낸다).
 * 이미 서버에 등록된 콘텐츠의 예전 제목(기도의 숲 등)은 화면에 나오지 않는다. 내부 스테이지 ID(1·2·3)는 그대로다.
 * 표에 없는 스테이지는 콘텐츠 제목을 쓴다.
 */
import type { StageId } from './types';

export const APPROVED_STAGE_TITLES: Readonly<Record<number, string>> = { 1: 'CROSSWORD', 2: 'SPEED QUIZ', 3: 'ESCAPE ROOM' };

/** 스테이지 번호 표시: 마지막(3)은 FINAL STAGE */
export function stageLabel(stageId: StageId | number): string {
  return stageId === 3 ? 'FINAL STAGE' : `STAGE ${stageId}`;
}

/** 스테이지 제목 줄: 「STAGE 1 — CROSSWORD」 */
export function stageHeading(stageId: StageId | number, fallbackTitle?: string): string {
  return `${stageLabel(stageId)} — ${APPROVED_STAGE_TITLES[stageId] ?? fallbackTitle ?? ''}`.replace(/ — $/, '');
}

/** 입구·안내에 표시할 스테이지 이름 */
export function approvedStageTitle(stageId: StageId, fallback?: string): string {
  return APPROVED_STAGE_TITLES[stageId] ?? fallback ?? `STAGE ${stageId}`;
}
