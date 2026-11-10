/**
 * 서버 모드 운영자 저장소 테스트. 서버(Edge Function)·Realtime은 가짜 API로 대체한다.
 * 실제 서버처럼 commandService를 메모리 저장소 위에서 실행해 왕복을 흉내 낸다.
 */
import { describe, expect, it } from 'vitest';
import { ctx } from '../game/testFixtures';
import type { GameEvent } from '../game/types';
import { type GameRepository, handleGameCommand } from '../server/commandService';
import { createRemoteHostStore, type RemoteApi } from './remoteHostStore';

const SESSION = '11111111-1111-4111-8111-111111111111';

function fakeServer() {
  const events: GameEvent[] = [];
  const repo: GameRepository = {
    loadContent: async () => ctx,
    loadEvents: async () => [...events],
    async appendEvent({ event }) {
      if (events.some((e) => e.seq === event.seq || (event.commandId && e.commandId === event.commandId))) return 'conflict';
      events.push(event);
      listeners.forEach((l) => l(event));
      return 'ok';
    },
    async resetSession() { events.length = 0; },
    async revokeDevices(_id, participantId) {
      const had = devices.delete(participantId);
      deviceListeners.forEach((fn) => fn());
      return had ? 1 : 0;
    },
  };
  const listeners = new Set<(e: GameEvent) => void>();
  const devices = new Set<string>(); // 휴대폰이 연결된 참가자
  const deviceListeners = new Set<() => void>();
  let statusFn: ((s: 'live' | 'reconnecting' | 'reset') => void) | null = null;
  const sentIds: string[] = [];
  let failNext = 0; // 네트워크 실패 횟수 흉내
  let calls = 0;
  const api: RemoteApi = {
    async sendCommand(payload) {
      calls++;
      sentIds.push(payload.command.commandId!);
      if (failNext > 0) { failNext--; throw new Error('network down'); }
      return (await handleGameCommand({ userId: 'op', isOperator: true, payload, now: 1000 }, repo)).body;
    },
    async sendReset(sessionId) {
      return (await handleGameCommand({ userId: 'op', isOperator: true, payload: { sessionId, action: 'reset' }, now: 1 }, repo)).body;
    },
    loadEvents: async () => [...events],
    subscribeEvents(_id, onEvent, onStatus) {
      listeners.add(onEvent);
      statusFn = onStatus;
      onStatus('live');
      return () => listeners.delete(onEvent);
    },
    broadcastSkip() { skips++; },
    broadcastQr(_id, visible) { qr.push(visible); },
    async releaseParticipant(sessionId, participantId, commandId) {
      return (await handleGameCommand({ userId: 'op', isOperator: true, payload: { sessionId, action: 'release', participantId, commandId }, now: 2 }, repo)).body;
    },
    loadDevices: async () => [...devices].map((participantId) => ({ participantId, createdAt: '2026-11-14T10:00:00Z' })),
    subscribeDevices(_id, onChange) {
      deviceListeners.add(onChange);
      return () => deviceListeners.delete(onChange);
    },
  };
  let skips = 0;
  const qr: boolean[] = [];
  return {
    api, events, sentIds, calls: () => calls, skips: () => skips, qr,
    /** 참가자 휴대폰이 QR로 연결된 것처럼 (participant-join이 기록한 상태) */
    connectPhone: async (participantId: string) => {
      devices.add(participantId);
      await handleGameCommand({ userId: 'op', isOperator: true, payload: { sessionId: SESSION, command: { type: 'BOARD', participantId, commandId: crypto.randomUUID() } }, now: 1 }, repo);
      deviceListeners.forEach((fn) => fn());
    },
    /** QR 본인 확인만 한 상태 (participant-join confirm): 휴대폰 연결 · 로비, 포털 입장(BOARD) 전 */
    confirmPhone: (participantId: string, notify = true) => {
      devices.add(participantId);
      if (notify) deviceListeners.forEach((fn) => fn());
    },
    failNext: (n: number) => { failNext = n; },
    status: (s: 'live' | 'reconnecting' | 'reset') => statusFn?.(s),
    /** 다른 운영자 탭이 직접 기록한 것처럼 이벤트를 넣는다 (Realtime 알림 없이) */
    silentlyAppend: async (cmd: Record<string, unknown>) => {
      const saved = new Set(listeners);
      listeners.clear();
      await handleGameCommand({ userId: 'op', isOperator: true, payload: { sessionId: SESSION, command: { ...cmd, commandId: crypto.randomUUID() } }, now: 1 }, repo);
      saved.forEach((l) => listeners.add(l));
    },
  };
}

