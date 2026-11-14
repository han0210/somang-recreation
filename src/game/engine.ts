/**
 * 게임 규칙 엔진 (순수 로직, 화면/네트워크와 무관).
 *
 * 흐름: 진행자 명령(GameCommand)
 *   → validateCommand: 현재 상태에서 허용되는지 검사 + 이벤트로 변환(지급 금액·목적지 문제 등 고정)
 *   → applyEvent: 상태를 새로 계산(불변 업데이트)
 *   → 이벤트 로그에 추가 (저장·동기화·Undo·새로고침 복구의 원본)
 *
 * 상태를 직접 수정하지 않고 이벤트를 쌓기 때문에
 * 같은 로그를 다시 재생(replay)하면 언제나 같은 상태가 나온다.
 *
 * 스테이지 진행 (DEVELOPMENT_PLAN.md 18.2)
 * - sequence 스테이지: NEXT_QUESTION으로 같은 스테이지의 다음 문제로 이동
 * - select 스테이지(크로스워드): SELECT_QUESTION으로 문제를 고르고, NEXT_QUESTION은 보드로 복귀
 * - 스테이지 사이 이동 (2026-11-14): 스테이지를 완료하면(Stage 1 COMPLETE_CROSSWORD, Stage 2 마지막 「다음」) 그 완료 기록 하나로
 *   바로 다음 스테이지에 들어간다 (단계 사이 로비 없음). START_STAGE는 운영자 복구용 수동 시작만 (D1: 열차 출발은 스테이지 사이에서만)
 * - escape 스테이지(Stage 3): ESCAPE_* 명령은 escape.ts가 검증·적용하고, ROOM 2·3 수동 지급은 GRANT_EXP를 사용한다
 * - crossword 스테이지(Stage 1 십자말): 브리핑 → BEGIN_STAGE(게임 시작) → SELECT_QUESTION으로 낱말 선택 →
 *   SOLVE_CLUE(정답 처리 +점수 또는 점수 없이 공개). 마지막 낱말도 보통 정답 처리라 화면에 정답 연출이 나온다.
 *   모든 낱말이 풀린 뒤 운영자가 COMPLETE_CROSSWORD(「Stage 1 완료」)를 누르면 완료가 기록되고 모두 바로 Stage 2 브리핑으로
 *   들어간다 — 완료·전환은 정확히 한 번 (2026-11-14). 예전 기록(마지막 SOLVE_CLUE에 완료, 또는 direct 없는 완료 → 단계 사이 로비)도 그대로 재생된다.
 */
import { applyEscapeEvent, createEscapeState, escapeAnswerReward, validateEscapeCommand } from './escape';
import type { EscapeCommand } from './escapeTypes';
import { maxNameHints } from './mask';
import { isLibraryStage } from './stage2';
import { seasonsPuzzleIds } from './seasonsRoom';
import { finalPuzzleIds } from './finalRoom';
import { isValidTimerDuration, timerView } from './timer';
import type {
  CommandResult, GameCommand, GameCommandBody, GameContext, GameEvent, GameEventBody, GameState,
  Question, QuestionId, StageClear, StageEntry, StageId, StageMode,
} from './types';

export function createInitialState(): GameState {
  return {
    phase: 'lobby',
    stageId: null,
    currentQuestionId: null,
    revealedQuestionIds: [],
    hintsRevealed: 0,
    boarded: {},
    exp: {},
    grants: [],
    timer: null,
    escape: null,
    stagePhase: null,
    clearedStageIds: [],
    transitTo: null,
    transitEntered: {},
    commandIds: {},
    lastSeq: 0,
  };
}

/** 문제를 골라 진행하는 스테이지(크로스워드 포함): NEXT_QUESTION은 보드로 돌아간다 */
export function isBoardMode(mode: StageMode): boolean {
  return mode === 'select' || mode === 'crossword';
}

/** 정답 1건의 지급 점수(EXP): 문제에 고정 점수가 있으면 그 값, 없으면 난이도별 값 */
export function awardFor(ctx: GameContext, question: Question): number {
  return question.points ?? ctx.config.expByDifficulty[question.difficulty];
}

/** 운영자 수동 지급 대상: 현재 조사·해결 단계의 ROOM 2·3 퍼즐. */
export function roomAwardOptions(state: GameState, ctx: GameContext) {
  if (state.phase !== 'playing' || state.stageId === null || stageModeOf(ctx, state.stageId) !== 'escape' || !state.escape || !ctx.escape) return null;
  const script = ctx.escape;
  const step = script.steps[state.escape.stepIndex];
  if (!step || (step.kind !== 'investigation' && step.kind !== 'resolution')) return null;
  const seasons = script.seasonsRooms?.find((r) => r.chapterId === step.chapterId);
  const final = seasons ? undefined : script.finalRooms?.find((r) => r.chapterId === step.chapterId);
  const room = seasons ?? final;
  if (!room) return null;
  const seasonIds = seasons && seasonsPuzzleIds(seasons);
  const ids = seasonIds ? [seasonIds.photos, seasonIds.medallions]
    : final?.circuits.map((c) => finalPuzzleIds(room).circuit(c.id)) ?? [];
  return { roomId: room.id, puzzles: script.puzzles.filter((p) => p.chapterId === step.chapterId && ids.includes(p.id)).map(({ id, title }) => ({ id, title })) };
}

/** 이 문제에서 점수를 받을 수 없는 참가자인가 (연관 회원 본인) */
export function isIneligible(question: Question, participantId: string): boolean {
  return question.ineligibleParticipantIds?.includes(participantId) ?? false;
}

/** 문제별 최대 힌트 수. 이름 문제는 마스킹 규칙에서, 그 외는 hints 배열 길이 */
export function maxHintsFor(question: Question): number {
  if (question.kind === 'name') return maxNameHints(question.answer, question.id);
  return question.hints?.length ?? 0;
}

