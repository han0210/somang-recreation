/**
 * 서버 명령 처리 테스트 (O3). 저장소는 메모리 구현으로 대체한다.
 * TC-071 운영자 전용 / TC-072 비인가 거부 / TC-076 중복 명령 / TC-077 지급·Undo / 동시 쓰기 충돌 재시도
 */
import { describe, expect, it } from 'vitest';
import { ctx } from '../game/testFixtures';
import type { PublicView } from '../game/publicView';
import type { GameContext, GameEvent } from '../game/types';
import { type AppendInput, type GameRepository, handleGameCommand } from './commandService';

const SESSION = '11111111-1111-4111-8111-111111111111';

/** 메모리 저장소: seq·commandId 유일 제약을 DB처럼 흉내 낸다 */
function memoryRepo(content: GameContext | null = ctx) {
  const events: GameEvent[] = [];
  const views: { seq: number; view: PublicView }[] = [];
  let resets = 0;
  let injectConflicts = 0; // 다른 운영자가 먼저 쓴 상황 흉내
  const repo: GameRepository = {
    loadContent: async () => content,
    loadEvents: async () => [...events],
    async appendEvent({ event, view }: AppendInput) {
      if (injectConflicts > 0) { injectConflicts--; return 'conflict'; }
      if (events.some((e) => e.seq === event.seq || (event.commandId && e.commandId === event.commandId))) return 'conflict';
      events.push(event);
      views.push({ seq: event.seq, view });
      return 'ok';
    },
    async resetSession(_id, view) {
      events.length = 0;
      views.push({ seq: 0, view });
      resets++;
    },
    async revokeDevices(_id, participantId) {
      const before = devices.size;
      devices.delete(participantId);
      return before - devices.size;
    },
  };
  const devices = new Set<string>();
  return { repo, events, views, devices, conflict: (n: number) => { injectConflicts = n; }, resets: () => resets };
}

const operator = { userId: 'op-1', isOperator: true };
const cmd = (command: Record<string, unknown>, commandId: string = crypto.randomUUID()) =>
  ({ sessionId: SESSION, command: { ...command, commandId } });

describe('권한 (TC-071, TC-072)', () => {
  it('로그인하지 않은 요청은 401', async () => {
    const { repo, events } = memoryRepo();
    const r = await handleGameCommand({ userId: null, isOperator: false, payload: cmd({ type: 'START_GAME' }), now: 1 }, repo);
    expect(r.status).toBe(401);
    expect(events).toHaveLength(0);
  });
  it('운영자가 아닌 로그인 사용자(참가자 등)는 403', async () => {
    const { repo, events } = memoryRepo();
    const r = await handleGameCommand({ userId: 'u-2', isOperator: false, payload: cmd({ type: 'START_GAME' }), now: 1 }, repo);
    expect(r.status).toBe(403);
    expect(events).toHaveLength(0);
  });
  it('운영자가 아니면 초기화(reset)도 403', async () => {
    const { repo, resets } = memoryRepo();
    const r = await handleGameCommand({ userId: 'u-2', isOperator: false, payload: { sessionId: SESSION, action: 'reset' }, now: 1 }, repo);
    expect(r.status).toBe(403);
    expect(resets()).toBe(0);
  });
});

describe('요청 형식', () => {
  it.each([
    ['payload 없음', null],
    ['세션 ID 형식 오류', { sessionId: 'x', command: { type: 'START_GAME', commandId: 'a' } }],
    ['commandId 없음', { sessionId: SESSION, command: { type: 'START_GAME' } }],
    ['알 수 없는 명령', { sessionId: SESSION, command: { type: 'DROP_TABLE', commandId: 'a' } }],
    ['명령이 객체가 아님', { sessionId: SESSION, command: 'START_GAME' }],
  ])('%s → 400', async (_label, payload) => {
    const { repo } = memoryRepo();
    expect((await handleGameCommand({ ...operator, payload, now: 1 }, repo)).status).toBe(400);
  });
  it('세션 콘텐츠가 없으면 404', async () => {
    const { repo } = memoryRepo(null);
    expect((await handleGameCommand({ ...operator, payload: cmd({ type: 'START_GAME' }), now: 1 }, repo)).status).toBe(404);
  });
});

