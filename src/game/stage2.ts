/**
 * STAGE 2 「기억의 도서관」 공통 판정 (엔진·공개 화면·운영자 화면에서 함께 쓴다).
 */
import type { Question, StageMeta } from './types';
/**
 * STAGE 2 「기억의 도서관」 퀴즈쇼 스테이지인가 (순서대로 진행하는 2번 스테이지).
 * 스테이지 번호는 게임 설계의 고정 번호다 (GAME_DESIGN.md: Stage 2 = Library of Memories).
 */
export function isLibraryStage(stage: Pick<StageMeta, 'id' | 'mode'> | null | undefined): boolean {
  return !!stage && stage.id === 2 && (stage.mode ?? 'sequence') === 'sequence';
}

/**
 * 승인된 최종 Stage 2 문제 은행 파일 (정답 포함 → Git에서 제외되는 private/에만 둔다).
 * 콘텐츠 도구(`content:template -- --stage2`)가 이 파일을 읽어 서버에 등록할 콘텐츠의 Stage 2 문제를 바꾼다.
 */
export const STAGE2_ACTIVE_BANK = 'private/stage2-questions.json';

/** 주관식인가 (보기 없이 말로 답하고 운영자가 판정) */
export function isShortAnswer(q: Pick<Question, 'format'> | null | undefined): boolean {
  return q?.format === 'short';
}

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const isTextList = (v: unknown): v is string[] => Array.isArray(v) && v.every(isText);

/**
 * 한 문제의 Stage 2 형식 오류 (콘텐츠 검사와 문제 은행 검사가 함께 쓴다).
 * - 객관식(format 'choice' 또는 없음): 보기 정확히 4개, 서로 다르고, 정답이 보기 중 하나
 * - 주관식(format 'short'): 보기 없음
 * - operatorGuide: 문자열·문자열 목록만 (운영자 전용)
 */
export function stage2QuestionErrors(q: Question): string[] {
  const errors: string[] = [];
  const at = `문제 ${q.id}`;
  if (q.format !== undefined && q.format !== 'choice' && q.format !== 'short') errors.push(`${at}: 알 수 없는 답 형식 ${String(q.format)} (choice 또는 short)`);
  if (!isText(q.prompt)) errors.push(`${at}: 문제 문장이 비어 있습니다.`);
  if (!isText(q.answer)) errors.push(`${at}: 정답이 비어 있습니다.`);
  if (isShortAnswer(q)) {
    if (q.choices !== undefined) errors.push(`${at}: 주관식에는 보기(choices)를 넣지 않습니다.`);
  } else if (q.choices !== undefined) {
    if (!isTextList(q.choices) || q.choices.length !== 4) errors.push(`${at}: 객관식 보기는 정확히 4개여야 합니다.`);
    else if (new Set(q.choices.map((c) => c.trim())).size !== 4) errors.push(`${at}: 보기가 중복됩니다.`);
    else if (!q.choices.includes(q.answer)) errors.push(`${at}: 정답이 보기 4개 중에 없습니다.`);
  }
  const g = q.operatorGuide;
  if (g !== undefined) {
    if (typeof g !== 'object' || g === null) errors.push(`${at}: operatorGuide 형식이 잘못되었습니다.`);
    else {
      if (g.topic !== undefined && !isText(g.topic)) errors.push(`${at}: operatorGuide.topic은 글자여야 합니다.`);
      if (g.note !== undefined && !isText(g.note)) errors.push(`${at}: operatorGuide.note는 글자여야 합니다.`);
      if (g.acceptedAnswers !== undefined && !isTextList(g.acceptedAnswers)) errors.push(`${at}: operatorGuide.acceptedAnswers는 글자 목록이어야 합니다.`);
      if (g.rules !== undefined && !isTextList(g.rules)) errors.push(`${at}: operatorGuide.rules는 글자 목록이어야 합니다.`);
    }
  }
  return errors;
}

/** 문제 은행 전체 검사: 목록, Stage 2 문제, ID 중복 없음, 객관식은 보기 4개 필수 */
export function checkStage2Bank(questions: unknown): string[] {
  if (!Array.isArray(questions) || questions.length === 0) return ['Stage 2 문제 은행이 비어 있거나 목록이 아닙니다.'];
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const q of questions as Question[]) {
    if (typeof q !== 'object' || q === null || !isText(q.id)) { errors.push('ID가 없는 문제가 있습니다.'); continue; }
    if (seen.has(q.id)) errors.push(`문제 ${q.id}: ID가 중복됩니다.`);
    seen.add(q.id);
    if (q.stageId !== 2) errors.push(`문제 ${q.id}: Stage 2 문제가 아닙니다 (stageId ${String(q.stageId)}).`);
    if (q.kind !== 'text' && q.kind !== 'image') errors.push(`문제 ${q.id}: Stage 2 문제 종류는 text 또는 image입니다.`);
    if (!isShortAnswer(q) && q.choices === undefined) errors.push(`문제 ${q.id}: 객관식인데 보기가 없습니다.`);
    errors.push(...stage2QuestionErrors(q));
  }
  return errors;
}

/**
 * 콘텐츠의 Stage 2 문제를 문제 은행으로 바꾼다 (은행 순서 그대로, 다른 스테이지·명단은 그대로).
 * 은행이 검사를 통과하지 못하면 예외 (대체 문제를 만들지 않는다).
 */
export function withStage2Bank<T extends { questions: Question[] }>(content: T, bank: Question[]): T {
  const errors = checkStage2Bank(bank);
  if (errors.length) throw new Error(`Stage 2 문제 은행 오류:\n${errors.join('\n')}`);
  const at = content.questions.findIndex((q) => q.stageId === 2);
  const others = content.questions.filter((q) => q.stageId !== 2);
  const insertAt = at < 0 ? others.length : content.questions.slice(0, at).filter((q) => q.stageId !== 2).length;
  const copy = bank.map((q) => structuredClone(q));
  return { ...content, questions: [...others.slice(0, insertAt), ...copy, ...others.slice(insertAt)] };
}