/** 스테이지 진행 방식. 설정이 없으면 순차 진행 */
export function stageModeOf(ctx: GameContext, stageId: StageId): StageMode {
  return ctx.stages.find((s) => s.id === stageId)?.mode ?? 'sequence';
}

/** 스테이지에 속한 문제 (등록 순서 유지) */
export function stageQuestions(ctx: GameContext, stageId: StageId): Question[] {
  return ctx.questions.filter((q) => q.stageId === stageId);
}

export function currentQuestion(state: GameState, ctx: GameContext): Question | null {
  if (state.currentQuestionId === null) return null;
  return ctx.questions.find((q) => q.id === state.currentQuestionId) ?? null;
}

/** 현재 문제의 정답이 공개되었는가 */
export function isAnswerRevealed(state: GameState): boolean {
  return state.currentQuestionId !== null && state.revealedQuestionIds.includes(state.currentQuestionId);
}

/** 주어진 스테이지 다음에 오는, 문제가 있는 스테이지 (null이면 첫 스테이지부터 찾음) */
export function nextStageId(ctx: GameContext, after: StageId | null): StageId | null {
  // 문제가 있는 스테이지 + 대본이 있는 escape 스테이지
  const escapeIds = ctx.escape ? ctx.stages.filter((s) => s.mode === 'escape').map((s) => s.id) : [];
  const ids = [...new Set([...ctx.questions.map((q) => q.stageId), ...escapeIds])].sort((a, b) => a - b);
  return ids.find((id) => after === null || id > after) ?? null;
}

/** 스테이지 진입 시 처음 보여줄 문제: sequence는 첫 문제, select는 선택 대기(null) */
function entryQuestionId(ctx: GameContext, stageId: StageId): QuestionId | null {
  if (stageModeOf(ctx, stageId) !== 'sequence') return null;
  return stageQuestions(ctx, stageId)[0]?.id ?? null;
}

/** 스테이지 진입 정보: 첫 문제, Stage 3 상태 생성 여부, 미션 브리핑 여부 */
function stageEntry(ctx: GameContext, stageId: StageId): StageEntry {
  const meta = ctx.stages.find((s) => s.id === stageId);
  return {
    stageId,
    toQuestionId: entryQuestionId(ctx, stageId),
    ...escapeFlag(ctx, stageId),
    ...(meta?.briefing ? { briefing: true as const } : {}),
  };
}

/** 스테이지 완료 기록: 다음 스테이지가 있으면 바로 들어간다(direct, 2026-11-14 단계 사이 로비 제거), 없으면 마지막 완료 */
function stageClear(ctx: GameContext, stageId: StageId, next: StageId | null): StageClear {
  return next === null ? { stageId, next: null } : { stageId, next: stageEntry(ctx, next), direct: true };
}

/** commandId 형식 검사: 1~100자의 공백이 아닌 문자열 */
function isValidCommandId(id: unknown): boolean {
  return typeof id === 'string' && id.trim().length > 0 && id.length <= 100;
}

type Validation = { ok: true; body: GameEventBody } | { ok: false; error: string };

/** 단계 사이 로비(transit)에서 받는 명령: 개별 입장, 다음 스테이지 브리핑 시작, 점수·입장 정정, 게임 종료 */
const TRANSIT_ALLOWED: ReadonlySet<GameCommandBody['type']> = new Set(['ENTER_STAGE', 'START_STAGE', 'REVOKE_GRANT', 'ADJUST_EXP', 'BOARD', 'UNBOARD', 'FINISH_GAME']);

/**
 * 명령이 현재 상태에서 유효한지 검사하고, 기록할 이벤트 본문을 만든다.
 * 진행자 권한 검증(누가 보냈는가)은 이 함수 밖(서버 RLS 등)의 책임이고,
 * 여기서는 "게임 규칙상 가능한가"만 판단한다.
 * @param now 타이머 검사용 현재 시각 (재생 시에는 이벤트 시각)
 */
