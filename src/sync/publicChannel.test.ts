/**
 * 공개 화면 전송 경계 테스트 (O1).
 * 운영자 → 공개 화면에는 공개 상태(PublicView)와 연출 신호만 전달된다.
 * 실제 BroadcastChannel 대신 메모리 버스로 같은 동작(보낸 쪽에는 전달되지 않음)을 흉내 낸다.
 */
import { describe, expect, it } from 'vitest';
import { connectPublicPublisher } from '../operator/connectPublisher';
import { createHostStore } from '../shared/gameStore';
import { ctx } from '../game/testFixtures';
import {
  createPublicPublisher, createPublicSource, type KeyValueStore, type PublicMessage, type PublicTransport,
  PUBLIC_STORAGE_KEY, waitingView,
} from './publicChannel';

/** 같은 버스에 연결된 전송 객체들. 보낸 쪽 자신에게는 전달하지 않는다 (BroadcastChannel과 동일) */
function createBus() {
  const members = new Set<{ fn: (m: unknown) => void }>();
  const sent: unknown[] = [];
  const transport = (): PublicTransport => {
    const self = { fn: (_m: unknown) => {} };
    return {
      post(msg) {
        const copy = structuredClone(msg);
        sent.push(copy);
        members.forEach((m) => m !== self && m.fn(structuredClone(copy)));
      },
      listen(fn) {
        self.fn = fn;
        members.add(self);
        return () => members.delete(self);
      },
      close() { members.delete(self); },
    };
  };
  /** 외부(다른 프로그램)에서 임의 메시지를 넣는 용도 */
  const inject = (msg: unknown) => members.forEach((m) => m.fn(msg));
  return { transport, sent, inject };
}

