/**
 * STAGE 1 「기도의 숲」 십자말 테스트.
 * - 승인된 퍼즐 정의(STAGE1_ACTIVE_DEFINITION = puzzle-definition-habakkuk.json, 21개)를 그대로 읽어 판·규칙을 확인한다.
 *   Codex 원본(puzzle-definition.json, 20개)은 원본 검증 스크립트 재현과 '되돌아가지 않음' 확인에만 쓴다.
 * - 공식 명단 + 실제 판으로 운영자 흐름(브리핑 → 게임 시작 → 선택 → 정답 처리 → 완료·단계 사이 로비)을 엔진·서버 함수로 돌린다.
 * 정의 파일이 없는 환경(예: 정의를 커밋하지 않은 저장소)에서는 실제 판 테스트를 건너뛴다.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { officialContent } from '../data/officialRoster';
import { type AppendInput, type GameRepository, handleGameCommand } from '../server/commandService';
import { validateGameContent } from '../server/contentSeed';
import { handleParticipantJoin } from '../server/participantJoin';
import { memoryJoinRepo } from '../server/testing/memoryJoinRepo';
import { cellsOf, validateCrossword } from './crossword';
import { createGameEngine, type GameEngine } from './engine';
import { type PublicView, toPublicView } from './publicView';
import { buildStage1, checkActiveStage1, checkPuzzleDefinition, memberName, type PuzzleDefinition, puzzleOf, STAGE1_ACTIVE_DEFINITION, STAGE1_EXPECTED, withStage1Crossword } from './stage1Crossword';
import { COMMON_GIVEN_NAMES, fictionalDistractors } from './stage1Choices';
import { reviseClue, STAGE1_CLUE_REVISIONS } from './stage1ClueRevisions';
import type { GameCommand, GameContext, GameEvent } from './types';

const DIR = 'design-references/stage1/crossword';
/** Codex 원본 (시드 3431, 20개) — 원본 검증 스크립트 재현 확인용 */
const ORIGINAL_PATH = join(DIR, 'puzzle-definition.json');
/** 하박국 개정판: 원본 + B06 하박국 (2026-11-03 운영 승인, 19×11) — 정답·문제의 기준 */
const HABAKKUK_PATH = join(DIR, 'puzzle-definition-habakkuk.json');
/** 게임에 쓰는 판: 하박국 개정판을 12×9로 압축한 v5 (2026-11-11) — 콘텐츠 도구와 같은 경로 상수 */
const DEF_PATH = STAGE1_ACTIVE_DEFINITION;
const HAS_DEF = existsSync(DEF_PATH) && existsSync(ORIGINAL_PATH) && existsSync(HABAKKUK_PATH);
const def = (HAS_DEF ? JSON.parse(readFileSync(DEF_PATH, 'utf8')) : null) as PuzzleDefinition;
const habakkuk = (HAS_DEF ? JSON.parse(readFileSync(HABAKKUK_PATH, 'utf8')) : null) as PuzzleDefinition;
const original = (HAS_DEF ? JSON.parse(readFileSync(ORIGINAL_PATH, 'utf8')) : null) as PuzzleDefinition;

const content = (): GameContext => withStage1Crossword(officialContent(), def).content;
const ids = (c: GameContext) => c.questions.filter((q) => q.stageId === 1).map((q) => q.id);

/** 공식 명단 일부 입장 → 모험 시작 → (브리핑) */
function started(c = content(), boarded = ['b01', 'b02', 's02', 's03', 'b05']): GameEngine {
  const e = createGameEngine(c);
  for (const id of boarded) expect(e.dispatch({ type: 'BOARD', participantId: id }).ok).toBe(true);
  expect(e.dispatch({ type: 'START_GAME' }).ok).toBe(true);
  return e;
}
function playing(c = content()): GameEngine {
  const e = started(c);
  expect(e.dispatch({ type: 'BEGIN_STAGE' }).ok).toBe(true);
  return e;
}
const solve = (e: GameEngine, questionId: string, participantId: string | null, extra: Partial<GameCommand> = {}) => {
  if (e.state.currentQuestionId !== questionId) expect(e.dispatch({ type: 'SELECT_QUESTION', questionId }).ok).toBe(true);
  return e.dispatch({ type: 'SOLVE_CLUE', questionId, participantId, ...extra } as GameCommand);
};
const cell = (v: PublicView, row: number, col: number) => v.crossword!.cells.find((c) => c.row === row && c.col === col)!;
/** 활성 정의에서 낱말의 칸 (좌표는 판마다 다르므로 정의에서 읽는다) */
const placed = (id: string) => def.placements.find((p) => p.id === id)!;
const cellsOfId = (id: string) => { const p = placed(id); return cellsOf({ row: p.start.row, col: p.start.col, direction: p.direction, answer: p.answer }).map((x, i) => ({ ...x, ch: [...p.answer][i]! })); };
const letters = (v: PublicView, id: string) => cellsOfId(id).map((x) => cell(v, x.row, x.col).letter);