export function validateCommand(state: GameState, cmd: GameCommand, ctx: GameContext, now = 0): Validation {
  const fail = (error: string): Validation => ({ ok: false, error });
  if (cmd.commandId !== undefined && !isValidCommandId(cmd.commandId)) return fail('명령 ID가 올바르지 않습니다.');
  const exists = (id: string) => ctx.participants.some((p) => p.id === id);
  const playing = state.phase === 'playing';
  const question = currentQuestion(state, ctx);
  const timer = timerView(state.timer, ctx.config.timerDefaultMs, now);
  const mode = state.stageId !== null ? stageModeOf(ctx, state.stageId) : null;
  const inEscape = mode === 'escape';
  const inBriefing = playing && state.stagePhase === 'briefing';
  const briefingError = '미션 브리핑 중입니다. 먼저 「게임 시작」을 눌러 주세요.';
  // 단계 사이 로비: 참가자 개별 입장과 운영자의 다음 스테이지 브리핑 시작만 진행 명령으로 받는다.
  // 점수 정정(Undo·조정)과 입장 정정(BOARD·UNBOARD), 게임 종료는 그대로 허용한다.
  const inTransit = playing && state.stagePhase === 'transit';
  if (inTransit && !TRANSIT_ALLOWED.has(cmd.type)) {
    return fail('단계 사이 로비입니다. 참가자가 입구로 들어오는 동안 기다렸다가 다음 스테이지 브리핑을 시작해 주세요.');
  }

  switch (cmd.type) {
    case 'BOARD':
      if (!exists(cmd.participantId)) return fail('등록되지 않은 참가자입니다.');
      if (state.boarded[cmd.participantId]) return fail('이미 탑승한 참가자입니다.');
      if (state.phase === 'finished') return fail('게임이 종료되었습니다.');
      return { ok: true, body: { type: cmd.type, participantId: cmd.participantId } };
    case 'UNBOARD':
      if (!state.boarded[cmd.participantId]) return fail('탑승하지 않은 참가자입니다.');
      return { ok: true, body: { type: cmd.type, participantId: cmd.participantId } };
    case 'START_GAME': {
      if (state.phase !== 'lobby') return fail('이미 시작된 게임입니다.');
      const stageId = nextStageId(ctx, null);
      if (stageId === null) return fail('등록된 문제가 없습니다.');
      const { stageId: _sid, ...entry } = stageEntry(ctx, stageId);
      return { ok: true, body: { type: cmd.type, stageId, ...entry } };
    }
    case 'START_STAGE': {
      if (!playing) return fail('진행 중인 게임이 아닙니다.');
      // 단계 사이 로비에서는 그 로비의 목적지만 (평소 경로). 진행 중에는 복구용 수동 출발
      const expected = inTransit ? state.transitTo : nextStageId(ctx, state.stageId);
      if (expected === null) return fail('다음 스테이지가 없습니다. 게임 종료를 눌러 주세요.');
      if (cmd.stageId !== expected) return fail(`다음 스테이지는 STAGE ${expected}입니다.`);
      const { stageId: _sid, ...entry } = stageEntry(ctx, expected);
      return { ok: true, body: { type: cmd.type, stageId: expected, ...entry } };
    }
    case 'ENTER_STAGE': {
      if (!inTransit || state.transitTo === null) return fail('단계 사이 로비가 아닙니다.');
      if (!exists(cmd.participantId)) return fail('등록되지 않은 참가자입니다.');
      if (state.transitEntered[cmd.participantId]) return fail('이미 다음 스테이지 입구로 들어간 참가자입니다.');
      return { ok: true, body: { type: cmd.type, participantId: cmd.participantId, stageId: state.transitTo } };
    }
    case 'BEGIN_STAGE':
      if (!inBriefing) return fail('브리핑 중인 스테이지가 없습니다.');
      return { ok: true, body: { type: cmd.type } };
    case 'SELECT_QUESTION': {
      if (!playing || state.stageId === null) return fail('진행 중인 게임이 아닙니다.');
      if (!isBoardMode(stageModeOf(ctx, state.stageId))) return fail('이 스테이지는 문제를 순서대로 진행합니다.');
      if (inBriefing) return fail(briefingError);
      const target = ctx.questions.find((q) => q.id === cmd.questionId);
      if (!target) return fail('없는 문제입니다.');
      if (target.stageId !== state.stageId) return fail('현재 스테이지의 문제가 아닙니다.');
      if (state.currentQuestionId === target.id) return fail('이미 선택된 문제입니다.');
      return { ok: true, body: { type: cmd.type, questionId: target.id } };
    }
    case 'REVEAL_HINT':
      if (!playing || !question) return fail('진행 중인 문제가 없습니다.');
      if (mode === 'crossword') return fail('Stage 1에는 디지털 힌트가 없습니다 (연관 회원이 구두로 힌트를 줍니다).');
      if (state.hintsRevealed >= maxHintsFor(question)) return fail('더 공개할 힌트가 없습니다.');
      return { ok: true, body: { type: cmd.type } };
    case 'REVEAL_ANSWER':
      if (!playing || !question) return fail('진행 중인 문제가 없습니다.');
      if (mode === 'crossword') return fail('십자말은 「정답 처리」 또는 「정답만 공개」를 사용해 주세요.');
      if (isAnswerRevealed(state)) return fail('이미 정답을 공개했습니다.');
      return { ok: true, body: { type: cmd.type } };
    case 'SOLVE_CLUE': {
      if (!playing || state.stageId === null || mode !== 'crossword') return fail('십자말 스테이지가 아닙니다.');
      if (inBriefing) return fail(briefingError);
      if (state.stagePhase !== 'playing') return fail('이미 완료된 스테이지입니다.');
      const target = ctx.questions.find((q) => q.id === cmd.questionId);
      if (!target || target.stageId !== state.stageId || target.kind !== 'crossword') return fail('현재 십자말의 낱말이 아닙니다.');
      if (state.currentQuestionId !== target.id) return fail('선택한 낱말만 정답 처리할 수 있습니다. 화면에서 낱말을 다시 선택해 주세요.');
      if (state.revealedQuestionIds.includes(target.id)) return fail('이미 풀린 낱말입니다.');
      let amount = 0;
      if (cmd.participantId !== null) {
        if (typeof cmd.participantId !== 'string' || !exists(cmd.participantId)) return fail('등록되지 않은 참가자입니다.');
        if (!state.boarded[cmd.participantId]) return fail('입장하지 않은 참가자입니다.');
        if (isIneligible(target, cmd.participantId)) return fail('연관 회원 본인은 이 낱말의 점수를 받을 수 없습니다 (구두 힌트만 가능).');
        if (state.grants.some((g) => !g.revoked && g.questionId === target.id)) return fail('이 낱말은 이미 점수를 받은 사람이 있습니다.');
        amount = awardFor(ctx, target);
      }
      // 마지막 낱말도 여기서는 완료하지 않는다 (정답 연출을 먼저 보여 주고, 완료는 COMPLETE_CROSSWORD)
      return { ok: true, body: { type: cmd.type, questionId: target.id, participantId: cmd.participantId, amount } };
    }
    case 'COMPLETE_CROSSWORD': {
      if (!playing || state.stageId === null || mode !== 'crossword') return fail('십자말 스테이지가 아닙니다.');
      if (inBriefing) return fail(briefingError);
      if (state.stagePhase !== 'playing') return fail('이미 완료된 스테이지입니다.');
      const left = stageQuestions(ctx, state.stageId).filter((q) => !state.revealedQuestionIds.includes(q.id)).length;
      if (left > 0) return fail(`아직 풀리지 않은 낱말이 ${left}개 있습니다. 모두 풀린 뒤 완료할 수 있습니다.`);
      const next = nextStageId(ctx, state.stageId);
      return { ok: true, body: { type: cmd.type, clears: stageClear(ctx, state.stageId, next) } };
    }
    case 'HIDE_ANSWER': {
      if (!playing) return fail('진행 중인 게임이 아닙니다.');
      if (state.stagePhase === 'cleared') return fail('완료된 스테이지는 되돌릴 수 없습니다.');
      if (!state.revealedQuestionIds.includes(cmd.questionId)) return fail('공개되지 않은 문제입니다.');
      const target = ctx.questions.find((q) => q.id === cmd.questionId);
      if (!target || target.stageId !== state.stageId) return fail('현재 스테이지의 문제만 되돌릴 수 있습니다.');
      return { ok: true, body: { type: cmd.type, questionId: cmd.questionId } };
    }
    case 'GRANT_EXP': {
      if (cmd.roomAward !== undefined) {
        const scope = roomAwardOptions(state, ctx);
        const request = cmd.roomAward;
        if (!scope || !request || request.roomId !== scope.roomId || !scope.puzzles.some((p) => p.id === request.puzzleId)) return fail('현재 ROOM 2·3의 퍼즐을 선택해 주세요.');
        const { roomId, puzzleId, difficulty } = request;
        if (difficulty !== 'easy' && difficulty !== 'normal' && difficulty !== 'hard') return fail('지급할 점수를 선택해 주세요.');
        const amount = ctx.config.expByDifficulty[difficulty];
        if (!Number.isSafeInteger(amount) || amount <= 0) return fail('지급할 수 없는 점수입니다.');
        if (!exists(cmd.participantId) || !state.boarded[cmd.participantId]) return fail('탑승한 참가자를 선택해 주세요.');
        if (state.grants.some((g) => !g.revoked && g.amount > 0 && g.questionId === puzzleId && g.participantId === cmd.participantId)) return fail('이 퍼즐에서 이미 점수를 받은 참가자입니다.');
        return { ok: true, body: { type: cmd.type, participantId: cmd.participantId, questionId: puzzleId, amount, roomAward: { roomId, puzzleId, difficulty } } };
      }
      if (inEscape) return fail('Stage 3는 협동 스테이지라 개인 점수를 지급하지 않습니다.');
      if (!playing || !question) return fail('진행 중인 문제가 없습니다.');
      if (inBriefing) return fail(briefingError);
      if (!state.boarded[cmd.participantId]) return fail('탑승하지 않은 참가자입니다.');
      if (isIneligible(question, cmd.participantId)) return fail('연관 회원 본인은 이 문제의 점수를 받을 수 없습니다 (구두 힌트만 가능).');
      if (question.kind === 'crossword') {
        // 십자말: 낱말당 정답자 한 명. 보통은 SOLVE_CLUE로 처리하고, 점수 없이 공개한 낱말에 나중에 지급할 때만 쓴다
        if (!state.revealedQuestionIds.includes(question.id)) return fail('십자말은 「정답 처리」로 점수를 주세요.');
        if (state.grants.some((g) => !g.revoked && g.questionId === question.id)) return fail('이 낱말은 이미 점수를 받은 사람이 있습니다.');
      }
      const duplicated = state.grants.some(
        (g) => !g.revoked && g.questionId === question.id && g.participantId === cmd.participantId,
      );
      if (duplicated) return fail('이 문제에서 이미 점수를 받은 참가자입니다.');
      const amount = awardFor(ctx, question);
      return { ok: true, body: { type: cmd.type, participantId: cmd.participantId, questionId: question.id, amount } };
    }
    case 'REVOKE_GRANT': {
      const grant = state.grants.find((g) => g.id === cmd.grantId);
      if (!grant) return fail('지급 기록을 찾을 수 없습니다.');
      if (grant.revoked) return fail('이미 취소된 지급입니다.');
      if ((state.exp[grant.participantId] ?? 0) - grant.amount < 0) return fail('취소하면 점수가 0 미만이 됩니다.');
      return { ok: true, body: { type: cmd.type, grantId: cmd.grantId } };
    }
    case 'ADJUST_EXP':
      if (!exists(cmd.participantId)) return fail('등록되지 않은 참가자입니다.');
      if (!Number.isInteger(cmd.delta) || cmd.delta === 0) return fail('보정값은 0이 아닌 정수여야 합니다.');
      if ((state.exp[cmd.participantId] ?? 0) + cmd.delta < 0) return fail('점수는 0 미만이 될 수 없습니다.');
      return { ok: true, body: { type: cmd.type, participantId: cmd.participantId, delta: cmd.delta } };
    case 'NEXT_QUESTION': {
      if (!playing || state.stageId === null) return fail('진행 중인 게임이 아닙니다.');
      if (inEscape) return fail('Stage 3에서는 단계 진행 버튼을 사용해 주세요.');
      if (inBriefing) return fail(briefingError);
      if (isBoardMode(stageModeOf(ctx, state.stageId))) {
        if (state.currentQuestionId === null) return fail('선택된 문제가 없습니다.');
        return { ok: true, body: { type: cmd.type, toQuestionId: null } };
      }
      if (state.stagePhase === 'cleared') return fail('이미 완료된 스테이지입니다.');
      const list = stageQuestions(ctx, state.stageId);
      const next = list[list.findIndex((q) => q.id === state.currentQuestionId) + 1];
      if (!next) {
        // Stage 2 기억의 도서관: 모든 문제를 마치면(마지막 문제 정답 공개 후) 기억의 문이 열리고 단계 사이 로비로 이동한다 (2026-11-06)
        const meta = ctx.stages.find((s) => s.id === state.stageId);
        if (isLibraryStage(meta) && state.stagePhase === 'playing') {
          if (!isAnswerRevealed(state)) return fail('마지막 문제입니다. 정답을 공개한 뒤 「다음」을 누르면 스테이지가 완료됩니다.');
          const following = nextStageId(ctx, state.stageId);
          return { ok: true, body: { type: cmd.type, toQuestionId: null, clears: stageClear(ctx, state.stageId, following) } };
        }
        return fail('이 스테이지의 마지막 문제입니다. 다음 스테이지로 출발하거나 게임을 종료해 주세요.');
      }
      return { ok: true, body: { type: cmd.type, toQuestionId: next.id } };
    }
    case 'START_TIMER':
      if (!playing) return fail('진행 중인 게임이 아닙니다.');
      if (timer.running) return fail('타이머가 이미 진행 중입니다.');
      if (timer.timeUp) return fail('시간이 끝났습니다. 리셋 후 다시 시작해 주세요.');
      return { ok: true, body: { type: cmd.type, durationMs: timer.durationMs } };
    case 'PAUSE_TIMER':
      if (!playing) return fail('진행 중인 게임이 아닙니다.');
      if (!timer.running) return fail('타이머가 진행 중이 아닙니다.');
      return { ok: true, body: { type: cmd.type } };
    case 'RESET_TIMER': {
      if (!playing) return fail('진행 중인 게임이 아닙니다.');
      const durationMs = cmd.durationMs ?? ctx.config.timerDefaultMs;
      if (!isValidTimerDuration(durationMs)) return fail('타이머 시간이 올바르지 않습니다.');
      return { ok: true, body: { type: cmd.type, durationMs } };
    }
    case 'FINISH_GAME':
      if (!playing) return fail('진행 중인 게임이 아닙니다.');
      return { ok: true, body: { type: cmd.type } };
    case 'ESCAPE_ADVANCE':
    case 'ESCAPE_INVESTIGATE':
    case 'ESCAPE_REVEAL_EVIDENCE':
    case 'ESCAPE_SELECT_PUZZLE':
    case 'ESCAPE_REVEAL_HINT':
    case 'ESCAPE_SUBMIT_ANSWER':
    case 'ESCAPE_REVEAL_SOLUTION':
    case 'ESCAPE_MECH':
    case 'ESCAPE_PHOTO':
    case 'ESCAPE_RANKING':
    case 'ESCAPE_ROOM_HINT':
    case 'ESCAPE_DUO_HINT': {
      if (!playing || !inEscape || !ctx.escape || !state.escape) return fail('Stage 3 진행 중이 아닙니다.');
      const { commandId: _cid, ...escapeCmd } = cmd;
      const r = validateEscapeCommand(state.escape, escapeCmd as EscapeCommand, ctx.escape);
      if (!r.ok) return r;
      // FINAL STAGE 개인 EXP (2026-11-10): 참가자·잔여 EXP 확인은 엔진에서 (EXP는 0 미만이 될 수 없다 — 기존 규칙)
      if (r.body.type === 'ESCAPE_ROOM_HINT') {
        const who = r.body.participantId;
        if (!exists(who)) return fail('등록되지 않은 참가자입니다.');
        if (!state.boarded[who]) return fail('입장하지 않은 참가자입니다.');
        if ((state.exp[who] ?? 0) < r.body.cost) return fail(`점수가 부족합니다 (필요 ${r.body.cost}, 현재 ${state.exp[who] ?? 0}). 점수는 0 미만이 될 수 없습니다.`);
        return r;
      }
      // ROOM 3 추가 힌트 (2026-11-12): 기부자 두 명 모두 등록·입장·잔여 점수 확인 → 둘 다 되면만 기록 (한 명이라도 안 되면 아무도 차감되지 않음)
      if (r.body.type === 'ESCAPE_DUO_HINT') {
        for (const who of r.body.participantIds) {
          const name = ctx.participants.find((p) => p.id === who)?.name ?? who;
          if (!exists(who)) return fail('등록되지 않은 참가자입니다. 운영자는 기부할 수 없습니다.');
          if (!state.boarded[who]) return fail(`${name} 님은 입장하지 않은 참가자입니다.`);
          if ((state.exp[who] ?? 0) < r.body.cost) return fail(`${name} 님의 점수가 부족합니다 (필요 ${r.body.cost}점, 현재 ${state.exp[who] ?? 0}점). 점수는 0 미만이 될 수 없습니다.`);
        }
        return r;
      }
      if (r.body.type === 'ESCAPE_SUBMIT_ANSWER' && cmd.type === 'ESCAPE_SUBMIT_ANSWER' && cmd.participantId !== undefined) {
        const who = cmd.participantId;
        const reward = escapeAnswerReward(ctx.escape, r.body.puzzleId);
        if (reward === null) return fail('이 퍼즐은 개인 점수가 없습니다. 정답자 없이 제출해 주세요.');
        if (typeof who !== 'string' || !exists(who)) return fail('등록되지 않은 참가자입니다.');
        if (!state.boarded[who]) return fail('입장하지 않은 참가자입니다.');
        return { ok: true, body: { ...r.body, participantId: who, amount: r.body.correct ? reward : 0 } };
      }
      return r;
    }
  }
}