function memoryStorage(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

function liveView() {
  const store = createHostStore(ctx, { persist: false });
  store.dispatch({ type: 'BOARD', participantId: 'p1' });
  store.dispatch({ type: 'START_GAME' });
  return store;
}

describe('공개 화면 수신 (createPublicSource)', () => {
  it('아무것도 받기 전에는 대기 화면(빈 로비)을 보여준다', () => {
    const bus = createBus();
    const source = createPublicSource({ transport: bus.transport() });
    expect(source.hasReceived()).toBe(false);
    expect(source.getView()).toEqual(waitingView());
    expect(source.getView().participants).toEqual([]);
  });

  it('운영자가 발행한 공개 상태를 받고 구독자에게 알린다', () => {
    const bus = createBus();
    const source = createPublicSource({ transport: bus.transport() });
    const publisher = createPublicPublisher({ transport: bus.transport() });
    let calls = 0;
    source.subscribe(() => calls++);
    publisher.publish(liveView().getView());
    expect(source.hasReceived()).toBe(true);
    expect(source.getView().phase).toBe('playing');
    expect(calls).toBe(1);
  });

  it('더 오래된 상태(stamp가 작은 메시지)는 무시한다', () => {
    const bus = createBus();
    const source = createPublicSource({ transport: bus.transport() });
    const newer = liveView().getView();
    bus.inject({ kind: 'view', stamp: 200, view: newer } satisfies PublicMessage);
    bus.inject({ kind: 'view', stamp: 100, view: waitingView() } satisfies PublicMessage);
    expect(source.getView().phase).toBe('playing');
  });

  it('나중에 열린 공개 화면은 hello를 보내 최신 상태를 받는다', () => {
    const bus = createBus();
    const publisher = createPublicPublisher({ transport: bus.transport() });
    publisher.publish(liveView().getView());
    const late = createPublicSource({ transport: bus.transport() });
    expect(late.getView().phase).toBe('playing');
  });

  it('새로고침하면 저장된 마지막 공개 상태로 바로 복원된다', () => {
    const bus = createBus();
    const storage = memoryStorage();
    createPublicPublisher({ transport: bus.transport(), storage }).publish(liveView().getView());
    const reloaded = createPublicSource({ transport: createBus().transport(), storage }); // 운영자 연결 없음
    expect(reloaded.hasReceived()).toBe(true);
    expect(reloaded.getView().phase).toBe('playing');
  });

  it('refresh()는 최신 상태를 다시 요청한다', () => {
    const bus = createBus();
    const source = createPublicSource({ transport: bus.transport() });
    const publisher = createPublicPublisher({ transport: bus.transport() });
    const store = liveView();
    publisher.publish(store.getView());
    bus.sent.length = 0;
    source.refresh();
    expect(bus.sent.map((m) => (m as PublicMessage).kind)).toEqual(['hello', 'view']);
  });

  it('이동 건너뛰기 신호를 전달한다', () => {
    const bus = createBus();
    const source = createPublicSource({ transport: bus.transport() });
    const publisher = createPublicPublisher({ transport: bus.transport() });
    let skips = 0;
    source.onSkipTravel(() => skips++);
    publisher.signal('skip-travel');
    expect(skips).toBe(1);
  });

  it('QR 표시·숨김 신호를 전달한다 (이동 건너뛰기와 구분)', () => {
    const bus = createBus();
    const source = createPublicSource({ transport: bus.transport() });
    const publisher = createPublicPublisher({ transport: bus.transport() });
    const got: string[] = [];
    let skips = 0;
    source.onSignal((s) => got.push(s));
    source.onSkipTravel(() => skips++);
    publisher.signal('qr-hide');
    publisher.signal('qr-show');
    expect(got).toEqual(['qr-hide', 'qr-show']);
    expect(skips).toBe(0);
  });

  it('형식이 잘못된 메시지와 저장값은 무시한다', () => {
    const bus = createBus();
    const storage = memoryStorage();
    storage.setItem(PUBLIC_STORAGE_KEY, '{broken');
    const source = createPublicSource({ transport: bus.transport(), storage });
    for (const bad of [null, 'x', 42, { kind: 'view' }, { kind: 'view', stamp: 1, view: { phase: 'playing' } }, { kind: 'signal', signal: 'boom' }]) {
      bus.inject(bad);
    }
    expect(source.hasReceived()).toBe(false);
    expect(source.getView()).toEqual(waitingView());
  });
});

describe('운영자 → 공개 화면 연결 (connectPublicPublisher)', () => {
  it('명령마다 공개 상태를 발행하고, 공개 전에는 정답이 전송·저장되지 않는다', () => {
    const bus = createBus();
    const storage = memoryStorage();
    const store = createHostStore(ctx, { persist: false });
    const source = createPublicSource({ transport: bus.transport() });
    const disconnect = connectPublicPublisher(store, createPublicPublisher({ transport: bus.transport(), storage }));

    store.dispatch({ type: 'BOARD', participantId: 'p1' });
    store.dispatch({ type: 'START_GAME' });
    const before = JSON.stringify([bus.sent, [...storage.data.values()]]);
    expect(before).not.toContain('최은혜'); // 1번 문제 정답 (공개 전)
    expect(before).not.toContain('수련회'); // 아직 출제되지 않은 문제의 정답
    expect(source.getView().question?.id).toBe('q1');

    store.dispatch({ type: 'REVEAL_ANSWER' });
    expect(source.getView().answer).toBe('최은혜');
    expect(JSON.stringify(bus.sent)).not.toContain('수련회');

    disconnect();
    store.dispatch({ type: 'START_STAGE', stageId: 2 });
    expect(source.getView().stage?.id).toBe(1); // 연결 해제 후에는 발행하지 않음
  });

  it('전송 메시지는 공개 상태·신호·hello뿐이며 이벤트 로그를 담지 않는다', () => {
    const bus = createBus();
    const store = liveView();
    createPublicSource({ transport: bus.transport() });
    connectPublicPublisher(store, createPublicPublisher({ transport: bus.transport() }));
    store.dispatch({ type: 'GRANT_EXP', participantId: 'p1' });
    store.skipTravel();
    const kinds = new Set(bus.sent.map((m) => (m as PublicMessage).kind));
    expect([...kinds].sort()).toEqual(['hello', 'signal', 'view']);
    expect(JSON.stringify(bus.sent)).not.toMatch(/"seq"|"events"|"grants"|"commandIds"/);
  });
});
