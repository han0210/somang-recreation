/**
 * 스테이지 사이 전환의 서버 권한.
 * - 지금 흐름 (2026-11-14): 스테이지 완료 기록 하나로 바로 다음 스테이지 → 휴대폰은 입구 입장 없이 대기, 늦게 온 사람은 그 스테이지에 바로 참가(BOARD).
 * - 예전 세션 (2026-11-06~11-13 기록, 완료 → 단계 사이 로비): 참가자 기기는 자기 입장(ENTER_STAGE / BOARD)만 기록할 수 있고,
 *   공유 진행(다음 스테이지 시작)은 운영자 명령(game-command)으로만 바뀐다. 아래 「예전 세션」 테스트가 그 복원을 지킨다.
 */
import { describe, expect, it } from 'vitest';
import { officialContent } from '../data/officialRoster';
import { createGameEngine } from '../game/engine';
import { participantLocation, toPublicView } from '../game/publicView';
import type { GameCommand, GameContext, GameEvent, StageClear } from '../game/types';
import { BOARDING_DOOR_X as PORTAL_X, TRANSIT_PORTAL_X } from '../lobby/geometry'; // 처음 로비 탑승 자리 = 객차 문
import { type AppendInput, type GameRepository, handleGameCommand } from './commandService';
import { handleParticipantJoin } from './participantJoin';
import { memoryJoinRepo } from './testing/memoryJoinRepo';

const SESSION = '11111111-1111-4111-8111-111111111111';
const content = (): GameContext => officialContent();
const name = (c: GameContext, id: string) => c.participants.find((p) => p.id === id)!.name;

/** 공식 명단: b01·s01 입장 → 시작 → Stage 2 (복구 경로) → 모든 문제 공개 → 완료 (지금 흐름: 바로 Stage 3) */
function clearedEvents(c: GameContext): GameEvent[] {
  const e = createGameEngine(c);
  const run = (cmd: GameCommand) => { const r = e.dispatch(cmd, 1); if (!r.ok) throw new Error(r.error); };
  run({ type: 'BOARD', participantId: 'b01' });
  run({ type: 'BOARD', participantId: 's01' });
  run({ type: 'START_GAME' });
  run({ type: 'START_STAGE', stageId: 2 });
  run({ type: 'BEGIN_STAGE' });
  const n = c.questions.filter((q) => q.stageId === 2).length;
  for (let i = 0; i < n; i++) {
    run({ type: 'REVEAL_ANSWER' });
    if (i === 0) run({ type: 'GRANT_EXP', participantId: 'b01' });
    run({ type: 'NEXT_QUESTION' });
  }
  expect(e.state.stageId).toBe(3);
  return [...e.events];
}

/** 예전 세션 기록 (2026-11-14 전): 같은 진행이지만 완료 기록에 direct가 없다 → 단계 사이 로비로 복원 */
function transitEvents(c: GameContext): GameEvent[] {
  const events = clearedEvents(c).map((x) => {
    const cl = (x as { clears?: StageClear }).clears;
    if (!cl?.direct) return x;
    const { direct: _d, ...rest } = cl;
    return { ...x, clears: rest } as GameEvent;
  });
  expect(createGameEngine(c, events).state.stagePhase).toBe('transit');
  return events;
}

async function setup() {
  const c = content();
  const m = memoryJoinRepo(c);
  m.events.push(...transitEvents(c));
  const call = (payload: Record<string, unknown>) => handleParticipantJoin({ payload: { sessionId: SESSION, ...payload }, now: 5 }, m.repo);
  const identify = async (id: string, deviceToken?: string) =>
    ((await call({ action: 'confirm', participantId: id, name: name(c, id), ...(deviceToken ? { deviceToken } : {}) })).body as { deviceToken: string; entered: boolean });
  const view = async () => toPublicView(createGameEngine(c, await m.repo.loadEvents(SESSION)).state, c);
  return { c, ...m, call, identify, view };
}