describe.skipIf(!HAS_DEF)('검증된 퍼즐 정의 (Codex 설계 시드 3431 + 하박국 개정판 + 12×9 압축 v5)', () => {
  it('정의 파일 자체 검사 통과: 판·교차점·묶음·번호·지표가 배치와 일치 (활성 v5·하박국 개정판 모두)', () => {
    expect(checkPuzzleDefinition(def)).toEqual([]);
    expect(checkPuzzleDefinition(habakkuk)).toEqual([]);
  });
  it('원본 기대 지표: 20개(인명 15 + 성경 5), 19열 × 11행, 교차 14, 묶음 6, 고립 0', () => {
    expect(checkPuzzleDefinition(original)).toEqual([]);
    expect(original.metrics).toEqual({ answerCount: 20, intersections: 14, clusterCount: 6, isolatedAnswerCount: 0 });
  });
  it('개정판(하박국 추가): 21개(인명 15 + 성경 6), 같은 19열 × 11행, 교차 15, 묶음 6, 고립 0', () => {
    expect(habakkuk.board).toMatchObject({ width: 19, height: 11 });
    expect(habakkuk.metrics).toEqual({ answerCount: 21, intersections: 15, clusterCount: 6, isolatedAnswerCount: 0 });
    expect(habakkuk.placements.filter((p) => p.id.startsWith('P'))).toHaveLength(15);
    expect(habakkuk.placements.filter((p) => p.id.startsWith('B'))).toHaveLength(6);
    expect(new Set(habakkuk.placements.map((p) => p.id)).size).toBe(21);
    expect(new Set(habakkuk.placements.map((p) => p.answer)).size).toBe(21);
  });
  it('압축 판 v5 (활성): 하박국 개정판의 21개 정답·문제·연관 회원·난이도·분류·성경 구절 그대로, 12열 × 9행 = 108칸 (활성 52), 빈 줄·빈 열 없음', () => {
    expect(def.board).toMatchObject({ width: 12, height: 9 });
    expect(def.metrics).toMatchObject({ answerCount: 21, intersections: 15, clusterCount: 6, isolatedAnswerCount: 0, totalCells: 108, playableCells: 52, inactiveCells: 56 });
    const KEPT = ['answer', 'category', 'clue', 'associatedMember', 'difficulty', 'scripture', 'sourceUrl', 'context'] as const;
    expect(def.placements.map((p) => p.id).sort()).toEqual(habakkuk.placements.map((p) => p.id).sort());
    for (const h of habakkuk.placements) {
      const n = def.placements.find((p) => p.id === h.id) as unknown as Record<string, unknown>;
      for (const k of KEPT) expect(n[k]).toEqual((h as unknown as Record<string, unknown>)[k]);
    }
    const grid = def.board.solutionGrid;
    for (let r = 0; r < 9; r++) expect(grid[r]!.some((x) => x)).toBe(true);
    for (let c = 0; c < 12; c++) expect(grid.some((row) => row[c])).toBe(true);
    // 하박국 「박」 = 박재윤 「박」 교차는 그대로 (자리만 이동)
    expect(def.intersections.some((i) => i.syllable === '박' && i.answerIds.join() === 'B06,P12')).toBe(true);
    // 교차하는 묶음은 하박국 개정판과 같다 (교차 상대가 같은 낱말)
    const partners = (d: PuzzleDefinition) => d.intersections.map((i) => `${i.syllable}:${[...i.answerIds].sort().join('-')}`).sort();
    expect(partners(def).length).toBe(15);
  });
  it('하박국 개정판: 11 가로 (7,16)–(7,18), 12 세로 박재윤의 「박」과 교차, 기존 20개의 좌표·정답·방향은 그대로', () => {
    const b06 = habakkuk.placements.find((p) => p.id === 'B06')!;
    expect(b06).toMatchObject({ answer: '하박국', direction: 'across', start: { row: 7, col: 16 }, end: { row: 7, col: 18 }, clueNumber: 11 });
    expect(habakkuk.intersections).toContainEqual({ row: 7, col: 17, syllable: '박', answerIds: ['B06', 'P12'] });
    for (const o of original.placements) {
      const n = habakkuk.placements.find((p) => p.id === o.id)!;
      expect([n.answer, n.direction, n.start, n.end]).toEqual([o.answer, o.direction, o.start, o.end]);
      // 일반 번호 규칙: 새 시작 칸(7,16) 뒤의 번호만 1씩 밀린다
      expect(n.clueNumber).toBe(o.clueNumber >= 11 ? o.clueNumber + 1 : o.clueNumber);
    }
  });
  it('활성 판 고정: 콘텐츠 도구가 쓰는 정의는 21개 판이고, 원본 20개 판은 활성 판 검사에서 거부된다 (조용히 되돌아가지 않음)', () => {
    expect(DEF_PATH).toBe(join(DIR, 'puzzle-definition-v5-compact.json'));
    expect(STAGE1_EXPECTED).toEqual({ answers: 21, people: 15, bible: 6, cols: 12, rows: 9, intersections: 15, clusters: 6, isolated: 0 });
    expect(checkActiveStage1(def)).toEqual([]);
    expect(checkActiveStage1(habakkuk).join()).toMatch(/cols 19 \(기대 12\).*rows 11 \(기대 9\)/); // 넓은 예전 판으로 조용히 되돌아가지 않음
    expect(checkActiveStage1(original).join()).toMatch(/answers 20 \(기대 21\).*bible 5 \(기대 6\).*intersections 14 \(기대 15\)/);
    const { questions, stage } = buildStage1(def, officialContent().participants);
    expect(questions).toHaveLength(21);
    expect(questions.some((q) => q.id === 's1-B06' && q.answer === '하박국')).toBe(true);
    expect(stage.briefing?.lines.join()).toContain('21개');
  });
  it('이 저장소의 판 검증기로도 독립 확인: 묶음 허용 시 오류 없음, 하나의 덩어리 기준이면 묶음 때문에 거부', () => {
    expect(validateCrossword(puzzleOf(original), { allowClusters: true })).toEqual([]);
    expect(validateCrossword(puzzleOf(def), { allowClusters: true })).toEqual([]);
    expect(validateCrossword(puzzleOf(def)).join()).toMatch(/연결되지 않습니다/);
  });
  it('제공된 검증 스크립트(validate-layout.mjs)를 별도 폴더에서 돌리면 같은 결과를 바이트 단위로 재현', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'xw-'));
    try {
      copyFileSync(join(DIR, 'validate-layout.mjs'), join(tmp, 'validate-layout.mjs'));
      execFileSync(process.execPath, [join(tmp, 'validate-layout.mjs')], { cwd: tmp, stdio: 'pipe', timeout: 60_000 });
      for (const f of ['puzzle-definition.json', 'validation-results.json']) {
        expect(readFileSync(join(tmp, f), 'utf8')).toBe(readFileSync(join(DIR, f), 'utf8')); // 원본 파일은 그대로
      }
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }, 60_000);
  it('콘텐츠 변환은 좌표·정답·번호·방향을 바꾸지 않는다', () => {
    const { questions } = buildStage1(def, officialContent().participants);
    expect(questions).toHaveLength(def.placements.length);
    for (const p of def.placements) {
      const q = questions.find((x) => x.id === `s1-${p.id}`)!;
      expect(q).toMatchObject({ kind: 'crossword', stageId: 1, answer: p.answer, prompt: reviseClue(p.id, p.clue).clue, points: 100 });
      if (!STAGE1_CLUE_REVISIONS.some((r) => r.id === p.id)) expect(q.prompt).toBe(p.clue); // 수정 대상 외에는 원문 그대로
      expect(q.crossword).toEqual({ number: p.clueNumber, direction: p.direction, row: p.start.row, col: p.start.col, cluster: p.cluster });
    }
  });
  it('정의를 조작하면(교차 음절 충돌) 거부하고 대체 판을 만들지 않는다', () => {
    const broken = structuredClone(def);
    broken.placements.find((p) => p.id === 'P04')!.answer = '이영만';
    expect(checkPuzzleDefinition(broken).length).toBeGreaterThan(0);
    expect(() => buildStage1(broken, officialContent().participants)).toThrow(/검증 실패/);
  });
  it('연관 회원 → 득점 불가 참가자: 명단에 있으면 그 사람, 없으면 경고만', () => {
    expect(memberName('박예은 자매님')).toBe('박예은');
    const { questions, warnings } = buildStage1(def, officialContent().participants);
    const q = (id: string) => questions.find((x) => x.id === `s1-${id}`)!;
    expect(q('P01').ineligibleParticipantIds).toEqual(['s02']); // 박예은
    expect(q('P04').ineligibleParticipantIds).toEqual(['b01']); // 유영훈
    expect(q('P05').ineligibleParticipantIds).toEqual(['b01']);
    expect(q('B01').ineligibleParticipantIds).toBeUndefined(); // 성경: 누구나
    expect(q('P09').ineligibleParticipantIds).toBeUndefined(); // 김한승: 명단에 없음
    expect(warnings.join('\n')).toMatch(/김한승/);
    // P15 연관 회원 이름 정정 (2026-11-13 운영 확인: 윤준혁 → 안준혁 형제님) → 명단의 안준혁(b06)이 득점 불가, 경고 없음
    expect(warnings.join('\n')).not.toMatch(/윤준혁|P15/);
    expect(q('P15').associatedMember).toBe('안준혁 형제님');
    expect(q('P15').prompt).toBe('안준혁 형제님의 조카로 하계수양회에 참석한 분은?');
    expect(q('P15').ineligibleParticipantIds).toEqual(['b06']);
    expect(JSON.stringify(questions)).not.toContain('윤준혁');
  });
  it('서버 등록 전 콘텐츠 검증 통과 (십자말 판 포함)', () => {
    expect(validateGameContent(content()).errors).toEqual([]);
  });
});

