/**
 * 게임 콘텐츠(참가자·문제·정답·Stage 3 대본) 검증과 Supabase 등록 SQL 생성.
 * 생성된 SQL에는 정답이 들어 있으므로 Git에서 제외되는 private/ 폴더에만 저장하고,
 * 운영자가 Supabase SQL Editor에서 직접 실행한다 (프론트엔드·저장소에 정답을 두지 않기 위함).
 */
import { isLibraryStage, isShortAnswer, stage2QuestionErrors } from '../game/stage2';
import { createInitialState } from '../game/engine';
import { validateCrossword } from '../game/crossword';
import { isScriptFinal, validateEscapeScript } from '../game/escape';
import { puzzleFromQuestions } from '../game/crossword';
import { checkChoices } from '../game/stage1Choices';
import { toPublicView } from '../game/publicView';
import type { GameContext } from '../game/types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KINDS = new Set(['text', 'name', 'image', 'crossword']);
const DIFFICULTIES = new Set(['easy', 'normal', 'hard']);

export interface ContentReport {
  errors: string[];
  warnings: string[];
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const nonEmpty = (v: unknown) => typeof v === 'string' && v.trim().length > 0;

export function validateGameContent(content: unknown): ContentReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!isObj(content)) return { errors: ['콘텐츠가 JSON 객체가 아닙니다.'], warnings };
  for (const key of ['participants', 'questions', 'stages']) {
    if (!Array.isArray(content[key])) errors.push(`${key} 배열이 없습니다.`);
  }
  if (!isObj(content.config)) errors.push('config가 없습니다.');
  if (errors.length) return { errors, warnings };
  const c = content as unknown as GameContext;

  const seen = new Set<string>();
  for (const p of c.participants) {
    if (!nonEmpty(p.id) || !nonEmpty(p.name)) errors.push('참가자에 id·name이 필요합니다.');
    else if (seen.has(p.id)) errors.push(`참가자 ID 중복: ${p.id}`);
    seen.add(p.id);
    if (typeof p.seat !== 'number' || !isObj(p.avatar)) errors.push(`참가자 ${p.id}: seat·avatar가 필요합니다.`);
  }

  const stageIds = new Set(c.stages.map((s) => s.id));
  const qIds = new Set<string>();
  for (const q of c.questions) {
    if (!nonEmpty(q.id)) { errors.push('문제에 id가 필요합니다.'); continue; }
    if (qIds.has(q.id)) errors.push(`문제 ID 중복: ${q.id}`);
    qIds.add(q.id);
    if (!stageIds.has(q.stageId)) errors.push(`문제 ${q.id}: 없는 스테이지 ${q.stageId}`);
    if (!KINDS.has(q.kind)) errors.push(`문제 ${q.id}: 알 수 없는 종류 ${q.kind}`);
    if (!DIFFICULTIES.has(q.difficulty)) errors.push(`문제 ${q.id}: 알 수 없는 난이도 ${q.difficulty}`);
    if (!nonEmpty(q.prompt)) errors.push(`문제 ${q.id}: 문제 문장이 비어 있습니다.`);
    if (!nonEmpty(q.answer)) errors.push(`문제 ${q.id}: 정답이 비어 있습니다.`);
    if (q.points !== undefined && (!Number.isInteger(q.points) || q.points <= 0)) errors.push(`문제 ${q.id}: 점수가 올바르지 않습니다.`);
    for (const id of q.ineligibleParticipantIds ?? []) if (!seen.has(id)) errors.push(`문제 ${q.id}: 득점 제외 참가자 ${id}가 명단에 없습니다.`);
    if (q.kind === 'crossword' && !q.crossword) errors.push(`문제 ${q.id}: 십자말 위치가 없습니다.`);
    if (q.choices !== undefined) errors.push(...checkChoices(`문제 ${q.id}`, q.answer, q.choices, { sameLength: q.kind === 'crossword', plainText: q.kind !== 'crossword' }));
  }

  // 십자말 스테이지: 판 크기·위치 검증 (묶음 허용, 고립 낱말·충돌·인접 금지)
  for (const stage of c.stages.filter((s) => s.mode === 'crossword')) {
    const puzzle = puzzleFromQuestions(stage, c.questions);
    if (!puzzle) { errors.push(`STAGE ${stage.id}: 십자말 판 크기(board)가 없습니다.`); continue; }
    if (puzzle.entries.length === 0) errors.push(`STAGE ${stage.id}: 십자말 낱말이 없습니다.`);
    if (c.questions.some((q) => q.stageId === stage.id && q.kind !== 'crossword')) errors.push(`STAGE ${stage.id}: 십자말 스테이지에 다른 종류의 문제가 있습니다.`);
    errors.push(...validateCrossword(puzzle, { allowClusters: true }).map((e) => `STAGE ${stage.id} 십자말: ${e}`));
  }

  // Stage 2 기억의 도서관 (FR-031): 객관식은 보기 4개(정답 1개 포함), 주관식(format 'short')은 보기 없이 운영자가 판정
  for (const stage of c.stages.filter((s) => isLibraryStage(s))) {
    const qs = c.questions.filter((q) => q.stageId === stage.id);
    if (qs.length === 0) warnings.push(`STAGE ${stage.id}: 문제가 없습니다.`);
    for (const q of qs) errors.push(...stage2QuestionErrors(q).map((e) => `STAGE ${stage.id} ${e}`));
    for (const q of qs) if (q.choices === undefined && !isShortAnswer(q)) warnings.push(`STAGE ${stage.id} 문제 ${q.id}: 4지선다 보기(choices)가 없습니다 (주관식이면 format: "short").`);
    for (const q of qs) if (q.kind === 'image' && !nonEmpty(q.imageUrl)) warnings.push(`STAGE ${stage.id} 문제 ${q.id}: 이미지 문제인데 이미지 주소가 없습니다 (화면에는 대체 패널이 나옵니다).`);
  }

  const escapeStages = c.stages.filter((s) => s.mode === 'escape');
  if (escapeStages.length > 0 && !c.escape) errors.push('escape 스테이지가 있지만 Stage 3 대본(escape)이 없습니다.');
  if (c.escape) {
    const report = validateEscapeScript(c.escape);
    errors.push(...report.errors.map((e) => `Stage 3: ${e}`));
    warnings.push(...report.warnings.map((w) => `Stage 3: ${w}`));
    if (report.errors.length === 0 && !isScriptFinal(c.escape)) warnings.push('Stage 3: 임시(placeholder) 단서가 남아 있습니다 (최종 대본 아님).');
  }
  return { errors, warnings };
}