let n = 0;
const ids = () => `cmd-${++n}`;

async function started(server = fakeServer()) {
  const store = createRemoteHostStore(ctx, SESSION, server.api, { newId: ids, retryDelayMs: 0, pollMs: 0 });
  await store.start();
  return { store, server };
}

describe('createRemoteHostStore', () => {
  it('명령은 서버를 거쳐 적용되고 공개 상태가 갱신된다', async () => {
    const { store } = await started();
    const r = await store.dispatch({ type: 'BOARD', participantId: 'p1' });
    expect(r.ok).toBe(true);
    expect(store.getState().boarded.p1).toBe(true);
    expect(store.getSyncStatus()).toMatchObject({ connection: 'live', lastSeq: 1, pending: 0 });
  });
  it('규칙상 불가능한 명령은 서버로 보내지 않고 바로 오류', async () => {
    const { store, server } = await started();
    const r = await store.dispatch({ type: 'GRANT_EXP', participantId: 'p1' });
    expect(r.ok).toBe(false);
    expect(server.calls()).toBe(0);
  });
  it('네트워크 실패 시 같은 commandId로 재시도한다 (중복 적용 없음)', async () => {
    const { store, server } = await started();
    server.failNext(2);
    const r = await store.dispatch({ type: 'BOARD', participantId: 'p1' });
    expect(r.ok).toBe(true);
    expect(new Set(server.sentIds).size).toBe(1);
    expect(server.sentIds).toHaveLength(3);
    expect(server.events).toHaveLength(1);
  });
  it('재시도도 모두 실패하면 오류를 알리고 상태를 바꾸지 않는다', async () => {
    const { store, server } = await started();
    server.failNext(10);
    const r = await store.dispatch({ type: 'BOARD', participantId: 'p1' });
    expect(r.ok).toBe(false);
    expect(store.getState().boarded.p1).toBeUndefined();
    expect(store.getSyncStatus().lastError).toMatch(/연결/);
  });
  it('여러 명령을 동시에 보내도 순서대로 처리한다 (전원 탑승)', async () => {
    const { store, server } = await started();
    const results = await Promise.all(ctx.participants.map((p) => store.dispatch({ type: 'BOARD', participantId: p.id })));
    expect(results.every((r) => r.ok)).toBe(true);
    expect(server.events.map((e) => e.seq)).toEqual([1, 2, 3]);
  });
  it('다른 탭의 명령도 Realtime으로 반영된다', async () => {
    const a = await started();
    const b = await started(a.server);
    await a.store.dispatch({ type: 'BOARD', participantId: 'p2' });
    expect(b.store.getState().boarded.p2).toBe(true);
  });
  it('재연결되면 놓친 이벤트를 다시 읽어 복구한다', async () => {
    const { store, server } = await started();
    await server.silentlyAppend({ type: 'BOARD', participantId: 'p3' });
    expect(store.getState().boarded.p3).toBeUndefined();
    server.status('reconnecting');
    expect(store.getSyncStatus().connection).toBe('reconnecting');
    server.status('live');
    await new Promise((r) => setTimeout(r, 0));
    expect(store.getState().boarded.p3).toBe(true);
  });
  it('초기화는 서버에서 수행하고 상태를 다시 읽는다', async () => {
    const { store } = await started();
    await store.dispatch({ type: 'BOARD', participantId: 'p1' });
    await store.reset();
    expect(store.getState().lastSeq).toBe(0);
  });
  it('StrictMode처럼 start → close → start가 겹쳐도 구독은 하나, 시작 오류 없음 (실제 장애 재현)', async () => {
    const server = fakeServer();
    const active = new Set<number>();
    let next = 0;
    const subscribe = server.api.subscribeEvents;
    // 실제 Realtime처럼: 같은 이름의 구독이 살아 있는데 또 구독하면 예외
    server.api.subscribeEvents = (id, onEvent, onStatus) => {
      if (active.size > 0) throw new Error('cannot add `postgres_changes` callbacks after `subscribe()`.');
      const n = next++;
      active.add(n);
      const off = subscribe(id, onEvent, onStatus);
      return () => { active.delete(n); off(); };
    };
    const store = createRemoteHostStore(ctx, SESSION, server.api, { newId: ids, retryDelayMs: 0, pollMs: 0 });
    const first = store.start();
    store.close();
    const second = store.start();
    await expect(first).resolves.toBeUndefined();
    await expect(second).resolves.toBeUndefined();
    expect(active.size).toBe(1);
    expect(store.getSyncStatus().connection).toBe('live');
  });
  it('close 후 다시 start해도 화면 구독자는 계속 알림을 받는다', async () => {
    const { store } = await started();
    let calls = 0;
    store.subscribe(() => calls++);
    store.close();
    await store.start();
    calls = 0;
    await store.dispatch({ type: 'BOARD', participantId: 'p1' });
    expect(calls).toBeGreaterThan(0);
  });
  it('QR로 연결된 휴대폰 목록을 보여 주고, 변경되면 다시 읽는다', async () => {
    const { store, server } = await started();
    expect(store.getDevices()).toEqual({});
    await server.connectPhone('p2');
    await new Promise((r) => setTimeout(r, 0));
    expect(Object.keys(store.getDevices())).toEqual(['p2']);
    expect(store.getState().boarded.p2).toBe(true);
  });
  it('잘못된 등록 정정: 연결 해제 + 하차가 서버에서 처리되고 화면에 반영된다', async () => {
    const { store, server } = await started();
    await server.connectPhone('p2');
    await new Promise((r) => setTimeout(r, 0));
    const r = await store.releaseParticipant('p2');
    expect(r).toMatchObject({ ok: true });
    await new Promise((r2) => setTimeout(r2, 0));
    expect(store.getDevices()).toEqual({});
    expect(store.getState().boarded.p2).toBe(false);
    expect(server.events.at(-1)).toMatchObject({ type: 'UNBOARD', participantId: 'p2' });
  });
  it('정정 요청이 네트워크 오류면 같은 commandId로 재시도 (하차 한 번만)', async () => {
    const { store, server } = await started();
    await server.connectPhone('p3');
    const original = server.api.releaseParticipant;
    const ids: string[] = [];
    let fail = 1;
    server.api.releaseParticipant = async (s, p, c) => { ids.push(c); if (fail-- > 0) throw new Error('network'); return original(s, p, c); };
    expect((await store.releaseParticipant('p3')).ok).toBe(true);
    expect(new Set(ids).size).toBe(1);
    expect(server.events.filter((e) => e.type === 'UNBOARD')).toHaveLength(1);
  });
  it('이동 건너뛰기는 공개 화면 방송으로 보낸다', async () => {
    const { store, server } = await started();
    store.skipTravel();
    expect(server.skips()).toBe(1);
  });
  it('로비 QR 숨기기·보이기는 공개 화면 방송으로 보내고 게임 기록은 바꾸지 않는다', async () => {
    const { store, server } = await started();
    const before = server.events.length;
    store.setQrVisible(false);
    store.setQrVisible(true);
    expect(server.qr).toEqual([false, true]);
    expect(server.events).toHaveLength(before);
  });
});