describe.skipIf(!HAS_DEF)('Stage 1 진행 (실제 판, 공식 명단)', () => {
  it('열차가 숲에 멈추면 미션 브리핑: 게임 시작 전에는 낱말 선택·정답 처리 불가', () => {
    const e = started();
    expect(e.state.stagePhase).toBe('briefing');
    const v = toPublicView(e.state, content());
    expect(v.stagePhase).toBe('briefing');
    expect(v.stage?.briefing?.lines.join(' ')).toMatch(/21개의 낱말퀴즈/);
    expect(e.dispatch({ type: 'SELECT_QUESTION', questionId: 's1-B01' }).ok).toBe(false);
    expect(e.dispatch({ type: 'BEGIN_STAGE' }).ok).toBe(true);
    expect(e.dispatch({ type: 'BEGIN_STAGE' }).ok).toBe(false); // 두 번 누를 수 없음
  });
  it('처음에는 모든 칸이 비어 있고, 21개 낱말의 번호·위치·길이는 처음부터 있다 (문제 문장은 선택한 것만)', () => {
    const v = toPublicView(playing().state, content());
    expect(v.crossword).toMatchObject({ rows: def.board.height, cols: def.board.width, solved: 0, total: 21 });
    expect(v.crossword!.entries).toHaveLength(21);
    expect(v.crossword!.cells).toHaveLength(def.board.solutionGrid.flat().filter(Boolean).length);
    expect(v.crossword!.cells.every((c) => c.letter === null)).toBe(true);
    // 같은 칸에서 시작하는 가로·세로 낱말은 번호를 공유한다 (읽는 순서 번호)
    for (const p of def.placements) expect(cell(v, p.start.row, p.start.col).number).toBe(p.clueNumber);
    const byId = (a: (string | number)[], b: (string | number)[]) => String(a[0]).localeCompare(String(b[0]));
    expect(v.crossword!.entries.map((x) => [x.id.slice(3), x.number, x.direction, x.row, x.col, x.length]).sort(byId)).toEqual(
      def.placements.map((p) => [p.id, p.clueNumber, p.direction, p.start.row, p.start.col, [...p.answer].length]).sort(byId));
    expect(v.question).toBeNull(); // 선택 전에는 문제 문장도 없음
  });
  it('정답 처리: +100점, 그 낱말 칸 공개, 교차 칸은 다른 낱말에도 보이고 나머지 칸은 비어 있음', () => {
    const c = content();
    const e = playing(c);
    expect(solve(e, 's1-P01', 'b02').ok).toBe(true); // 김민정
    expect(e.state.exp.b02).toBe(100);
    const v = toPublicView(e.state, c);
    expect(letters(v, 'P01')).toEqual(['김', '민', '정']);
    // 김민정과 교차하는 낱말: 교차 칸만 보이고 나머지 칸은 비어 있으며 풀린 것은 아님
    const partners = def.intersections.filter((i) => i.answerIds.includes('P01')).flatMap((i) => i.answerIds.filter((x) => x !== 'P01'));
    expect(partners.length).toBeGreaterThan(0);
    const shared = new Set(cellsOfId('P01').map((x) => `${x.row},${x.col}`));
    for (const id of partners) {
      for (const x of cellsOfId(id)) expect(cell(v, x.row, x.col).letter).toBe(shared.has(`${x.row},${x.col}`) ? x.ch : null);
      expect(v.crossword!.entries.find((x) => x.id === `s1-${id}`)!.solved).toBe(false);
    }
    expect(v.crossword!.entries.find((x) => x.id === 's1-P01')).toMatchObject({ solved: true, solvedBy: 'b02' });
    expect(v.crossword!.solved).toBe(1);
  });
  it('이미 보이는 교차 글자는 다른 낱말이 풀려도 그대로 유지', () => {
    const c = content();
    const e = playing(c);
    const partner = def.intersections.find((i) => i.answerIds.includes('P01'))!.answerIds.find((x) => x !== 'P01')!; // 김민정과 교차하는 낱말
    solve(e, 's1-P01', null);
    solve(e, `s1-${partner}`, 'b05');
    const v = toPublicView(e.state, c);
    expect(letters(v, partner)).toEqual([...placed(partner).answer]);
    expect(letters(v, 'P01')).toEqual(['김', '민', '정']);
  });
  it('연관 회원 본인은 자기 낱말 점수 불가, 다른 낱말·성경 문제는 가능', () => {
    const e = playing();
    expect(solve(e, 's1-P01', 's02').ok).toBe(false); // 박예은 → 김민정
    expect(e.state.revealedQuestionIds).not.toContain('s1-P01');
    expect(solve(e, 's1-P04', 's02').ok).toBe(true); // 유영훈 낱말은 박예은 가능
    expect(solve(e, 's1-B01', 'b01').ok).toBe(true); // 성경: 누구나
  });
  it('중복 방지: 같은 낱말 재처리·연타·같은 commandId·다른 사람 추가 지급 불가', () => {
    const e = playing();
    expect(solve(e, 's1-B03', 'b02', { commandId: 'solve-1' } as Partial<GameCommand>).ok).toBe(true);
    const again = e.dispatch({ type: 'SOLVE_CLUE', questionId: 's1-B03', participantId: 'b02', commandId: 'solve-1' });
    expect(again).toMatchObject({ ok: true, duplicate: true }); // 재전송: 기록 1건
    expect(e.dispatch({ type: 'SOLVE_CLUE', questionId: 's1-B03', participantId: 'b05' }).ok).toBe(false);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'b05' }).ok).toBe(false); // 낱말당 한 명
    expect(e.state.grants.filter((g) => g.questionId === 's1-B03')).toHaveLength(1);
    expect(e.state.exp.b02).toBe(100);
    // Undo 후에는 바르게 다시 줄 수 있다
    expect(e.dispatch({ type: 'REVOKE_GRANT', grantId: e.state.grants[0]!.id }).ok).toBe(true);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'b05' }).ok).toBe(true);
    expect(e.state.exp).toMatchObject({ b02: 0, b05: 100 });
  });
  it('점수 없이 정답만 공개 가능, 나중에 자격 있는 한 명에게 지급 가능', () => {
    const e = playing();
    expect(solve(e, 's1-B04', null).ok).toBe(true);
    expect(e.state.grants).toHaveLength(0);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'b01' }).ok).toBe(true);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'b02' }).ok).toBe(false);
  });
  it('선택하지 않은 낱말·디지털 힌트·일반 정답 공개는 거부 (Stage 1에는 힌트 없음)', () => {
    const e = playing();
    e.dispatch({ type: 'SELECT_QUESTION', questionId: 's1-B01' });
    expect(e.dispatch({ type: 'SOLVE_CLUE', questionId: 's1-B02', participantId: 'b01' }).ok).toBe(false);
    expect(e.dispatch({ type: 'REVEAL_HINT' }).ok).toBe(false);
    expect(e.dispatch({ type: 'REVEAL_ANSWER' }).ok).toBe(false);
    expect(e.dispatch({ type: 'SOLVE_CLUE', questionId: 's1-B01', participantId: 's01' }).ok).toBe(false); // 미입장
  });
  it('공개 상태에 풀리지 않은 정답·연관 회원 정보·득점 제외 목록이 없다', () => {
    const c = content();
    const e = playing(c);
    solve(e, 's1-P01', 'b02');
    e.dispatch({ type: 'SELECT_QUESTION', questionId: 's1-P11' });
    const v = toPublicView(e.state, c);
    expect(v.answer).toBeNull(); // 선택만 한 낱말의 정답
    // 선택한 문제의 문장·보기(보기에는 다른 인명 후보가 들어간다)를 뺀 나머지 어디에도 풀리지 않은 정답이 없어야 한다
    const withoutPrompt = JSON.stringify({ ...v, question: { ...v.question, prompt: '', choices: [] } });
    for (const q of c.questions.filter((x) => x.stageId === 1 && x.id !== 's1-P01')) expect(withoutPrompt).not.toContain(q.answer);
    // 전체 문제 목록은 공개 상태에 없다: 선택한 문제(P11)의 문장만 question.prompt로 나간다
    expect(v.question?.prompt).toBe(c.questions.find((x) => x.id === 's1-P11')!.prompt);
    for (const q of c.questions.filter((x) => x.stageId === 1 && x.id !== 's1-P11')) expect(JSON.stringify(v)).not.toContain(q.prompt);
    expect(JSON.stringify(v)).not.toMatch(/associatedMember|ineligible/);
    const letters = new Set(v.crossword!.cells.filter((x) => x.letter).map((x) => `${x.row},${x.col}`));
    const solvedCells = new Set(cellsOfId('P01').map((x) => `${x.row},${x.col}`));
    expect(letters).toEqual(solvedCells);
  });
  it('마지막 낱말도 보통 정답 처리(점수·칸 공개·정답 연출)만 하고, 스테이지는 그대로 진행 중 (2026-11-13)', () => {
    const c = content();
    const e = playing(c);
    const all = ids(c);
    all.forEach((id, i) => expect(solve(e, id, i % 2 ? null : 'b02').ok).toBe(true));
    const last = e.events.at(-1)!;
    expect(last.type).toBe('SOLVE_CLUE');
    expect(last).not.toHaveProperty('clears');
    expect(e.state).toMatchObject({ stageId: 1, stagePhase: 'playing', currentQuestionId: all.at(-1) }); // 마지막 낱말이 선택된 채 정답 연출
    expect(e.state.clearedStageIds).toEqual([]);
    const v = toPublicView(e.state, c);
    expect(v.crossword).toMatchObject({ solved: 21, total: 21 });
    expect(v.answer).not.toBeNull(); // 프로젝터가 마지막 정답을 보여 줄 수 있다
    expect(v.clearedCrossword).toBeNull();
    // 완료 전에는 공개를 되돌릴 수 있다
    expect(e.dispatch({ type: 'HIDE_ANSWER', questionId: all.at(-1)! }).ok).toBe(true);
    expect(e.dispatch({ type: 'COMPLETE_CROSSWORD' }).ok).toBe(false); // 한 낱말이 다시 비었으니 완료 불가
  });
  it('모든 낱말이 풀린 뒤 운영자 「Stage 1 완료」(COMPLETE_CROSSWORD) → 숲길 개방 → 바로 STAGE 2 브리핑 (단계 사이 로비 없음, 2026-11-14)', () => {
    const c = content();
    const e = playing(c);
    const all = ids(c);
    expect(e.dispatch({ type: 'COMPLETE_CROSSWORD' }).ok).toBe(false); // 하나도 안 풀림
    all.slice(0, -1).forEach((id, i) => solve(e, id, i % 2 ? null : 'b02'));
    expect(e.dispatch({ type: 'COMPLETE_CROSSWORD' }).ok).toBe(false); // 한 개 남음
    solve(e, all.at(-1)!, 'b01');
    expect(e.dispatch({ type: 'NEXT_QUESTION' }).ok).toBe(true); // 「선택 해제」는 판 보기만, 완료되지 않음
    expect(e.state.stagePhase).toBe('playing');
    expect(e.dispatch({ type: 'COMPLETE_CROSSWORD' }).ok).toBe(true);
    expect(e.events.at(-1)).toMatchObject({ type: 'COMPLETE_CROSSWORD', clears: { stageId: 1, next: { stageId: 2 }, direct: true } });
    expect(e.state).toMatchObject({ stageId: 2, stagePhase: 'briefing', transitTo: null }); // 바로 Stage 2 브리핑
    expect(e.state.clearedStageIds).toEqual([1]);
    expect(e.dispatch({ type: 'COMPLETE_CROSSWORD' }).ok).toBe(false); // 정확히 한 번
    expect(e.events.filter((x) => x.type === 'START_STAGE' || x.type === 'COMPLETE_CROSSWORD' || (x.type === 'SOLVE_CLUE' && x.clears))).toHaveLength(1);
    // 완료 후에는 Stage 1 낱말을 다시 처리하거나 되돌릴 수 없다
    expect(e.dispatch({ type: 'SOLVE_CLUE', questionId: all[0]!, participantId: null }).ok).toBe(false);
    expect(e.dispatch({ type: 'HIDE_ANSWER', questionId: all[0]! }).ok).toBe(false);
    // 완료 연출용 완성 판: 완료 뒤에만, 모든 칸 글자
    const done = toPublicView(e.state, c);
    expect(done.question).toBeNull();
    expect(done.transit).toBeNull();
    expect(done.crossword).toBeNull();
    expect(done.clearedCrossword).toMatchObject({ rows: def.board.height, cols: def.board.width, solved: 21, total: 21 });
    expect(done.clearedCrossword!.cells.every((x) => x.letter)).toBe(true);
    // 입구 개별 입장·운영자 브리핑 시작이 따로 없다
    expect(e.dispatch({ type: 'ENTER_STAGE', participantId: 'b02' }).ok).toBe(false);
    expect(e.dispatch({ type: 'START_STAGE', stageId: 2 }).ok).toBe(false);
    // 다시 불러와도(재접속·새로고침) 같은 상태
    const replay = createGameEngine(c, e.events);
    expect(replay.state).toEqual(e.state);
    expect(toPublicView(replay.state, c)).toEqual(toPublicView(e.state, c));
    expect(e.dispatch({ type: 'BEGIN_STAGE' }).ok).toBe(true); // 운영자는 Stage 2 브리핑에서 「게임 시작」만
  });
  it('예전 로그(마지막 SOLVE_CLUE에 완료가 함께 기록)도 그대로 복원된다 — 이미 진행한 세션 새로고침', () => {
    const c = content();
    const e = playing(c);
    ids(c).forEach((id) => solve(e, id, null));
    e.dispatch({ type: 'COMPLETE_CROSSWORD' });
    // 예전 형식으로 바꾼다: COMPLETE_CROSSWORD의 clears(그때는 direct 없음)를 마지막 SOLVE_CLUE로 옮기고 COMPLETE_CROSSWORD는 없앤다
    const done = e.events.find((x) => x.type === 'COMPLETE_CROSSWORD')!;
    const { direct: _d, ...oldClears } = (done as Extract<GameEvent, { type: 'COMPLETE_CROSSWORD' }>).clears;
    const legacy = e.events.filter((x) => x !== done).map((x) => (x.seq === done.seq - 1 ? { ...x, clears: oldClears } : x)) as GameEvent[];
    const restored = createGameEngine(c, legacy);
    expect(restored.events).toHaveLength(legacy.length);
    expect(restored.state).toMatchObject({ stageId: 1, stagePhase: 'transit', transitTo: 2, clearedStageIds: [1] }); // 그때처럼 단계 사이 로비
    expect(restored.dispatch({ type: 'START_STAGE', stageId: 2 }).ok).toBe(true); // 예전 세션은 운영자가 이어서 시작
    expect(restored.state).toMatchObject({ stageId: 2, stagePhase: 'briefing', clearedStageIds: [1] });
    // 조작된 clears(다른 다음 스테이지)는 받아들이지 않는다
    const forged = legacy.map((x) => (x.seq === done.seq - 1 ? { ...x, clears: { stageId: 1, next: { stageId: 3, toQuestionId: null } } } : x)) as GameEvent[];
    expect(createGameEngine(c, forged).state.clearedStageIds).toEqual([]);
  });
  it('완성 판(clearedCrossword)은 완료 전에는 없다 (마지막 한 낱말 직전까지 null)', () => {
    const c = content();
    const e = playing(c);
    const all = ids(c);
    all.slice(0, -1).forEach((id) => solve(e, id, null));
    expect(toPublicView(e.state, c).clearedCrossword).toBeNull();
    expect(JSON.stringify(toPublicView(e.state, c))).not.toContain('clearedCrossword":{');
  });
  it('재접속·늦은 입장: 이벤트 로그로 같은 판(풀린 칸·진행도)이 복원되고, 늦게 입장해도 점수 대상', () => {
    const c = content();
    const e = playing(c);
    solve(e, 's1-B05', 'b02');
    solve(e, 's1-P11', null); // 서용호: 여호수아(B05)와 「호」 공유
    expect(e.dispatch({ type: 'BOARD', participantId: 's10' }).ok).toBe(true); // 늦은 입장
    const restored = createGameEngine(c, e.events);
    const v = toPublicView(restored.state, c);
    expect(v).toEqual(toPublicView(e.state, c));
    expect(v.crossword!.solved).toBe(2);
    const ho = def.intersections.find((i) => i.answerIds.includes('B05') && i.answerIds.includes('P11'))!;
    expect(ho.syllable).toBe('호');
    expect(cell(v, ho.row, ho.col).letter).toBe('호');
    expect(solve(restored, 's1-B03', 's10').ok).toBe(true);
  });
});

