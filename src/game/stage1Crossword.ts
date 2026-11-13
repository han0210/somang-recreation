/**
 * Stage 1 「기도의 숲」 십자말: 검증된 퍼즐 정의(puzzle-definition.json, Codex 설계) → 게임 콘텐츠.
 *
 * - 좌표·정답·번호를 바꾸거나 다시 만들지 않는다. 정의 파일의 값을 그대로 옮기고,
 *   정의 파일 안의 해답 그리드·교차점·묶음·지표와 서로 맞는지 독립적으로 다시 검사한다.
 * - 이 모듈은 콘텐츠 도구(서버 등록용 비공개 JSON 생성)와 테스트에서만 쓴다.
 *   공개 화면·휴대폰 번들에는 정답이 들어가지 않는다 (공개 상태는 publicView가 풀린 칸만 내보냄).
 * - 연관 회원 이름으로 명단의 참가자를 찾아(NFC 정규화, '형제님/자매님' 호칭 제외) 그 낱말의 득점 불가자로 등록한다.
 *   명단에 없는 연관 회원(예: 운영자)은 제한 없이 경고로만 알린다.
 */
import { clustersOf, computeNumbers, crossingCells, type CrosswordPuzzle, solutionGrid, validateCrossword } from './crossword';
import { buildChoices } from './stage1Choices';
import { reviseClue, reviseMember } from './stage1ClueRevisions';
import type { CrosswordDirection, Difficulty, Participant, Question, StageMeta } from './types';

/** puzzle-definition.json에서 쓰는 부분 (schemaVersion 2) */
export interface PuzzleDefinition {
  schemaVersion: number;
  board: { width: number; height: number; solutionGrid: (string | null)[][]; blankGrid: (string | null)[][] };
  placements: Array<{
    id: string;
    clueNumber: number;
    answer: string;
    category: string;
    clue: string;
    associatedMember: string | null;
    difficulty: string;
    direction: CrosswordDirection;
    cluster: number;
    start: { row: number; col: number };
    end: { row: number; col: number };
  }>;
  intersections: Array<{ row: number; col: number; syllable: string; answerIds: string[] }>;
  clusters: Array<{ cluster: number; answerIds: string[] }>;
  metrics: { answerCount: number; intersections: number; clusterCount: number; isolatedAnswerCount: number };
  scoringAndUx: { pointsPerCorrectAnswer: number; associatedMemberEligibleForOwnClue: boolean };
}

const DIFFICULTY: Record<string, Difficulty> = { 쉬움: 'easy', 보통: 'normal', 어려움: 'hard' };
const nfc = (s: string) => s.normalize('NFC');
/** '박예은 자매님' → '박예은' */
export function memberName(label: string): string {
  return nfc(label).replace(/\s*(형제님|자매님|형제|자매|님)$/u, '').trim();
}

/** 정의 → 검증용 판 */
export function puzzleOf(def: PuzzleDefinition): CrosswordPuzzle {
  return {
    rows: def.board.height,
    cols: def.board.width,
    entries: def.placements.map((p) => ({ id: p.id, number: p.clueNumber, direction: p.direction, row: p.start.row, col: p.start.col, answer: nfc(p.answer) })),
  };
}

/**
 * 정의 파일 자체 검사: 판 규칙(묶음 허용, 고립 금지) + 정의 안의 그리드·교차점·묶음·번호·지표·끝 좌표가 배치와 일치하는지.
 * @returns 오류 목록 (비어 있으면 통과)
 */
