/** Broadcast 연결 테스트: 가짜 Supabase 채널로 "같은 주제끼리 전달"을 흉내 낸다 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLobbyHub, type SnapshotMessage } from './lobbySync';
import { connectLobbyHub, connectPhoneLobby, type LobbyClient } from './supabaseLobby';

type Handler = (msg: { payload: unknown }) => void;

/** 같은 topic을 구독한 채널끼리 메시지를 주고받는 가짜 Realtime 서버 */
function fakeRealtime() {
  const subscribed = new Map<string, Set<FakeChannel>>();
  const log = { http: 0, ws: 0, delivered: 0 };
  let httpFails = false;
  class FakeChannel {
    handlers: Array<{ event: string; fn: Handler }> = [];
    joined = false;
    constructor(readonly topic: string, private readonly name: string) {}
    on(_type: string, filter: { event: string }, fn: Handler) { this.handlers.push({ event: filter.event, fn }); return this; }
    subscribe(cb?: (s: string) => void) {
      this.joined = true;
      if (!subscribed.has(this.name)) subscribed.set(this.name, new Set());
      subscribed.get(this.name)!.add(this);
      cb?.('SUBSCRIBED');
      return this;
    }
    deliver(event: string, payload: unknown, from?: FakeChannel) {
      for (const ch of subscribed.get(this.name) ?? []) {
        if (ch === from) continue; // self 전달 없음 (supabase 기본값)
        for (const h of ch.handlers) if (h.event === event) { log.delivered++; h.fn({ payload }); }
      }
    }
    async send(msg: { event: string; payload: unknown }) {
      if (!this.joined) throw new Error('not joined');
      log.ws++;
      this.deliver(msg.event, msg.payload, this);
      return 'ok';
    }
    async httpSend(event: string, payload: unknown) {
      log.http++;
      if (httpFails) throw new Error('403');
      this.deliver(event, payload);
      return { success: true };
    }
  }
  const makeClient = (): LobbyClient & { channels: FakeChannel[] } => {
    const channels: FakeChannel[] = [];
    return {
      channels,
      channel: ((name: string) => { const c = new FakeChannel(`realtime:${name}`, name); channels.push(c); return c; }) as never,
      getChannels: (() => channels) as never,
      removeChannel: (async (c: FakeChannel) => {
        channels.splice(channels.indexOf(c), 1);
        for (const set of subscribed.values()) set.delete(c);
        return 'ok';
      }) as never,
    };
  };
  return { makeClient, log, failHttp: (v: boolean) => { httpFails = v; } };
}

const SID = '11111111-1111-4111-8111-111111111111';

describe('로비 Broadcast 연결', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('휴대폰 이동 → 공개 화면 허브 → 1초 뒤 다른 휴대폰에 스냅샷', async () => {
    const rt = fakeRealtime();
    const hub = createLobbyHub();
    const stopHub = connectLobbyHub(rt.makeClient(), SID, hub, () => 0);
    const snaps: SnapshotMessage[] = [];
    const a = connectPhoneLobby(rt.makeClient(), SID, { onSnapshot: () => {} });
    connectPhoneLobby(rt.makeClient(), SID, { onSnapshot: (s) => snaps.push(s) });
    a.send({ p: 'p1', x: 100, d: 1, ts: 1 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(snaps.at(-1)).toEqual({ ps: [['p1', 100, 1]] });
    stopHub();
  });
  it('휴대폰은 REST로만 보내고 다른 휴대폰의 이동 메시지를 받지 않는다 (메시지 수 절약)', async () => {
    const rt = fakeRealtime();
    connectLobbyHub(rt.makeClient(), SID, createLobbyHub(), () => 0);
    const phones = Array.from({ length: 5 }, () => connectPhoneLobby(rt.makeClient(), SID, { onSnapshot: () => {} }));
    phones.forEach((ph, i) => ph.send({ p: `p${i}`, x: 100, d: 0, ts: 1 }));
    await Promise.resolve();
    expect(rt.log.http).toBe(5);
    expect(rt.log.delivered).toBe(5); // 허브만 받음
  });
  it('아무도 없으면 스냅샷을 보내지 않는다', async () => {
    const rt = fakeRealtime();
    connectLobbyHub(rt.makeClient(), SID, createLobbyHub(), () => 0);
    await vi.advanceTimersByTimeAsync(5000);
    expect(rt.log.ws).toBe(0);
  });
  it('REST 전송이 계속 실패하면 웹소켓 방식으로 바꿔 계속 동작', async () => {
    const rt = fakeRealtime();
    const hub = createLobbyHub();
    connectLobbyHub(rt.makeClient(), SID, hub, () => 0);
    const phone = connectPhoneLobby(rt.makeClient(), SID, { onSnapshot: () => {} });
    rt.failHttp(true);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    phone.send({ p: 'p1', x: 100, d: 0, ts: 1 });
    phone.send({ p: 'p1', x: 110, d: 0, ts: 2 });
    await Promise.resolve(); await Promise.resolve();
    phone.send({ p: 'p1', x: 120, d: 0, ts: 3 });
    await Promise.resolve();
    expect(hub.players(0)).toEqual([{ id: 'p1', x: 120, dir: 0, scene: 'initial' }]);
  });
  it('다시 연결(재마운트)해도 같은 주제의 옛 채널을 정리하고 새로 구독', () => {
    const rt = fakeRealtime();
    const client = rt.makeClient();
    const first = connectPhoneLobby(client, SID, { onSnapshot: () => {} });
    connectPhoneLobby(client, SID, { onSnapshot: () => {} });
    expect(client.channels.filter((c) => c.topic === `realtime:lobby-out:${SID}`)).toHaveLength(1);
    first.close();
  });
});