/** escape 스테이지로 들어가는 START 이벤트에는 Stage 3 상태 생성 표시를 붙인다 */
function escapeFlag(ctx: GameContext, stageId: StageId): { escape?: true } {
  return stageModeOf(ctx, stageId) === 'escape' ? { escape: true } : {};
}

/** 검증된 이벤트를 상태에 적용 (불변 업데이트) */
export function applyEvent(state: GameState, event: GameEvent): GameState {
  const next: GameState = { ...state, lastSeq: Math.max(state.lastSeq, event.seq) };
  if (event.commandId !== undefined) {
    next.commandIds = { ...state.commandIds, [event.commandId]: { seq: event.seq, type: event.type } };
  }
  const addExp = (id: string, delta: number) => {
    next.exp = { ...next.exp, [id]: (next.exp[id] ?? 0) + delta };
  };
  /** 문제가 바뀌면 힌트를 초기화하고, 타이머는 멈춘 기본 상태로 (자동 시작 없음, D4) */
  const moveTo = (questionId: QuestionId | null) => {
    Object.assign(next, { currentQuestionId: questionId, hintsRevealed: 0, timer: null });
  };
  /** 스테이지 진입: 첫 문제로, 브리핑이 있으면 브리핑부터. 단계 사이 로비는 끝난다 (남은 사람도 함께 진입) */
  const enterStage = (entry: StageEntry) => {
    next.stageId = entry.stageId;
    // 연출용 시각 (이벤트 at → 재생해도 같은 값): 브리핑이 있으면 시작 시각은 「게임 시작」 때 기록
    next.stageEnteredAt = event.at;
    next.stageBegunAt = entry.briefing ? null : event.at;
    moveTo(entry.toQuestionId);
    next.stagePhase = entry.briefing ? 'briefing' : 'playing';
    if (entry.escape) next.escape = createEscapeState();
    next.transitTo = null;
    next.transitEntered = {};
  };
  /**
   * 스테이지 완료 (한 번만 기록). 다음 스테이지가 있으면 (2026-11-14) 모두 바로 다음 스테이지로 들어간다
   * (브리핑이 있으면 브리핑부터 — 공개 화면은 완료 연출 → 블랙아웃 → 도착 연출 순으로 보여 준다).
   * direct가 없는 예전 기록은 예전처럼 단계 사이 로비로 (다음 스테이지는 운영자가 시작). 다음이 없으면 완료 상태.
   */
  const clearStage = (clears: StageClear) => {
    next.clearedStageIds = [...state.clearedStageIds, clears.stageId];
    moveTo(null);
    if (clears.next && clears.direct) {
      enterStage(clears.next);
    } else if (clears.next) {
      next.stagePhase = 'transit';
      next.transitTo = clears.next.stageId;
      next.transitEntered = {};
    } else next.stagePhase = 'cleared';
  };

  switch (event.type) {
    case 'BOARD':
      next.boarded = { ...state.boarded, [event.participantId]: true };
      break;
    case 'UNBOARD':
      next.boarded = { ...state.boarded, [event.participantId]: false };
      break;
    case 'START_GAME':
      next.phase = 'playing';
      enterStage(event);
      break;
    case 'START_STAGE':
      enterStage(event);
      break;
    case 'BEGIN_STAGE':
      next.stagePhase = 'playing';
      next.stageBegunAt = event.at;
      break;
    case 'ENTER_STAGE':
      // 그 사람의 위치만 바뀐다. 처음 로비에 들어오지 않았던 늦은 참가자는 이때 참가자가 된다 (점수 자격 = boarded)
      next.transitEntered = { ...state.transitEntered, [event.participantId]: true };
      next.boarded = { ...state.boarded, [event.participantId]: true };
      break;
    case 'SOLVE_CLUE':
      if (!state.revealedQuestionIds.includes(event.questionId)) {
        next.revealedQuestionIds = [...state.revealedQuestionIds, event.questionId];
      }
      if (event.participantId !== null && event.amount > 0) {
        next.grants = [...state.grants, {
          id: event.seq, questionId: event.questionId, participantId: event.participantId,
          amount: event.amount, revoked: false,
        }];
        addExp(event.participantId, event.amount);
      }
      if (event.clears) clearStage(event.clears); // 예전 로그 호환: 마지막 정답에 완료가 함께 기록된 경우
      break;
    case 'COMPLETE_CROSSWORD':
      clearStage(event.clears); // 숲길 개방 → 완료 연출 → 블랙아웃 → Stage 2 도착
      break;
    case 'SELECT_QUESTION':
      moveTo(event.questionId);
      break;
    case 'NEXT_QUESTION':
      if (event.clears) {
        clearStage(event.clears); // 기억의 문 열림 → 완료 연출 → 블랙아웃 → 다음 스테이지 (마지막 스테이지면 완료 상태)
        break;
      }
      moveTo(event.toQuestionId);
      break;
    case 'REVEAL_HINT':
      next.hintsRevealed = state.hintsRevealed + 1;
      break;
    case 'REVEAL_ANSWER':
      if (state.currentQuestionId !== null && !state.revealedQuestionIds.includes(state.currentQuestionId)) {
        next.revealedQuestionIds = [...state.revealedQuestionIds, state.currentQuestionId];
      }
      break;
    case 'HIDE_ANSWER':
      next.revealedQuestionIds = state.revealedQuestionIds.filter((id) => id !== event.questionId);
      break;
    case 'GRANT_EXP':
      next.grants = [...state.grants, {
        id: event.seq, questionId: event.questionId, participantId: event.participantId,
        amount: event.amount, revoked: false,
      }];
      addExp(event.participantId, event.amount);
      break;
    case 'REVOKE_GRANT': {
      const grant = state.grants.find((g) => g.id === event.grantId);
      if (!grant) break;
      next.grants = state.grants.map((g) => (g.id === event.grantId ? { ...g, revoked: true } : g));
      addExp(grant.participantId, -grant.amount);
      break;
    }
    case 'ADJUST_EXP':
      addExp(event.participantId, event.delta);
      break;
    case 'START_TIMER':
      next.timer = { durationMs: event.durationMs, elapsedMs: state.timer?.elapsedMs ?? 0, runningSince: event.at };
      break;
    case 'PAUSE_TIMER': {
      const t = state.timer;
      if (!t || t.runningSince === null) break;
      next.timer = { ...t, elapsedMs: Math.min(t.durationMs, t.elapsedMs + Math.max(0, event.at - t.runningSince)), runningSince: null };
      break;
    }
    case 'RESET_TIMER':
      next.timer = { durationMs: event.durationMs, elapsedMs: 0, runningSince: null };
      break;
    case 'FINISH_GAME':
      next.phase = 'finished';
      break;
    case 'ESCAPE_ADVANCE':
    case 'ESCAPE_INVESTIGATE':
    case 'ESCAPE_REVEAL_EVIDENCE':
    case 'ESCAPE_SELECT_PUZZLE':
    case 'ESCAPE_REVEAL_HINT':
    case 'ESCAPE_SUBMIT_ANSWER':
    case 'ESCAPE_REVEAL_SOLUTION':
    case 'ESCAPE_MECH':
    case 'ESCAPE_PHOTO':
    case 'ESCAPE_RANKING':
    case 'ESCAPE_ROOM_HINT':
    case 'ESCAPE_DUO_HINT':
      if (state.escape) next.escape = applyEscapeEvent(state.escape, event);
      // FINAL STAGE 개인 EXP: 정답 지급(+)·힌트 차감(−)을 같은 이벤트 안에서 지급 기록으로 남긴다 (취소·Undo는 기존 REVOKE_GRANT)
      if (event.type === 'ESCAPE_ROOM_HINT' && event.cost > 0) {
        next.grants = [...state.grants, { id: event.seq, questionId: `${event.roomId}-hint-${event.hintNo}`, participantId: event.participantId, amount: -event.cost, revoked: false }];
        addExp(event.participantId, -event.cost);
      }
      // ROOM 3 추가 힌트: 두 사람 차감을 지급 기록 두 개로 (id = seq · seq + 0.5 — 다른 이벤트의 seq와 겹치지 않음). 취소·Undo는 기존 REVOKE_GRANT로 한 사람씩
      if (event.type === 'ESCAPE_DUO_HINT' && event.cost > 0) {
        const hintId = `${event.roomId}-${event.circuit}-hint-${event.hintNo}`;
        next.grants = [...next.grants, ...event.participantIds.map((who, k) => ({ id: event.seq + k / 2, questionId: hintId, participantId: who, amount: -event.cost, revoked: false }))];
        for (const who of event.participantIds) addExp(who, -event.cost);
      }
      if (event.type === 'ESCAPE_SUBMIT_ANSWER' && event.participantId && event.amount) {
        next.grants = [...state.grants, { id: event.seq, questionId: event.puzzleId, participantId: event.participantId, amount: event.amount, revoked: false }];
        addExp(event.participantId, event.amount);
      }
      break;
  }
  return next;
}

