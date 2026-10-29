/**
 * 게임 규칙 엔진 (순수 로직, 화면/네트워크와 무관).
 *
 * 흐름: 진행자 명령(GameCommand)
 *   → validateCommand: 현재 상태에서 허용되는지 검사 + 이벤트로 변환(지급 금액 고정)
 *   → applyEvent: 상태를 새로 계산(불변 업데이트)
 *   → 이벤트 로그에 추가 (저장·동기화·Undo·새로고침 복구의 원본)
 *
 * 상태를 직접 수정하지 않고 이벤트를 쌓기 때문에
 * 같은 로그를 다시 재생(replay)하면 언제나 같은 상태가 나온다.
 */
import { maxNameHints } from './mask';
import type {
  CommandResult, GameCommand, GameContext, GameEvent, GameEventBody, GameState, Question,
} from './types';

export function createInitialState(): GameState {
  return {
    phase: 'lobby',
    questionIndex: -1,
    answerRevealed: false,
    hintsRevealed: 0,
    boarded: {},
    exp: {},
    grants: [],
    lastSeq: 0,
  };
}

/** 문제별 최대 힌트 수. 이름 문제는 마스킹 규칙에서, 그 외는 hints 배열 길이 */
export function maxHintsFor(question: Question): number {
  if (question.kind === 'name') return maxNameHints(question.answer, question.id);
  return question.hints?.length ?? 0;
}

export function currentQuestion(state: GameState, ctx: GameContext): Question | null {
  return ctx.questions[state.questionIndex] ?? null;
}

type Validation = { ok: true; body: GameEventBody } | { ok: false; error: string };

/**
 * 명령이 현재 상태에서 유효한지 검사하고, 기록할 이벤트 본문을 만든다.
 * 진행자 권한 검증(누가 보냈는가)은 이 함수 밖(서버 RLS 등)의 책임이고,
 * 여기서는 "게임 규칙상 가능한가"만 판단한다.
 */
export function validateCommand(state: GameState, cmd: GameCommand, ctx: GameContext): Validation {
  const fail = (error: string): Validation => ({ ok: false, error });
  const exists = (id: string) => ctx.participants.some((p) => p.id === id);
  const playing = state.phase === 'playing';
  const question = currentQuestion(state, ctx);

  switch (cmd.type) {
    case 'BOARD':
      if (!exists(cmd.participantId)) return fail('등록되지 않은 참가자입니다.');
      if (state.boarded[cmd.participantId]) return fail('이미 탑승한 참가자입니다.');
      if (state.phase === 'finished') return fail('게임이 종료되었습니다.');
      return { ok: true, body: cmd };
    case 'UNBOARD':
      if (!state.boarded[cmd.participantId]) return fail('탑승하지 않은 참가자입니다.');
      return { ok: true, body: cmd };
    case 'START_GAME':
      if (state.phase !== 'lobby') return fail('이미 시작된 게임입니다.');
      if (ctx.questions.length === 0) return fail('등록된 문제가 없습니다.');
      return { ok: true, body: cmd };
    case 'REVEAL_HINT':
      if (!playing || !question) return fail('진행 중인 문제가 없습니다.');
      if (state.hintsRevealed >= maxHintsFor(question)) return fail('더 공개할 힌트가 없습니다.');
      return { ok: true, body: cmd };
    case 'REVEAL_ANSWER':
      if (!playing || !question) return fail('진행 중인 문제가 없습니다.');
      if (state.answerRevealed) return fail('이미 정답을 공개했습니다.');
      return { ok: true, body: cmd };
    case 'GRANT_EXP': {
      if (!playing || !question) return fail('진행 중인 문제가 없습니다.');
      if (!state.boarded[cmd.participantId]) return fail('탑승하지 않은 참가자입니다.');
      const duplicated = state.grants.some(
        (g) => !g.revoked && g.questionId === question.id && g.participantId === cmd.participantId,
      );
      if (duplicated) return fail('이 문제에서 이미 EXP를 받은 참가자입니다.');
      const amount = ctx.config.expByDifficulty[question.difficulty];
      return { ok: true, body: { ...cmd, questionId: question.id, amount } };
    }
    case 'REVOKE_GRANT': {
      const grant = state.grants.find((g) => g.id === cmd.grantId);
      if (!grant) return fail('지급 기록을 찾을 수 없습니다.');
      if (grant.revoked) return fail('이미 취소된 지급입니다.');
      if ((state.exp[grant.participantId] ?? 0) - grant.amount < 0) return fail('취소하면 EXP가 0 미만이 됩니다.');
      return { ok: true, body: cmd };
    }
    case 'ADJUST_EXP':
      if (!exists(cmd.participantId)) return fail('등록되지 않은 참가자입니다.');
      if (!Number.isInteger(cmd.delta) || cmd.delta === 0) return fail('보정값은 0이 아닌 정수여야 합니다.');
      if ((state.exp[cmd.participantId] ?? 0) + cmd.delta < 0) return fail('EXP는 0 미만이 될 수 없습니다.');
      return { ok: true, body: cmd };
    case 'NEXT_QUESTION':
      if (!playing) return fail('진행 중인 게임이 아닙니다.');
      if (state.questionIndex >= ctx.questions.length - 1) return fail('마지막 문제입니다. 게임 종료를 눌러 주세요.');
      return { ok: true, body: cmd };
    case 'FINISH_GAME':
      if (!playing) return fail('진행 중인 게임이 아닙니다.');
      return { ok: true, body: cmd };
  }
}