describe.skipIf(!HAS_DEF)('서버 권한 (game-command, participant-join)', () => {
  const SESSION = '11111111-1111-4111-8111-111111111111';
  function repo(c: GameContext) {
    const events: GameEvent[] = [];
    const r: GameRepository = {
      loadContent: async () => c,
      loadEvents: async () => [...events],
      async appendEvent({ event }: AppendInput) {
        if (events.some((x) => x.seq === event.seq || (event.commandId && x.commandId === event.commandId))) return 'conflict';
        events.push(event);
        return 'ok';
      },
      async resetSession() { events.length = 0; },
      async revokeDevices() { return 0; },
    };
    return { r, events };
  }
  const send = (r: GameRepository, command: GameCommand, isOperator = true) =>
    handleGameCommand({ userId: isOperator ? 'op' : 'someone', isOperator, payload: { sessionId: SESSION, command }, now: 1 }, r);

  it('운영자만 게임 시작·정답 처리·점수 지급 가능 (비운영자는 403, 기록 없음)', async () => {
    const { r, events } = repo(content());
    expect((await send(r, { type: 'BOARD', participantId: 'b02', commandId: 'c1' })).status).toBe(200);
    expect((await send(r, { type: 'START_GAME', commandId: 'c2' })).status).toBe(200);
    expect((await send(r, { type: 'BEGIN_STAGE', commandId: 'x' }, false)).status).toBe(403);
    expect((await send(r, { type: 'BEGIN_STAGE', commandId: 'c3' })).status).toBe(200);
    expect((await send(r, { type: 'SELECT_QUESTION', questionId: 's1-B01', commandId: 'c4' })).status).toBe(200);
    expect((await send(r, { type: 'SOLVE_CLUE', questionId: 's1-B01', participantId: 'b02', commandId: 'y' }, false)).status).toBe(403);
    const before = events.length;
    const ok = await send(r, { type: 'SOLVE_CLUE', questionId: 's1-B01', participantId: 'b02', commandId: 'c5' });
    expect(ok.status).toBe(200);
    expect(events.length).toBe(before + 1);
    // 같은 commandId 재전송: 기록 추가 없음
    await send(r, { type: 'SOLVE_CLUE', questionId: 's1-B01', participantId: 'b02', commandId: 'c5' });
    expect(events.length).toBe(before + 1);
  });
  it('참가자 함수(participant-join)로는 정답 처리·점수 명령을 보낼 수 없다', async () => {
    const { repo: jr, events } = memoryJoinRepo(content());
    for (const action of ['SOLVE_CLUE', 'solve', 'grant', 'command']) {
      const r = await handleParticipantJoin({ payload: { sessionId: SESSION, action, questionId: 's1-B01', participantId: 'b02' }, now: 1 }, jr);
      expect(r.status).toBe(400);
    }
    expect(events).toHaveLength(0);
  });
});