/** 이벤트에서 seq·at·commandId를 뺀 본문 */
function bodyOf(event: GameEvent): GameEventBody {
  const { seq: _seq, at: _at, commandId: _cid, ...body } = event;
  return body as GameEventBody;
}

/** 이벤트를 원래 명령으로 되돌림 (재생 시 재검증용). 검증 때 계산해 붙인 값은 뺀다. */
function toCommand(event: GameEvent): GameCommand {
  switch (event.type) {
    case 'GRANT_EXP': return { type: 'GRANT_EXP', participantId: event.participantId, ...(event.roomAward ? { roomAward: event.roomAward } : {}) };
    case 'START_GAME': return { type: 'START_GAME' };
    case 'START_STAGE': return { type: 'START_STAGE', stageId: event.stageId };
    case 'NEXT_QUESTION': return { type: 'NEXT_QUESTION' };
    case 'SOLVE_CLUE': return { type: 'SOLVE_CLUE', questionId: event.questionId, participantId: event.participantId };
    case 'COMPLETE_CROSSWORD': return { type: 'COMPLETE_CROSSWORD' };
    case 'START_TIMER': return { type: 'START_TIMER' };
    case 'ENTER_STAGE': return { type: 'ENTER_STAGE', participantId: event.participantId };
    case 'ESCAPE_INVESTIGATE': return { type: 'ESCAPE_INVESTIGATE', objectId: event.objectId };
    case 'ESCAPE_SUBMIT_ANSWER': return { type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: event.puzzleId, answer: event.answer, ...(event.participantId !== undefined ? { participantId: event.participantId } : {}) };
    case 'ESCAPE_ROOM_HINT': return { type: 'ESCAPE_ROOM_HINT', roomId: event.roomId, hintNo: event.hintNo, participantId: event.participantId };
    case 'ESCAPE_DUO_HINT': return { type: 'ESCAPE_DUO_HINT', roomId: event.roomId, circuit: event.circuit, hintNo: event.hintNo, participantIds: event.participantIds };
    case 'ESCAPE_MECH': return { type: 'ESCAPE_MECH', roomId: event.roomId, action: event.action };
    default: return bodyOf(event) as GameCommandBody;
  }
}