/** 검증된 이벤트를 상태에 적용 (불변 업데이트) */
export function applyEvent(state: GameState, event: GameEvent): GameState {
  const next: GameState = { ...state, lastSeq: Math.max(state.lastSeq, event.seq) };
  const addExp = (id: string, delta: number) => {
    next.exp = { ...next.exp, [id]: (next.exp[id] ?? 0) + delta };
  };

  switch (event.type) {
    case 'BOARD':
      next.boarded = { ...state.boarded, [event.participantId]: true };
      break;
    case 'UNBOARD':
      next.boarded = { ...state.boarded, [event.participantId]: false };
      break;
    case 'START_GAME':
      Object.assign(next, { phase: 'playing', questionIndex: 0, answerRevealed: false, hintsRevealed: 0 });
      break;
    case 'REVEAL_HINT':
      next.hintsRevealed = state.hintsRevealed + 1;
      break;
    case 'REVEAL_ANSWER':
      next.answerRevealed = true;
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
    case 'NEXT_QUESTION':
      Object.assign(next, { questionIndex: state.questionIndex + 1, answerRevealed: false, hintsRevealed: 0 });
      break;
    case 'FINISH_GAME':
      next.phase = 'finished';
      break;
  }
  return next;
}

/** 이벤트 본문에서 명령 부분만 추출 (재생 시 재검증용) */
function toCommand(event: GameEvent): GameCommand {
  if (event.type === 'GRANT_EXP') return { type: 'GRANT_EXP', participantId: event.participantId };
  const { seq: _seq, at: _at, ...body } = event;
  return body as GameCommand;
}

/**
 * 이벤트 로그 재생. 각 이벤트를 다시 검증해서 손상되거나 규칙에 어긋난 이벤트는 건너뛴다.
 * @returns 최종 상태와 실제로 적용된 이벤트 목록
 */
export function replayEvents(events: readonly GameEvent[], ctx: GameContext) {
  let state = createInitialState();
  const applied: GameEvent[] = [];
  for (const event of [...events].sort((a, b) => a.seq - b.seq)) {
    if (event.seq <= state.lastSeq) continue;
    const check = validateCommand(state, toCommand(event), ctx);
    if (!check.ok) continue;
    // 지급 이벤트는 기록된 금액/문제를 그대로 사용 (설정이 바뀌어도 과거 지급은 불변)
    if (event.type === 'GRANT_EXP' && check.body.type === 'GRANT_EXP' && check.body.questionId !== event.questionId) continue;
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
      const check = validateCommand(state, cmd, ctx);
      if (!check.ok) return check;
      const event = { ...check.body, seq: state.lastSeq + 1, at: now } as GameEvent;
      state = applyEvent(state, event);
      events = [...events, event];
      return { ok: true, event };
    },
  };
}