/** SQL 문자열 리터럴 (표준 문자열: 작은따옴표만 두 번 씀) */
const literal = (s: string) => `'${s.replace(/'/g, "''")}'`;

export interface SeedOptions {
  sessionId: string;
  title: string;
}

/**
 * 새 활성 세션 + 비공개 콘텐츠 + 초기 공개 상태(정답 없음)를 넣는 SQL.
 * 기존 활성 세션은 비활성으로 바꾼다 (기록은 지우지 않음).
 */
export function buildSeedSql(content: GameContext, { sessionId, title }: SeedOptions): string {
  if (!UUID.test(sessionId)) throw new Error('세션 ID가 UUID 형식이 아닙니다.');
  const report = validateGameContent(content);
  if (report.errors.length) throw new Error(`콘텐츠 오류:\n${report.errors.join('\n')}`);
  const initialView = toPublicView(createInitialState(), content);
  return [
    '-- Patience of hope: game content seed (generated by npm run content:sql)',
    '-- PRIVATE: contains answers. Do not commit or share. Run once in the Supabase SQL Editor.',
    'begin;',
    'update public.game_sessions set is_active = false where is_active;',
    `insert into public.game_sessions (id, title, is_active) values (${literal(sessionId)}, ${literal(title)}, true);`,
    `insert into public.game_content (session_id, content) values (${literal(sessionId)}, ${literal(JSON.stringify(content))}::jsonb);`,
    `insert into public.public_states (session_id, seq, view) values (${literal(sessionId)}, 0, ${literal(JSON.stringify(initialView))}::jsonb);`,
    'commit;',
    '',
  ].join('\n');
}