/**
 * 기록된 값이 기준인 필드: 지급 금액·타이머 시간·Stage 3 정답 판정은 설정이나 대본이 바뀌어도
 * 과거 기록을 그대로 쓴다. 그 외 필드(문제 ID, 목적지, 스테이지, 공개 단서)는 재계산 결과와 같아야 한다.
 */
const RECORDED_FIELDS = new Set(['amount', 'durationMs', 'correct', 'cost']); // cost: 방 힌트 차감 EXP (설정이 바뀌어도 과거 기록 유지)

/**
 * 키 순서와 무관한 JSON 문자열 (객체 키를 정렬, 배열 순서는 그대로).
 * 이벤트는 Postgres jsonb로 저장되는데 jsonb는 객체 키 순서를 바꿔 돌려준다(키 길이 → 바이트 순).
 * 그냥 JSON.stringify로 비교하면 ESCAPE_MECH의 장치 상태(next)처럼 객체인 계산 필드가 "다르다"고 판정되어
 * 재생에서 버려진다 → 서버 순번이 뒤처져 다음 명령마다 CONFLICT (2026-11-10 실서버 ROOM 2-A 장애).
 */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_k, v: unknown) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const o = v as Record<string, unknown>;
      return Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
    }
    return v;
  });
}

function sameDerivedBody(recomputed: GameEventBody, recorded: GameEventBody): boolean {
  const a = recomputed as Record<string, unknown>;
  const b = recorded as Record<string, unknown>;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  // 배열·객체 값(공개 단서 목록, 장치 상태 등)도 내용으로 비교 (키 순서 무시)
  return [...keys].every((k) => RECORDED_FIELDS.has(k) || canonicalJson(a[k]) === canonicalJson(b[k]));
}

