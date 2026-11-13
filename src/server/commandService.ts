/**
 * 서버 측 게임 명령 처리 (O3). Supabase Edge Function `game-command`에서 실행된다.
 *
 * 흐름: 운영자 확인 → 요청 형식 검사 → 세션 콘텐츠·이벤트 로그 읽기 → 기존 엔진으로 검증·적용
 *       → 이벤트 + 공개 상태(PublicView)를 한 트랜잭션으로 저장 (append_game_event)
 *
 * - 게임 규칙은 src/game/engine.ts 하나뿐이다. 서버는 같은 엔진을 실행할 뿐 규칙을 따로 두지 않는다.
 * - commandId 필수: 같은 commandId는 엔진이 중복으로 판단해 원래 결과를 돌려준다 (재전송 안전).
 * - seq·commandId 유일 제약 충돌(동시 쓰기)은 로그를 다시 읽고 재시도한다.
 * - DB 접근은 GameRepository 뒤에 숨겨서 이 파일은 Supabase 없이 테스트할 수 있다.
 */
import { createGameEngine, createInitialState } from '../game/engine';
import { type PublicView, toPublicView } from '../game/publicView';
import type { GameCommand, GameCommandBody, GameContext, GameEvent } from '../game/types';

export interface AppendInput {
  sessionId: string;
  event: GameEvent;
  actor: string | null; // 운영자 사용자 ID, 참가자 QR 탑승은 null
  view: PublicView;
}

export interface GameRepository {
  loadContent(sessionId: string): Promise<GameContext | null>;
  loadEvents(sessionId: string): Promise<GameEvent[]>;
  /** 'conflict' = seq 또는 commandId 유일 제약 위반 (다른 요청이 먼저 기록함) */
  appendEvent(input: AppendInput): Promise<'ok' | 'conflict'>;
  resetSession(sessionId: string, view: PublicView): Promise<void>;
  /** 참가자의 활성 기기 연결을 해제 (운영자 정정용). 해제한 기기 수 */
  revokeDevices(sessionId: string, participantId: string): Promise<number>;
}

export type ServiceBody =
  | { ok: true; seq: number; duplicate: boolean; event?: GameEvent; releasedDevices?: number }
  | {
    ok: false;
    code: 'UNAUTHENTICATED' | 'FORBIDDEN' | 'BAD_REQUEST' | 'NOT_FOUND' | 'REJECTED' | 'CONFLICT' | 'INTERNAL';
    error: string;
    stage?: string; // INTERNAL일 때: 실패한 단계 (예: isOperator)
    dbCode?: string | null; // INTERNAL일 때: SQLSTATE/PostgREST 코드 (예: 42501)
  };

export interface ServiceResponse {
  status: number;
  body: ServiceBody;
}

/** 서버가 받는 명령 종류 (엔진의 명령 목록과 컴파일 시점에 일치하도록 검사) */
const COMMAND_TYPES = [
  'BOARD', 'UNBOARD', 'START_GAME', 'START_STAGE', 'SELECT_QUESTION', 'REVEAL_HINT', 'REVEAL_ANSWER', 'HIDE_ANSWER',
  'BEGIN_STAGE', 'SOLVE_CLUE', 'COMPLETE_CROSSWORD', 'GRANT_EXP', 'REVOKE_GRANT', 'ADJUST_EXP', 'NEXT_QUESTION', 'START_TIMER', 'PAUSE_TIMER', 'RESET_TIMER', 'FINISH_GAME',
  'ESCAPE_ADVANCE', 'ESCAPE_INVESTIGATE', 'ESCAPE_REVEAL_EVIDENCE', 'ESCAPE_SELECT_PUZZLE', 'ESCAPE_REVEAL_HINT',
  'ESCAPE_SUBMIT_ANSWER', 'ESCAPE_REVEAL_SOLUTION', 'ESCAPE_MECH', 'ESCAPE_PHOTO', 'ESCAPE_RANKING', 'ESCAPE_ROOM_HINT', 'ESCAPE_DUO_HINT',
] as const satisfies readonly GameCommandBody['type'][];
// ENTER_STAGE(단계 사이 로비 개별 입장)는 참가자 본인 기기만 participant-join으로 기록한다 → 운영자 명령에서 제외 (2026-11-06: 운영자 입장 처리·취소 기능 없음)
type ParticipantOnlyCommandType = 'ENTER_STAGE';
type MissingCommandType = Exclude<GameCommandBody['type'], (typeof COMMAND_TYPES)[number] | ParticipantOnlyCommandType>;
// 엔진에 명령이 추가됐는데 위 목록에 없으면 여기서 타입 오류가 난다
const _allCommandsListed: MissingCommandType extends never ? true : never = true;
void _allCommandsListed;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_ATTEMPTS = 3;

const fail = (status: number, code: Exclude<Extract<ServiceBody, { ok: false }>['code'], 'INTERNAL'>, error: string): ServiceResponse =>
  ({ status, body: { ok: false, code, error } });

type ParsedRequest =
  | { kind: 'command'; sessionId: string; command: GameCommand }
  | { kind: 'reset'; sessionId: string }
  | { kind: 'release'; sessionId: string; participantId: string; commandId: string };