describe('지금 흐름: 완료 → 바로 다음 스테이지 (입구 입장 없음, 2026-11-14)', () => {
  async function setupDirect() {
    const c = content();
    const m = memoryJoinRepo(c);
    m.events.push(...clearedEvents(c));
    const call = (payload: Record<string, unknown>) => handleParticipantJoin({ payload: { sessionId: SESSION, ...payload }, now: 5 }, m.repo);
    const identify = async (id: string) => ((await call({ action: 'confirm', participantId: id, name: name(c, id) })).body as { deviceToken: string; entered: boolean });
    const view = async () => toPublicView(createGameEngine(c, await m.repo.loadEvents(SESSION)).state, c);
    return { c, ...m, call, identify, view };
  }
  it('완료 뒤 이미 참가한 사람은 입구 입장 없이 그 스테이지 안 (요청해도 기록 없음)', async () => {
    const { call, identify, events, view } = await setupDirect();
    const v = await view();
    expect([v.stage?.id, v.transit]).toEqual([3, null]);
    expect(participantLocation(v, 'b01')).toBe('stage');
    const { deviceToken, entered } = await identify('b01');
    expect(entered).toBe(true);
    const n = events.length;
    const r = await call({ action: 'enter', deviceToken, x: TRANSIT_PORTAL_X });
    expect(r.body).toMatchObject({ ok: true, alreadyEntered: true, scene: 'stage' });
    expect(events.length).toBe(n);
    expect(events.some((x) => x.type === 'ENTER_STAGE')).toBe(false);
  });
  it('완료 뒤 처음 접속한 늦은 참가자: 위치 확인 없이 지금 스테이지에 바로 참가(BOARD 1건)', async () => {
    const { call, identify, events, view } = await setupDirect();
    const late = await identify('b05');
    expect(late.entered).toBe(false);
    expect(participantLocation(await view(), 'b05')).toBe('stageJoin');
    const r = await call({ action: 'enter', deviceToken: late.deviceToken });
    expect(r.body).toMatchObject({ ok: true, alreadyEntered: false, scene: 'stage' });
    expect(events.at(-1)).toMatchObject({ type: 'BOARD', participantId: 'b05' });
    expect(participantLocation(await view(), 'b05')).toBe('stage');
  });
});

describe('예전 세션: 단계 사이 로비의 개별 입장 (participant-join enter)', () => {
  it('오른쪽 입구 근처에서만 입장 → ENTER_STAGE 1건, 공유 진행은 그대로, 같은 요청 반복은 기록 없음', async () => {
    const { call, identify, events, view } = await setup();
    const { deviceToken } = await identify('b01');
    const before = events.length;
    expect((await call({ action: 'enter', deviceToken, x: PORTAL_X })).status).toBe(422); // 처음 로비의 가운데 포털 자리
    expect((await call({ action: 'enter', deviceToken })).status).toBe(422); // 위치 없음
    const r = await call({ action: 'enter', deviceToken, x: TRANSIT_PORTAL_X - 30 });
    expect(r.body).toMatchObject({ ok: true, entered: true, alreadyEntered: false, scene: 'transit' });
    expect(events.length).toBe(before + 1);
    expect(events.at(-1)).toMatchObject({ type: 'ENTER_STAGE', participantId: 'b01', stageId: 3 });
    const results = await Promise.all([1, 2, 3].map(() => call({ action: 'enter', deviceToken, x: TRANSIT_PORTAL_X })));
    for (const x of results) expect(x.body).toMatchObject({ ok: true, alreadyEntered: true });
    expect(events.length).toBe(before + 1);
    const v = await view();
    expect(v.stagePhase).toBe('transit'); // 첫 입장자가 다음 스테이지를 시작하지 않음
    expect([participantLocation(v, 'b01'), participantLocation(v, 's01')]).toEqual(['transitEntered', 'transitLobby']);
  });

  it('재접속: 이름을 다시 입력하면 같은 참가자, 입장 여부·점수 유지 (로비로 되돌리지 않음)', async () => {
    const { call, identify, view } = await setup();
    const first = await identify('b01');
    await call({ action: 'enter', deviceToken: first.deviceToken, x: TRANSIT_PORTAL_X });
    const again = await identify('b01', first.deviceToken); // 같은 휴대폰 (저장된 토큰 + 이름 재입력)
    expect(again.deviceToken).toBe(first.deviceToken);
    expect(again.entered).toBe(true);
    const v = await view();
    expect(participantLocation(v, 'b01')).toBe('transitEntered');
    expect(v.participants.find((p) => p.id === 'b01')!.points).toBe(100);
  });

  it('로비 중 처음 접속한 늦은 참가자: 로비에서 시작해 입구로 들어오면 참가자가 된다', async () => {
    const { call, identify, view } = await setup();
    const late = await identify('b05');
    expect(late.entered).toBe(false);
    expect(participantLocation(await view(), 'b05')).toBe('transitLobby');
    const r = await call({ action: 'enter', deviceToken: late.deviceToken, x: TRANSIT_PORTAL_X });
    expect(r.body).toMatchObject({ ok: true, scene: 'transit' });
    const v = await view();
    expect(v.participants.find((p) => p.id === 'b05')).toMatchObject({ boarded: true, enteredNext: true, points: 0 });
  });

  it('운영자가 다음 스테이지를 시작한 뒤 처음 접속: 그 스테이지에 바로 참가 (끝난 스테이지·로비로 보내지 않음)', async () => {
    const { c, call, identify, events, view } = await setup();
    events.push({ type: 'START_STAGE', stageId: 3, toQuestionId: c.questions.find((q) => q.stageId === 3)!.id, seq: events.length + 1, at: 9 } as GameEvent);
    const v0 = await view();
    expect(v0.stage?.id).toBe(3);
    const late = await identify('b06');
    expect(participantLocation(v0, 'b06')).toBe('stageJoin');
    const r = await call({ action: 'enter', deviceToken: late.deviceToken }); // 위치 확인 없음
    expect(r.body).toMatchObject({ ok: true, alreadyEntered: false, scene: 'stage' });
    expect(events.at(-1)).toMatchObject({ type: 'BOARD', participantId: 'b06' });
    expect(participantLocation(await view(), 'b06')).toBe('stage');
    // 로비에 남아 있던 s01도 자동으로 스테이지 안
    expect(participantLocation(await view(), 's01')).toBe('stage');
  });

  it('토큰 없는 요청은 401, 다른 사람 입장을 기록할 방법이 없다 (참가자 ID를 보내도 무시)', async () => {
    const { call, identify, events } = await setup();
    const before = events.length;
    expect((await call({ action: 'enter', x: TRANSIT_PORTAL_X, participantId: 's01' })).status).toBe(401);
    const { deviceToken } = await identify('b01');
    await call({ action: 'enter', deviceToken, x: TRANSIT_PORTAL_X, participantId: 's01' });
    expect(events.slice(before).map((e) => (e as { participantId?: string }).participantId)).toEqual(['b01']);
  });
});