/**
 * 예전 로그 호환 (2026-11-13 전): 마지막 낱말의 SOLVE_CLUE에 완료(clears)가 함께 기록되어 있다.
 * 지금 규칙으로 다시 검증하면 clears가 없으므로, clears를 뺀 본문이 같고 그 정답 뒤에 COMPLETE_CROSSWORD가
 * 같은 clears를 만들 때만 그대로 받아들인다 (이미 진행한 세션을 새로고침해도 같은 상태).
 */
function isLegacyCrosswordClear(state: GameState, event: GameEvent, recomputed: GameEventBody, ctx: GameContext): boolean {
  if (event.type !== 'SOLVE_CLUE' || !event.clears || recomputed.type !== 'SOLVE_CLUE') return false;
  const { clears, ...rest } = bodyOf(event) as Extract<GameEventBody, { type: 'SOLVE_CLUE' }>;
  if (!sameDerivedBody(recomputed, rest)) return false;
  const solved = applyEvent(state, { ...event, clears: undefined });
  const done = validateCommand(solved, { type: 'COMPLETE_CROSSWORD' }, ctx, event.at);
  return done.ok && done.body.type === 'COMPLETE_CROSSWORD' && canonicalJson(withoutDirect(done.body.clears)) === canonicalJson(clears);
}

