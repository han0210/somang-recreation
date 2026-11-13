/**
 * 로비 이동 메시지의 Supabase Realtime Broadcast 연결 (DB에 저장하지 않는 일회성 메시지).
 *
 * 채널 두 개 (docs/LOBBY_GAME_FLOW.md 3장):
 * - lobby-in:<세션>  휴대폰 → 공개 화면. 휴대폰은 이 채널을 "구독하지 않고" REST(httpSend)로만 보낸다.
 *                    구독하면 다른 19명의 메시지까지 받게 되어 무료 한도(초당 100건)를 넘기 때문이다.
 * - lobby-out:<세션> 공개 화면 → 휴대폰. 1초마다 전체 위치 스냅샷.
 *
 * REST가 요청 수 한도로 거절되면(429) 웹소켓으로 바꾸지 않고 1초 쉰다 (바꾸면 받는 메시지가 늘어 한도 초과가 커짐, 2026-11-13).
 *
 * Broadcast는 같은 주제(topic) 이름을 써야 서로 들린다. supabase-js는 같은 이름의 채널을 재사용하므로,
 * 구독 전에 남아 있는 같은 주제의 채널을 정리한다 (React 재마운트 대비, 공개 화면 연출 채널과 같은 방식).
 */
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { type LeaveMessage, type LobbyHub, type MoveMessage, SNAPSHOT_MS, type SnapshotMessage } from './lobbySync';

export const lobbyInTopic = (sessionId: string) => `lobby-in:${sessionId}`;
export const lobbyOutTopic = (sessionId: string) => `lobby-out:${sessionId}`;

/** 테스트용으로 줄인 클라이언트 모양 (supabase-js의 일부) */
export type LobbyClient = Pick<SupabaseClient, 'channel' | 'getChannels' | 'removeChannel'>;

function freshChannel(client: LobbyClient, topic: string): RealtimeChannel {
  const stale = client.getChannels().find((c) => c.topic === `realtime:${topic}`);
  if (stale) void client.removeChannel(stale);
  return client.channel(topic);
}

export type LinkStatus = 'live' | 'reconnecting';

export interface PhoneLobbyLink {
  send(m: MoveMessage): void;
  leave(m: LeaveMessage): void;
  close(): void;
}

/** REST 전송이 이만큼 연속 실패하면 웹소켓 구독 방식으로 바꾼다 (메시지는 늘지만 동작은 유지) */
const HTTP_FAILURES_BEFORE_FALLBACK = 2;
/** 요청 수 한도로 거절된 뒤 이동 메시지를 쉬는 시간 (마지막 위치는 3초 알림이 다시 맞춘다) */
export const RATE_LIMIT_PAUSE_MS = 1000;

/**
 * Realtime 요청 수 한도(무료 플랜 초당 100건)로 거절되었는가 (HTTP 429 · "Too Many Requests" · "rate limit").
 * 이때 웹소켓 구독으로 바꾸면 이 휴대폰이 다른 19명의 이동 메시지까지 받게 되어 한도 초과가 더 커지므로 바꾸지 않는다 (2026-11-13).
 */
export function isRateLimited(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return /too many|rate.?limit|\b429\b/i.test(message);
}

/**
 * 휴대폰 쪽 연결.
 * @param onSnapshot 공개 화면이 보낸 전체 위치 (다른 참가자 표시용)
 */
export function connectPhoneLobby(
  client: LobbyClient,
  sessionId: string,
  handlers: { onSnapshot(s: SnapshotMessage): void; onStatus?(s: LinkStatus): void },
): PhoneLobbyLink {
  const out = freshChannel(client, lobbyOutTopic(sessionId))
    .on('broadcast', { event: 'snap' }, ({ payload }) => handlers.onSnapshot(payload as SnapshotMessage))
    .subscribe((status) => handlers.onStatus?.(status === 'SUBSCRIBED' ? 'live' : 'reconnecting'));

  let inbound: RealtimeChannel | null = null; // REST 전송용 (구독하지 않음)
  let socketMode = false;
  let failures = 0;
  let closed = false;
  let pausedUntil = 0; // 한도 거절 뒤 잠깐 이동 메시지를 보내지 않음

  const inChannel = () => {
    if (!inbound) inbound = freshChannel(client, lobbyInTopic(sessionId));
    return inbound;
  };
  function useSocket(): void {
    if (socketMode) return;
    socketMode = true;
    inChannel().subscribe();
  }
  function post(event: 'move' | 'leave', payload: MoveMessage | LeaveMessage): void {
    if (closed) return;
    const ch = inChannel();
    if (socketMode) {
      void ch.send({ type: 'broadcast', event, payload });
      return;
    }
    if (event === 'move' && Date.now() < pausedUntil) return; // 떠남(leave)은 쉬지 않고 보낸다
    ch.httpSend(event, payload).then(
      () => { failures = 0; },
      (err: unknown) => {
        console.warn('[lobby] 위치 전송 실패', err);
        if (isRateLimited(err)) {
          pausedUntil = Date.now() + RATE_LIMIT_PAUSE_MS; // 방식은 그대로, 잠깐 쉼 (연속 실패로 세지 않음)
          return;
        }
        failures += 1;
        if (failures >= HTTP_FAILURES_BEFORE_FALLBACK) useSocket();
      },
    );
  }
  return {
    send: (m) => post('move', m),
    leave: (m) => post('leave', m),
    close() {
      closed = true;
      void client.removeChannel(out);
      if (inbound) void client.removeChannel(inbound);
    },
  };
}

/**
 * 공개 화면 쪽 허브 연결: 휴대폰 메시지를 허브에 넣고, SNAPSHOT_MS마다 스냅샷을 보낸다.
 * 아무도 없으면 보내지 않는다 (마지막 한 명이 떠난 직후 빈 스냅샷 한 번만).
 */
export function connectLobbyHub(client: LobbyClient, sessionId: string, hub: LobbyHub, now: () => number = () => Date.now()): () => void {
  const inbound = freshChannel(client, lobbyInTopic(sessionId))
    .on('broadcast', { event: 'move' }, ({ payload }) => hub.receive(payload as MoveMessage, now()))
    .on('broadcast', { event: 'leave' }, ({ payload }) => hub.leave(payload as LeaveMessage))
    .subscribe();
  const out = freshChannel(client, lobbyOutTopic(sessionId)).subscribe();
  let wasEmpty = true;
  const timer = setInterval(() => {
    const snap = hub.snapshot(now());
    const empty = snap.ps.length === 0;
    if (empty && wasEmpty) return;
    wasEmpty = empty;
    void out.send({ type: 'broadcast', event: 'snap', payload: snap });
  }, SNAPSHOT_MS);
  return () => {
    clearInterval(timer);
    void client.removeChannel(inbound);
    void client.removeChannel(out);
  };
}