describe('예전 세션: 공유 진행은 운영자만 (game-command)', () => {
  function repoFor(c: GameContext, events: GameEvent[]): GameRepository {
    return {
      loadContent: async () => c,
      loadEvents: async () => [...events],
      async appendEvent({ event }: AppendInput) {
        if (events.some((e) => e.seq === event.seq)) return 'conflict';
        events.push(event);
        return 'ok';
      },
      resetSession: async () => undefined,
      revokeDevices: async () => 0,
    };
  }
  let n = 0;
  const send = (r: GameRepository, command: GameCommand, isOperator: boolean) =>
    handleGameCommand({ userId: isOperator ? 'op' : 'someone', isOperator, payload: { sessionId: SESSION, command: { ...command, commandId: `c-${++n}` } }, now: 9 }, r);

  it('비운영자는 다음 스테이지 시작 불가(403), 운영자도 개별 입장 명령(ENTER_STAGE)은 보낼 수 없음(400)', async () => {
    const c = content();
    const events = transitEvents(c);
    const r = repoFor(c, events);
    const n = events.length;
    expect((await send(r, { type: 'START_STAGE', stageId: 3 }, false)).status).toBe(403);
    expect((await send(r, { type: 'ENTER_STAGE', participantId: 'b01' }, true)).status).toBe(400);
    expect(events.length).toBe(n);
    const ok = await send(r, { type: 'START_STAGE', stageId: 3 }, true);
    expect(ok.status).toBe(200);
    expect(events.at(-1)).toMatchObject({ type: 'START_STAGE', stageId: 3 });
    // 같은 시작을 다시 보내도 반복 전환 없음 (이미 Stage 3)
    expect((await send(r, { type: 'START_STAGE', stageId: 3 }, true)).status).toBe(422);
  });
});

describe('예전 세션: 늦게 도착한 입장 요청 (지연·중복)', () => {
  it('운영자가 다음 스테이지를 시작한 뒤 도착한 예전 입구 입장 요청: 이미 참가자면 기록 없이 성공, 공유 진행 변화 없음', async () => {
    const c = officialContent();
    const m = memoryJoinRepo(c);
    m.events.push(...transitEvents(c));
    const call = (payload: Record<string, unknown>) => handleParticipantJoin({ payload: { sessionId: SESSION, ...payload }, now: 5 }, m.repo);
    const token = ((await call({ action: 'confirm', participantId: 'b01', name: name(c, 'b01') })).body as { deviceToken: string }).deviceToken;
    m.events.push({ type: 'START_STAGE', stageId: 3, toQuestionId: c.questions.find((q) => q.stageId === 3)!.id, seq: m.events.length + 1, at: 9 } as GameEvent);
    const n = m.events.length;
    const r = await call({ action: 'enter', deviceToken: token, x: TRANSIT_PORTAL_X });
    expect(r.body).toMatchObject({ ok: true, alreadyEntered: true, scene: 'stage' });
    expect(m.events.length).toBe(n);
  });
});