describe.skipIf(!HAS_DEF)('보기 4개 (실제 판)', () => {
  const PEOPLE = new Set(def?.placements.filter((p) => p.id.startsWith('P')).map((p) => p.answer) ?? []);
  it('문제마다 보기 4개, 정답 정확히 1개, 중복 없음, 모두 정답과 같은 글자 수(칸 수)', () => {
    const { questions } = buildStage1(def, officialContent().participants);
    for (const q of questions) {
      expect(q.choices).toHaveLength(4);
      expect(new Set(q.choices).size).toBe(4);
      expect(q.choices!.filter((c) => c === q.answer)).toHaveLength(1);
      for (const c of q.choices!) expect([...c].length).toBe([...q.answer].length);
    }
  });
  it('정답 보기는 정의 파일의 정답과 같고, 인명 오답 3개는 실명이 아닌 가상 이름 (알려진 실명 목록과 겹치지 않음)', () => {
    const roster = officialContent().participants.map((p) => p.name);
    const members = def.placements.map((p) => p.associatedMember?.replace(/\s*(형제님|자매님)$/u, '')).filter(Boolean) as string[];
    const real = new Set([...PEOPLE, ...roster, ...members]);
    const { questions } = buildStage1(def, officialContent().participants);
    for (const p of def.placements) {
      const q = questions.find((x) => x.id === `s1-${p.id}`)!;
      expect(q.answer).toBe(p.answer);
      const wrong = q.choices!.filter((c) => c !== p.answer);
      expect(wrong).toHaveLength(3);
      for (const w of wrong) expect(real.has(w)).toBe(false); // 성경 문제 포함: 실명 오답 없음
    }
  });
  it('인명 오답: 정답과 같은 자리의 음절 정확히 2개 공유, 글자 수 같음, 바꾼 자리가 서로 다름, 같은 음절 연속 없음, 이름 자리를 바꾸면 흔한 이름', () => {
    const { questions } = buildStage1(def, officialContent().participants);
    for (const p of def.placements.filter((x) => x.id.startsWith('P'))) {
      const q = questions.find((x) => x.id === `s1-${p.id}`)!;
      const a = [...p.answer];
      const changed = q.choices!.filter((c) => c !== p.answer).map((w) => {
        const b = [...w];
        expect(b).toHaveLength(a.length);
        const shared = a.filter((ch, i) => b[i] === ch).length;
        expect(shared).toBe(2);
        for (let i = 1; i < b.length; i++) expect(b[i]).not.toBe(b[i - 1]);
        const changedAt = a.findIndex((ch, i) => b[i] !== ch);
        if (changedAt > 0) expect(COMMON_GIVEN_NAMES.has(b.slice(1).join(''))).toBe(true);
        return changedAt;
      });
      expect(new Set(changed).size).toBe(3); // 성·가운데·끝을 각각 한 번씩
    }
  });
  it('2026-11-03 검토에서 어색하다고 본 조합(라호웅·김수이·유빈원·김원윤 등)은 나오지 않고, 두 조카 문제는 서로의 정답을 보기에 넣지 않는다', () => {
    const { questions } = buildStage1(def, officialContent().participants);
    const all = questions.flatMap((q) => q.choices!);
    for (const awkward of ['라호웅', '김수이', '유빈원', '김원윤', '문호식', '김미원', '이연민', '김송지', '김원현', '박진승', '서빈호', '서용지', '김진혜']) expect(all).not.toContain(awkward);
    const choicesOf = (id: string) => questions.find((q) => q.id === `s1-${id}`)!.choices!;
    expect(choicesOf('P09')).not.toContain('박하준');
    expect(choicesOf('P10')).not.toContain('박진영');
  });
  it('이름 자리를 바꾼 가상 오답은 알려진 실명의 이름(두 글자)을 옮겨 쓰지 않는다', () => {
    // 유영훈(연관 회원)의 '영훈'을 막으면 이영민의 끝 자리 오답은 '이영훈'이 될 수 없다
    for (const d of fictionalDistractors('T2', '이영민', new Set(['유영훈', '박재윤']))) {
      if (d.changedIndex > 0) expect(['영훈', '재윤']).not.toContain([...d.name].slice(1).join(''));
    }
  });
  it('가상 오답 생성기는 알려진 실명과 같은 이름을 만들지 않는다 (실명 목록에 넣으면 다른 이름으로)', () => {
    const base = fictionalDistractors('T1', '이영민', new Set());
    const blocked = fictionalDistractors('T1', '이영민', new Set(base.map((d) => d.name)));
    for (const d of blocked) expect(base.map((x) => x.name)).not.toContain(d.name);
    expect(blocked.map((d) => d.changedIndex)).toEqual([2, 0, 1]);
  });
  it('순서 고정: 다시 만들어도 같고, 정답 위치가 한쪽으로 몰리지 않는다', () => {
    const a = buildStage1(def, officialContent().participants).questions.map((q) => q.choices);
    const b = buildStage1(def, officialContent().participants).questions.map((q) => q.choices);
    expect(b).toEqual(a);
    const counts = [0, 0, 0, 0];
    for (const q of buildStage1(def, officialContent().participants).questions) counts[q.choices!.indexOf(q.answer)]!++;
    expect(Math.max(...counts)).toBeLessThanOrEqual(8);
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(2);
  });
  it('공개 상태: 선택한 문제의 보기만, 정답 표시 없음 → 정답 처리 후에만 정답(view.answer)', () => {
    const c = content();
    const e = playing(c);
    expect(toPublicView(e.state, c).question).toBeNull();
    e.dispatch({ type: 'SELECT_QUESTION', questionId: 's1-P04' });
    const q = c.questions.find((x) => x.id === 's1-P04')!;
    const before = toPublicView(e.state, c);
    expect(before.question?.choices).toEqual(q.choices);
    expect(before.answer).toBeNull();
    expect(Object.keys(before.question!).sort()).toEqual(['choices', 'difficulty', 'hints', 'hintsRevealed', 'id', 'imageUrl', 'kind', 'maxHints', 'points', 'prompt'].filter((k) => k in before.question!).sort());
    expect(JSON.stringify(before.question)).not.toMatch(/correct|answerIndex|"answer"/);
    // 다른 문제의 보기는 공개 상태에 없다
    const other = c.questions.find((x) => x.id === 's1-B01')!;
    expect(JSON.stringify(before)).not.toContain(other.choices!.find((x) => x !== other.answer && !q.choices!.includes(x))!);
    e.dispatch({ type: 'SOLVE_CLUE', questionId: 's1-P04', participantId: 'b02' });
    const after = toPublicView(e.state, c);
    expect(after.answer).toBe(q.answer);
    expect(after.question?.choices).toEqual(q.choices); // 세션 내내 같은 보기
  });
  it('다시 불러와도(재접속) 같은 보기', () => {
    const c = content();
    const e = playing(c);
    e.dispatch({ type: 'SELECT_QUESTION', questionId: 's1-B03' });
    expect(toPublicView(createGameEngine(c, e.events).state, c).question?.choices).toEqual(toPublicView(e.state, c).question?.choices);
  });
  it('정의에 사람이 고친 보기가 있으면 검증해서 그대로 쓰고, 잘못된 보기는 거부', () => {
    const custom = structuredClone(def) as PuzzleDefinition;
    const p = custom.placements.find((x) => x.id === 'B01')! as PuzzleDefinition['placements'][number] & { choices?: string[] };
    p.choices = ['신명기', p.answer, '레위기', '출애굽기'.slice(0, 3)];
    expect(buildStage1(custom, officialContent().participants).questions.find((q) => q.id === 's1-B01')!.choices).toEqual(p.choices);
    p.choices = ['신명기', '신명기', p.answer, '레위기'];
    expect(() => buildStage1(custom, officialContent().participants)).toThrow(/중복/);
    p.choices = ['신명기', '창세기', '레위기', '사사기'];
    expect(() => buildStage1(custom, officialContent().participants)).toThrow(/정답이 정확히 한 번/);
  });
  it('서버 등록 전 검증: 보기 수·중복·정답 포함·글자 수가 틀리면 거부', () => {
    const c = content();
    const q = c.questions.find((x) => x.id === 's1-P01')!;
    const bad = (choices: string[]) => validateGameContent({ ...c, questions: c.questions.map((x) => (x.id === q.id ? { ...x, choices } : x)) }).errors.join('\n');
    expect(bad(q.choices!.slice(0, 3))).toMatch(/4개/);
    expect(bad([q.answer, q.answer, '김민서', '김수정'])).toMatch(/중복/);
    expect(bad(['김민서', '김수정', '이민정', '박민정'])).toMatch(/정확히 한 번/);
    expect(bad([q.answer, '김민서', '김수정', '느헤미야'])).toMatch(/글자 수/);
  });
});