export function checkPuzzleDefinition(def: PuzzleDefinition): string[] {
  const puzzle = puzzleOf(def);
  const errors = validateCrossword(puzzle, { allowClusters: true });
  const grid = solutionGrid(puzzle);
  for (let r = 0; r < def.board.height; r++) {
    for (let c = 0; c < def.board.width; c++) {
      const want = def.board.solutionGrid[r]?.[c] ?? null;
      const got = grid.get(`${r},${c}`) ?? null;
      if ((want === null ? null : nfc(want)) !== got) errors.push(`해답 그리드 불일치 (${r},${c}): 정의 ${want ?? '·'} / 배치 ${got ?? '·'}`);
      const blank = def.board.blankGrid[r]?.[c];
      if ((blank === null || blank === undefined) !== (got === null)) errors.push(`빈 그리드 활성 칸 불일치 (${r},${c})`);
    }
  }
  for (const p of def.placements) {
    const len = [...p.answer].length - 1;
    const end = p.direction === 'across' ? { row: p.start.row, col: p.start.col + len } : { row: p.start.row + len, col: p.start.col };
    if (end.row !== p.end.row || end.col !== p.end.col) errors.push(`${p.id}: 끝 좌표 불일치`);
  }
  const numbers = computeNumbers(puzzle);
  for (const e of puzzle.entries) if (numbers.get(`${e.row},${e.col}`) !== e.number) errors.push(`${e.id}: 번호 불일치`);
  const crossings = crossingCells(puzzle);
  const crossKey = (c: { row: number; col: number; ids: string[] }) => `${c.row},${c.col}:${[...c.ids].sort().join('+')}`;
  const want = new Set(def.intersections.map((x) => crossKey({ ...x, ids: x.answerIds })));
  const got = new Set(crossings.map(crossKey));
  if (want.size !== got.size || [...want].some((k) => !got.has(k))) errors.push('교차점 목록이 배치와 다릅니다.');
  const clusterSet = (groups: string[][]) => new Set(groups.map((g) => [...g].sort().join('+')));
  const wantClusters = clusterSet(def.clusters.map((c) => c.answerIds));
  const gotClusters = clusterSet(clustersOf(puzzle));
  if (wantClusters.size !== gotClusters.size || [...wantClusters].some((k) => !gotClusters.has(k))) errors.push('묶음(클러스터) 구성이 배치와 다릅니다.');
  const isolated = puzzle.entries.filter((e) => !crossings.some((c) => c.ids.includes(e.id))).length;
  const m = def.metrics;
  if (m.answerCount !== puzzle.entries.length || m.intersections !== crossings.length || m.clusterCount !== gotClusters.size || m.isolatedAnswerCount !== isolated) {
    errors.push(`지표 불일치: 정의 ${JSON.stringify(m)} / 계산 ${JSON.stringify({ answerCount: puzzle.entries.length, intersections: crossings.length, clusterCount: gotClusters.size, isolatedAnswerCount: isolated })}`);
  }
  return errors;
}

export const STAGE1_ID = 1 as const;

/**
 * 게임에 쓰는 Stage 1 정의 (2026-11-03 운영 승인): Codex 원본 20개 + B06 하박국 = 21개.
 * 원본 puzzle-definition.json(20개)은 Codex 검증 스크립트 재현용으로만 보존한다.
 * 콘텐츠 도구·테스트는 이 경로와 아래 기대 지표를 함께 써서, 이전 20개 판으로 조용히 되돌아가지 않게 한다.
 */
// 2026-11-11 압축 판 v5 (12×9): 하박국 개정판(puzzle-definition-habakkuk.json, 19×11)의 21개 정답·문제를 그대로 두고 좌표·번호만 다시 배치.
// 교차 15·묶음 6은 이 21개 정답으로 만들 수 있는 최대·최소 (validate-layout-v5.mjs의 연결 상한 증명).
export const STAGE1_ACTIVE_DEFINITION = 'design-references/stage1/crossword/puzzle-definition-v5-compact.json';
export const STAGE1_EXPECTED = { answers: 21, people: 15, bible: 6, cols: 12, rows: 9, intersections: 15, clusters: 6, isolated: 0 } as const;

/** 승인된(활성) 판인지 확인: 낱말 수·인명/성경 수·판 크기·교차·묶음·고립이 기대 지표와 같은지. @returns 오류 목록 */
export function checkActiveStage1(def: PuzzleDefinition): string[] {
  const got = {
    answers: def.placements.length,
    people: def.placements.filter((p) => p.id.startsWith('P')).length,
    bible: def.placements.filter((p) => p.id.startsWith('B')).length,
    cols: def.board.width,
    rows: def.board.height,
    intersections: crossingCells(puzzleOf(def)).length,
    clusters: clustersOf(puzzleOf(def)).length,
    isolated: def.metrics.isolatedAnswerCount,
  };
  const diff = (Object.keys(STAGE1_EXPECTED) as (keyof typeof STAGE1_EXPECTED)[]).filter((k) => got[k] !== STAGE1_EXPECTED[k]);
  return diff.length ? [`승인된 Stage 1 판(${STAGE1_EXPECTED.answers}개, 하박국 포함)과 다릅니다: ${diff.map((k) => `${k} ${got[k]} (기대 ${STAGE1_EXPECTED[k]})`).join(', ')}`] : [];
}