/** 완료 기록에서 direct만 뺀 것 (예전 형식과 비교용) */
function withoutDirect(clears: StageClear): StageClear {
  const { direct: _d, ...rest } = clears;
  return rest;
}

/**
 * 예전 로그 호환 (2026-11-14 전): 스테이지 완료 기록에 direct가 없다 (그때는 단계 사이 로비로 갔다).
 * 지금 규칙으로 다시 계산한 완료 기록에서 direct만 빼면 같을 때 그대로 받아들인다 → 예전처럼 로비 상태로 복원되고,
 * 뒤이은 개별 입장(ENTER_STAGE)·운영자 시작(START_STAGE)도 그대로 재생된다.
 */
function isLegacyTransitClear(recomputed: GameEventBody, recorded: GameEventBody): boolean {
  const r = recomputed as { clears?: StageClear };
  const o = recorded as { clears?: StageClear };
  if (!r.clears?.direct || !o.clears || o.clears.direct) return false;
  return sameDerivedBody({ ...recomputed, clears: withoutDirect(r.clears) } as GameEventBody, recorded);
}

/**
 * 이벤트 로그 재생. 각 이벤트를 다시 검증해서 손상되거나 규칙에 어긋난 이벤트는 건너뛴다.
 * 같은 commandId가 이미 적용된 이벤트도 건너뛴다(중복 전송 방지).
 * @returns 최종 상태와 실제로 적용된 이벤트 목록
 */
export function replayEvents(events: readonly GameEvent[], ctx: GameContext) {
  let state = createInitialState();
  const applied: GameEvent[] = [];
  for (const event of [...events].sort((a, b) => a.seq - b.seq)) {
    if (event.seq <= state.lastSeq) continue;
    if (event.commandId !== undefined && (!isValidCommandId(event.commandId) || state.commandIds[event.commandId])) continue;
    const check = validateCommand(state, toCommand(event), ctx, event.at);
    if (!check.ok || !(sameDerivedBody(check.body, bodyOf(event)) || isLegacyTransitClear(check.body, bodyOf(event)) || isLegacyCrosswordClear(state, event, check.body, ctx))) continue;
    state = applyEvent(state, event);
    applied.push(event);
  }
  return { state, events: applied };
}

export interface GameEngine {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
  dispatch(cmd: GameCommand, now?: number): CommandResult;
}

/**
 * 상태 + 이벤트 로그를 함께 관리하는 엔진.
 * @param initialEvents 저장소에서 불러온 로그 (복구용)
 */
export function createGameEngine(ctx: GameContext, initialEvents: readonly GameEvent[] = []): GameEngine {
  const replayed = replayEvents(initialEvents, ctx);
  let state = replayed.state;
  let events: GameEvent[] = replayed.events;

  return {
    get state() { return state; },
    get events() { return events; },
    dispatch(cmd, now = Date.now()) {
      // 이미 처리한 commandId면 기록하지 않고 원래 결과를 돌려준다 (재전송 대비)
      if (cmd.commandId !== undefined && isValidCommandId(cmd.commandId)) {
        const seen = state.commandIds[cmd.commandId];
        if (seen) {
          if (seen.type !== cmd.type) return { ok: false, error: '이미 다른 명령에 사용된 명령 ID입니다.' };
          const original = events.find((e) => e.seq === seen.seq);
          if (original) return { ok: true, event: original, duplicate: true };
        }
      }
      const check = validateCommand(state, cmd, ctx, now);
      if (!check.ok) return check;
      const event = {
        ...check.body,
        seq: state.lastSeq + 1,
        at: now,
        ...(cmd.commandId !== undefined ? { commandId: cmd.commandId } : {}),
      } as GameEvent;
      state = applyEvent(state, event);
      events = [...events, event];
      return { ok: true, event };
    },
  };
}