/** 요청 형식만 검사한다. 명령 내용의 규칙 검사는 엔진이 한다 */
function parsePayload(payload: unknown): ParsedRequest | string {
  if (typeof payload !== 'object' || payload === null) return '요청 형식이 올바르지 않습니다.';
  const p = payload as Record<string, unknown>;
  if (typeof p.sessionId !== 'string' || !UUID.test(p.sessionId)) return '세션 ID가 올바르지 않습니다.';
  if (p.action === 'reset') return { kind: 'reset', sessionId: p.sessionId };
  if (p.action === 'release') {
    // 운영자 정정: 잘못 연결된 참가자 기기를 해제하고 하차 처리
    if (typeof p.participantId !== 'string' || !p.participantId) return '참가자 ID가 필요합니다.';
    if (typeof p.commandId !== 'string' || p.commandId.trim() === '' || p.commandId.length > 100) return '명령 ID(commandId)가 필요합니다.';
    return { kind: 'release', sessionId: p.sessionId, participantId: p.participantId, commandId: p.commandId };
  }
  if (p.action !== undefined && p.action !== 'command') return '알 수 없는 요청입니다.';
  const c = p.command;
  if (typeof c !== 'object' || c === null) return '명령이 없습니다.';
  const command = c as Record<string, unknown>;
  if (!(COMMAND_TYPES as readonly unknown[]).includes(command.type)) return '알 수 없는 명령입니다.';
  if (typeof command.commandId !== 'string' || command.commandId.trim() === '' || command.commandId.length > 100) {
    return '명령 ID(commandId)가 필요합니다.';
  }
  return { kind: 'command', sessionId: p.sessionId, command: command as unknown as GameCommand };
}

export interface CommandRequestContext {
  userId: string | null; // 검증된 로그인 사용자 (없으면 null)
  isOperator: boolean; // operators 테이블 등록 여부
  payload: unknown;
  now: number; // 서버 시각 (이벤트 at)
}

export async function handleGameCommand(req: CommandRequestContext, repo: GameRepository): Promise<ServiceResponse> {
  if (!req.userId) return fail(401, 'UNAUTHENTICATED', '운영자 로그인이 필요합니다.');
  if (!req.isOperator) return fail(403, 'FORBIDDEN', '운영자 권한이 없습니다.');
  const parsed = parsePayload(req.payload);
  if (typeof parsed === 'string') return fail(400, 'BAD_REQUEST', parsed);

  const content = await repo.loadContent(parsed.sessionId);
  if (!content) return fail(404, 'NOT_FOUND', '세션을 찾을 수 없습니다.');

  if (parsed.kind === 'reset') {
    await repo.resetSession(parsed.sessionId, toPublicView(createInitialState(), content));
    return { status: 200, body: { ok: true, seq: 0, duplicate: false } };
  }

  if (parsed.kind === 'release') {
    if (!content.participants.some((x) => x.id === parsed.participantId)) return fail(404, 'NOT_FOUND', '명단에 없는 참가자입니다.');
    const released = await repo.revokeDevices(parsed.sessionId, parsed.participantId);
    // 탑승 상태였다면 기존 엔진의 UNBOARD로 하차 (같은 commandId 재전송은 한 번만 적용)
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const engine = createGameEngine(content, await repo.loadEvents(parsed.sessionId));
      if (!engine.state.boarded[parsed.participantId] && !engine.state.commandIds[parsed.commandId]) {
        return { status: 200, body: { ok: true, seq: engine.state.lastSeq, duplicate: false, releasedDevices: released } };
      }
      const result = engine.dispatch({ type: 'UNBOARD', participantId: parsed.participantId, commandId: parsed.commandId }, req.now);
      if (!result.ok) return fail(422, 'REJECTED', result.error);
      if (result.duplicate) return { status: 200, body: { ok: true, seq: result.event.seq, duplicate: true, event: result.event, releasedDevices: released } };
      const stored = await repo.appendEvent({ sessionId: parsed.sessionId, event: result.event, actor: req.userId, view: toPublicView(engine.state, content) });
      if (stored === 'ok') return { status: 200, body: { ok: true, seq: result.event.seq, duplicate: false, event: result.event, releasedDevices: released } };
    }
    return fail(409, 'CONFLICT', '다른 명령과 동시에 처리되어 저장하지 못했습니다. 다시 시도해 주세요.');
  }

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const engine = createGameEngine(content, await repo.loadEvents(parsed.sessionId));
    const result = engine.dispatch(parsed.command, req.now);
    if (!result.ok) return fail(422, 'REJECTED', result.error);
    if (result.duplicate) {
      return { status: 200, body: { ok: true, seq: result.event.seq, duplicate: true, event: result.event } };
    }
    const stored = await repo.appendEvent({
      sessionId: parsed.sessionId,
      event: result.event,
      actor: req.userId,
      view: toPublicView(engine.state, content),
    });
    if (stored === 'ok') return { status: 200, body: { ok: true, seq: result.event.seq, duplicate: false, event: result.event } };
    // 충돌: 다른 요청이 먼저 기록함 → 최신 로그로 다시 검증 (같은 commandId면 다음 시도에서 duplicate로 끝남)
  }
  return fail(409, 'CONFLICT', '다른 명령과 동시에 처리되어 저장하지 못했습니다. 다시 시도해 주세요.');
}