/** 정의 → Stage 1 스테이지 설정 + 낱말 문제 (정의에 오류가 있으면 예외: 대체 판을 만들지 않는다) */
export function buildStage1(def: PuzzleDefinition, participants: readonly Participant[]): { stage: StageMeta; questions: Question[]; warnings: string[] } {
  const errors = checkPuzzleDefinition(def);
  if (errors.length) throw new Error(`Stage 1 퍼즐 정의 검증 실패:\n${errors.join('\n')}`);
  const warnings: string[] = [];
  const byName = new Map(participants.map((p) => [nfc(p.name), p.id]));
  const choices = buildChoices(def, participants.map((p) => p.name)); // 문제별 보기 4개 (정답 + 가상 오답, 고정 순서)
  const questions: Question[] = def.placements.map((p) => {
    const difficulty = DIFFICULTY[p.difficulty];
    if (!difficulty) throw new Error(`${p.id}: 알 수 없는 난이도 ${p.difficulty}`);
    const revised = reviseClue(p.id, p.clue); // 정답 음절이 드러나는 문구만 수정 (원문이 같을 때만)
    if (revised.warning) warnings.push(revised.warning);
    const q: Question = {
      id: `s1-${p.id}`,
      stageId: STAGE1_ID,
      kind: 'crossword',
      prompt: revised.clue,
      answer: nfc(p.answer),
      difficulty,
      points: def.scoringAndUx.pointsPerCorrectAnswer,
      crossword: { number: p.clueNumber, direction: p.direction, row: p.start.row, col: p.start.col, cluster: p.cluster },
      choices: choices.get(p.id)!,
    };
    if (p.associatedMember) {
      const member = reviseMember(p.id, p.associatedMember); // 이름 오기 정정 (stage1ClueRevisions)
      q.associatedMember = nfc(member);
      const id = byName.get(memberName(member));
      if (id && !def.scoringAndUx.associatedMemberEligibleForOwnClue) q.ineligibleParticipantIds = [id];
      else if (!id) warnings.push(`${p.id}: 연관 회원 '${member}'이(가) 참가자 명단에 없어 득점 제한 없이 등록합니다.`);
    }
    return q;
  });
  const stage: StageMeta = {
    id: STAGE1_ID,
    title: 'CROSSWORD',
    subtitle: '함께 푸는 기도의 십자말',
    mode: 'crossword',
    board: { rows: def.board.height, cols: def.board.width },
    briefing: {
      headline: '막혀버린 숲길!',
      lines: ['소망호가 장애물에 막혀 멈췄습니다.', `${questions.length}개의 낱말퀴즈를 모두 완성해 길을 열어주세요!`],
    },
  };
  return { stage, questions, warnings };
}

/** 콘텐츠의 Stage 1(설정·문제)을 십자말로 바꾼다. 다른 스테이지·참가자·설정은 그대로 */
export function withStage1Crossword<T extends { stages: StageMeta[]; questions: Question[]; participants: Participant[] }>(content: T, def: PuzzleDefinition): { content: T; warnings: string[] } {
  const { stage, questions, warnings } = buildStage1(def, content.participants);
  const stages = content.stages.some((s) => s.id === STAGE1_ID)
    ? content.stages.map((s) => (s.id === STAGE1_ID ? stage : s))
    : [stage, ...content.stages];
  return { content: { ...content, stages, questions: [...questions, ...content.questions.filter((q) => q.stageId !== STAGE1_ID)] }, warnings };
}

/** 판 변환은 crossword.ts로 옮겼다 (공개 화면 번들이 이 모듈을 끌어오지 않도록). 기존 호출 호환용 */
export { puzzleFromQuestions } from './crossword';