describe.skipIf(!HAS_DEF)('문제 문장: 정답 음절 노출 점검', () => {
  it('P09·P10 문구 수정이 적용되고, 정답·관계·좌표는 그대로', () => {
    const { questions, warnings } = buildStage1(def, officialContent().participants);
    expect(warnings.join()).not.toMatch(/문구 수정을 적용하지 않았습니다/);
    for (const r of STAGE1_CLUE_REVISIONS) {
      const p = def.placements.find((x) => x.id === r.id)!;
      expect(p.clue).toBe(r.original); // 정의 원본은 그대로
      const q = questions.find((x) => x.id === `s1-${r.id}`)!;
      expect(q.prompt).toBe(r.revised);
      expect(q.answer).toBe(p.answer);
      expect(q.crossword).toMatchObject({ row: p.start.row, col: p.start.col, direction: p.direction });
      expect(q.associatedMember).toBe(r.member?.revised ?? p.associatedMember); // 구두 힌트 담당은 유지 (P15만 이름 정정)
    }
  });
  it('P09·P10은 판 번호·방향에 기대지 않는 자연스러운 문구 (김한승 형제님의 두 조카), P13은 양은하 자매님과의 관계를 원문 그대로', () => {
    const { questions } = buildStage1(def, officialContent().participants);
    const prompt = (id: string) => questions.find((q) => q.id === `s1-${id}`)!.prompt;
    for (const id of ['P09', 'P10']) {
      expect(prompt(id)).toContain('김한승 형제님');
      expect(prompt(id)).toContain('두 조카');
      expect(prompt(id)).not.toMatch(/가로|세로|[0-9]+ ?번/);
    }
    expect(STAGE1_CLUE_REVISIONS.map((r) => r.id)).not.toContain('P13');
    expect(prompt('P13')).toBe('양은하 자매님이 기도를 부탁한 남동생의 이름은?');
    expect(prompt('P13')).toBe(def.placements.find((p) => p.id === 'P13')!.clue);
  });
  it('인명 문제 문장은 정답 음절을 따옴표로 알려 주지 않고, 연관 회원 이름이 정답 음절 2개 이상을 드러내지 않는다 (P13은 운영 결정으로 예외)', () => {
    const { questions } = buildStage1(def, officialContent().participants);
    for (const q of questions.filter((x) => x.id.startsWith('s1-P'))) {
      for (const ch of q.answer) expect(q.prompt).not.toMatch(new RegExp(`[‘'"「]${ch}[’'"」]`));
      if (q.id === 's1-P13') continue; // 누나(양은하)–남동생(양은민) 관계를 살리기로 함 (2026-11-03)
      const named = q.prompt.match(/([가-힣]{3}) (형제님|자매님)/)?.[1] ?? '';
      expect([...q.answer].filter((ch, i) => named[i] === ch).length).toBeLessThan(2);
    }
  });
  it('정의의 원문이 바뀌면 수정을 적용하지 않고 경고한다 (새 원문을 덮어쓰지 않음)', () => {
    const r = reviseClue('P09', '바뀐 원문');
    expect(r.clue).toBe('바뀐 원문');
    expect(r.warning).toMatch(/다시 확인/);
  });
});