describe('실시간 알림을 놓친 휴대폰 입장 따라잡기 (2026-11-10 현장: 입장이 운영자 화면에 안 뜸)', () => {
  it('공개 상태 변경 신호가 오면 서버 로그를 다시 읽어 입장을 반영한다', async () => {
    const server = fakeServer();
    let publicSignal: (() => void) | null = null;
    server.api.subscribePublicState = (_id, onChange) => { publicSignal = onChange; return () => { publicSignal = null; }; };
    const store = createRemoteHostStore(ctx, SESSION, server.api, { newId: ids, retryDelayMs: 0, pollMs: 0 });
    await store.start();
    await server.silentlyAppend({ type: 'BOARD', participantId: 'p2' }); // participant-join이 기록, game_events 알림 유실
    expect(store.getView().participants.find((p) => p.id === 'p2')!.boarded).toBe(false);
    publicSignal!();
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    expect(store.getView().participants.find((p) => p.id === 'p2')!.boarded).toBe(true);
    store.close();
    expect(publicSignal).toBeNull();
  });
  it('신호가 없어도 주기적으로 따라잡는다 (pollMs)', async () => {
    const server = fakeServer();
    const store = createRemoteHostStore(ctx, SESSION, server.api, { newId: ids, retryDelayMs: 0, pollMs: 20 });
    await store.start();
    await server.silentlyAppend({ type: 'BOARD', participantId: 'p2' });
    await new Promise((r) => setTimeout(r, 80));
    expect(store.getView().participants.find((p) => p.id === 'p2')!.boarded).toBe(true);
    store.close();
  });
  it('따라잡기는 앞선 로그만 반영한다 (늦게 온 옛 응답으로 되돌리지 않음)', async () => {
    const server = fakeServer();
    let publicSignal: (() => void) | null = null;
    server.api.subscribePublicState = (_id, onChange) => { publicSignal = onChange; return () => undefined; };
    const realLoad = server.api.loadEvents;
    const store = createRemoteHostStore(ctx, SESSION, server.api, { newId: ids, retryDelayMs: 0, pollMs: 0 });
    await store.start();
    server.api.loadEvents = async () => []; // 옛 응답 흉내
    await store.dispatch({ type: 'BOARD', participantId: 'p1' });
    publicSignal!();
    await new Promise((r) => setTimeout(r, 0));
    expect(store.getView().participants.find((p) => p.id === 'p1')!.boarded).toBe(true);
    server.api.loadEvents = realLoad;
    store.close();
  });
  it('QR 본인 확인만 한 참가자는 연결됨(로비) · 입장 전으로 구분된다 (운영자 미입장 표시 버그)', async () => {
    const { store, server } = await started();
    server.confirmPhone('p1');
    await new Promise((r) => setTimeout(r, 0));
    expect(Object.keys(store.getDevices())).toEqual(['p1']);
    expect(store.getState().boarded.p1).toBeFalsy(); // 게임 기록(BOARD)은 없다
    expect(store.getSyncStatus().lastSeq).toBe(0);
  });
  it('휴대폰 연결 Realtime 알림을 놓쳐도 주기적으로 다시 읽어 반영한다', async () => {
    const server = fakeServer();
    const store = createRemoteHostStore(ctx, SESSION, server.api, { newId: ids, retryDelayMs: 0, pollMs: 20 });
    await store.start();
    server.confirmPhone('p3', false); // 알림 없음
    await new Promise((r) => setTimeout(r, 80));
    expect(Object.keys(store.getDevices())).toEqual(['p3']);
    store.close();
  });
  it('휴대폰 목록이 그대로면 같은 객체를 돌려준다 (주기 확인 때 불필요한 화면 갱신 없음)', async () => {
    const { store, server } = await started();
    server.confirmPhone('p1');
    await new Promise((r) => setTimeout(r, 0));
    const before = store.getDevices();
    server.confirmPhone('p1'); // 같은 목록으로 다시 알림
    await new Promise((r) => setTimeout(r, 0));
    expect(store.getDevices()).toBe(before);
  });
  it('재연결되면 휴대폰 목록도 다시 읽는다 (같은 참가자·상태 유지)', async () => {
    const { store, server } = await started();
    server.confirmPhone('p2', false);
    server.status('reconnecting');
    server.status('live');
    await new Promise((r) => setTimeout(r, 0));
    expect(Object.keys(store.getDevices())).toEqual(['p2']);
    expect(store.getState().boarded.p2).toBeFalsy();
  });
});