describe('명령 처리', () => {
  it('유효한 명령은 기록되고 공개 상태가 함께 발행된다 (서버 시각·행위자 기록)', async () => {
    const { repo, events, views } = memoryRepo();
    const r = await handleGameCommand({ ...operator, payload: cmd({ type: 'BOARD', participantId: 'p1' }, 'c1'), now: 1000 }, repo);
    expect(r).toMatchObject({ status: 200, body: { ok: true, seq: 1, duplicate: false } });
    expect(events[0]).toMatchObject({ type: 'BOARD', seq: 1, at: 1000, commandId: 'c1' });
    expect(views[0]!.view.participants.find((p) => p.id === 'p1')?.boarded).toBe(true);
  });
  it('규칙 위반은 422, 아무것도 기록하지 않는다', async () => {
    const { repo, events } = memoryRepo();
    const r = await handleGameCommand({ ...operator, payload: cmd({ type: 'GRANT_EXP', participantId: 'p1' }), now: 1 }, repo);
    expect(r.status).toBe(422);
    expect(r.body).toMatchObject({ ok: false, code: 'REJECTED' });
    expect(events).toHaveLength(0);
  });
  it('같은 commandId 재전송은 한 번만 적용하고 원래 결과를 돌려준다 (TC-076)', async () => {
    const { repo, events } = memoryRepo();
    await handleGameCommand({ ...operator, payload: cmd({ type: 'BOARD', participantId: 'p1' }), now: 1 }, repo);
    await handleGameCommand({ ...operator, payload: cmd({ type: 'START_GAME' }), now: 2 }, repo);
    const first = await handleGameCommand({ ...operator, payload: cmd({ type: 'GRANT_EXP', participantId: 'p1' }, 'g1'), now: 3 }, repo);
    const again = await handleGameCommand({ ...operator, payload: cmd({ type: 'GRANT_EXP', participantId: 'p1' }, 'g1'), now: 4 }, repo);
    expect(first.body).toMatchObject({ ok: true, seq: 3, duplicate: false });
    expect(again.body).toMatchObject({ ok: true, seq: 3, duplicate: true });
    expect(events.filter((e) => e.type === 'GRANT_EXP')).toHaveLength(1);
  });
  it('지급과 Undo가 서버에서도 엔진 규칙대로 동작한다 (TC-077)', async () => {
    const { repo, views } = memoryRepo();
    for (const c of [{ type: 'BOARD', participantId: 'p1' }, { type: 'START_GAME' }, { type: 'GRANT_EXP', participantId: 'p1' }]) {
      await handleGameCommand({ ...operator, payload: cmd(c), now: 1 }, repo);
    }
    expect(views.at(-1)!.view.participants.find((p) => p.id === 'p1')?.points).toBe(50);
    const undo = await handleGameCommand({ ...operator, payload: cmd({ type: 'REVOKE_GRANT', grantId: 3 }), now: 2 }, repo);
    expect(undo.status).toBe(200);
    expect(views.at(-1)!.view.participants.find((p) => p.id === 'p1')?.points).toBe(0);
  });
  it('동시 쓰기 충돌이면 다시 읽고 재시도한다', async () => {
    const { repo, events, conflict } = memoryRepo();
    conflict(2);
    const r = await handleGameCommand({ ...operator, payload: cmd({ type: 'BOARD', participantId: 'p1' }), now: 1 }, repo);
    expect(r.status).toBe(200);
    expect(events).toHaveLength(1);
  });
  it('충돌이 계속되면 409', async () => {
    const { repo, conflict } = memoryRepo();
    conflict(10);
    const r = await handleGameCommand({ ...operator, payload: cmd({ type: 'BOARD', participantId: 'p1' }), now: 1 }, repo);
    expect(r.status).toBe(409);
  });
  it('발행되는 공개 상태에는 공개 전 정답이 없다', async () => {
    const { repo, views } = memoryRepo();
    for (const c of [{ type: 'BOARD', participantId: 'p1' }, { type: 'START_GAME' }]) {
      await handleGameCommand({ ...operator, payload: cmd(c), now: 1 }, repo);
    }
    expect(JSON.stringify(views)).not.toContain('최은혜');
    await handleGameCommand({ ...operator, payload: cmd({ type: 'REVEAL_ANSWER' }), now: 2 }, repo);
    expect(views.at(-1)!.view.answer).toBe('최은혜');
  });
  it('운영자 정정(release): 기기 연결 해제 + 하차, 재전송은 한 번만', async () => {
    const { repo, events, views, devices } = memoryRepo();
    await handleGameCommand({ ...operator, payload: cmd({ type: 'BOARD', participantId: 'p2' }), now: 1 }, repo);
    devices.add('p2');
    const payload = { sessionId: SESSION, action: 'release', participantId: 'p2', commandId: 'rel-1' };
    const r = await handleGameCommand({ ...operator, payload, now: 2 }, repo);
    expect(r).toMatchObject({ status: 200, body: { ok: true, releasedDevices: 1, duplicate: false } });
    expect(devices.has('p2')).toBe(false);
    expect(events.at(-1)).toMatchObject({ type: 'UNBOARD', participantId: 'p2' });
    expect(views.at(-1)!.view.participants.find((p) => p.id === 'p2')?.boarded).toBe(false);
    const again = await handleGameCommand({ ...operator, payload, now: 3 }, repo);
    expect(again.body).toMatchObject({ ok: true, duplicate: true });
    expect(events.filter((e) => e.type === 'UNBOARD')).toHaveLength(1);
  });
  it('release: 운영자만 가능, 없는 참가자는 404, commandId 필요', async () => {
    const { repo } = memoryRepo();
    const payload = { sessionId: SESSION, action: 'release', participantId: 'p1', commandId: 'r' };
    expect((await handleGameCommand({ userId: 'u-2', isOperator: false, payload, now: 1 }, repo)).status).toBe(403);
    expect((await handleGameCommand({ userId: null, isOperator: false, payload, now: 1 }, repo)).status).toBe(401);
    expect((await handleGameCommand({ ...operator, payload: { ...payload, participantId: 'nobody' }, now: 1 }, repo)).status).toBe(404);
    expect((await handleGameCommand({ ...operator, payload: { ...payload, commandId: undefined }, now: 1 }, repo)).status).toBe(400);
  });
  it('초기화: 이벤트를 지우고 초기 공개 상태를 발행', async () => {
    const { repo, events, views, resets } = memoryRepo();
    await handleGameCommand({ ...operator, payload: cmd({ type: 'BOARD', participantId: 'p1' }), now: 1 }, repo);
    const r = await handleGameCommand({ ...operator, payload: { sessionId: SESSION, action: 'reset' }, now: 2 }, repo);
    expect(r.status).toBe(200);
    expect(resets()).toBe(1);
    expect(events).toHaveLength(0);
    expect(views.at(-1)).toMatchObject({ seq: 0, view: { phase: 'lobby' } });
  });
});