/** Codex v3 디자인 정의(puzzle-definition-v3.json)와 게임 정의의 호환 (2026-11-05 통합 전 점검) */
const V3_PATH = join(DIR, 'puzzle-definition-v3.json');
const HAS_V3 = HAS_DEF && existsSync(V3_PATH);
describe.skipIf(!HAS_V3)('v3 디자인 정의 호환', () => {
  type V3Placement = PuzzleDefinition['placements'][number] & { choices: string[] };
  const v3 = (HAS_V3 ? JSON.parse(readFileSync(V3_PATH, 'utf8')) : null) as Omit<PuzzleDefinition, 'placements'> & { placements: V3Placement[] };
  const KEYS = ['id', 'clueNumber', 'answer', 'category', 'clue', 'associatedMember', 'difficulty', 'direction', 'cluster', 'start', 'end', 'intersections'] as const;
  it('21개 ID·정답·문제 문장·번호·방향·좌표·교차·묶음·판이 하박국 개정판(19×11)과 같다 (보기만 추가됨)', () => {
    expect(v3.placements.map((p) => p.id).sort()).toEqual(habakkuk.placements.map((p) => p.id).sort());
    for (const p of habakkuk.placements) {
      const q = v3.placements.find((x) => x.id === p.id)!;
      for (const k of KEYS) expect([p.id, k, (q as Record<string, unknown>)[k]]).toEqual([p.id, k, (p as Record<string, unknown>)[k]]);
    }
    expect(v3.board).toEqual(habakkuk.board);
    expect(v3.intersections).toEqual(habakkuk.intersections);
    expect(v3.clusters).toEqual(habakkuk.clusters);
    expect(checkPuzzleDefinition(v3)).toEqual([]);
    expect(checkActiveStage1(v3).join()).toMatch(/cols 19/); // 활성 판은 12×9 압축 판 (v5)
  });
  it('v3에 들어 있는 보기는 승인된 보기 규칙과 맞지 않아 콘텐츠 도구가 거부한다 (실명 오답·글자 수 다름·정답이 항상 1번)', () => {
    expect(() => buildStage1(v3, officialContent().participants)).toThrow();
    const people = new Set(def.placements.filter((p) => p.id.startsWith('P')).map((p) => p.answer));
    const realDistractors = v3.placements.filter((p) => p.id.startsWith('P')).flatMap((p) => p.choices.filter((x) => x !== p.answer && people.has(x)));
    expect(realDistractors.length).toBeGreaterThan(0);
    expect(v3.placements.some((p) => p.choices.some((x) => [...x].length !== [...p.answer].length))).toBe(true);
    expect(v3.placements.every((p) => p.choices[0] === p.answer)).toBe(true);
  });
  it('v3의 보기를 빼면 하박국 개정판과 완전히 같은 게임 콘텐츠가 된다 (판 그대로, 보기는 승인된 생성기)', () => {
    const stripped = { ...v3, placements: v3.placements.map(({ choices: _c, ...p }) => p) } as PuzzleDefinition;
    expect(buildStage1(stripped, officialContent().participants).questions).toEqual(buildStage1(habakkuk, officialContent().participants).questions);
  });
});
