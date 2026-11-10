/** 운영자용 Supabase API: 명령은 Edge Function, 로그 읽기·구독은 운영자 RLS 권한으로 */
import { FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';
import type { GameEvent } from '../game/types';
import type { ServiceBody } from '../server/commandService';
import type { RemoteApi } from './remoteHostStore';

/**
 * Realtime 채널 이름 규칙 (supabase-js는 같은 이름의 채널이 있으면 그 채널을 돌려주고,
 * 이미 subscribe()한 채널에 .on()을 추가하면 예외를 낸다 — 2026-10-30 실제 프로젝트에서 확인):
 * - 이벤트 구독: 구독마다 고유 이름 (ops:<세션>:<uuid>) → 재구독·재마운트에도 충돌 없음
 * - 공개 화면 방송: 공개 화면과 같은 이름(display:<세션>)이어야 하므로 기존 채널이 있으면 재사용
 */
export function createSupabaseRemoteApi(client: SupabaseClient): RemoteApi {

  /** 4xx·5xx는 서버가 보낸 JSON 본문을 그대로 돌려주고, 네트워크 오류만 throw (재시도 대상) */
  async function invoke(body: Record<string, unknown>): Promise<ServiceBody> {
    const { data, error } = await client.functions.invoke('game-command', { body });
    if (!error) return data as ServiceBody;
    if (error instanceof FunctionsHttpError) {
      try {
        const body = (await (error.context as Response).json()) as ServiceBody;
        // 서버 내부 오류는 단계·DB 오류 코드를 함께 보여 준다 (원인 파악용, 민감 정보 없음)
        if (!body.ok && body.code === 'INTERNAL' && body.stage) {
          return { ...body, error: `${body.error} (${body.stage}${body.dbCode ? ` · ${body.dbCode}` : ''})` };
        }
        return body;
      } catch {
        return { ok: false, code: 'REJECTED', error: '서버 응답을 해석하지 못했습니다.' };
      }
    }
    throw error;
  }

  const displayChannel = (sessionId: string) => {
    const topic = `display:${sessionId}`;
    const existing = client.getChannels().find((c) => c.topic === `realtime:${topic}`);
    if (existing) return existing;
    const ch = client.channel(topic);
    ch.subscribe();
    return ch;
  };

  return {
    sendCommand: (payload) => invoke(payload),
    sendReset: (sessionId) => invoke({ sessionId, action: 'reset' }),
    async loadEvents(sessionId) {
      const { data, error } = await client.from('game_events').select('body')
        .eq('session_id', sessionId).order('seq', { ascending: true }).range(0, 9_999);
      if (error) throw error;
      return ((data ?? []) as { body: GameEvent }[]).map((r) => r.body);
    },
    subscribeEvents(sessionId, onEvent, onStatus) {
      const channel = client
        .channel(`ops:${sessionId}:${crypto.randomUUID()}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'game_events', filter: `session_id=eq.${sessionId}` },
          (payload) => onEvent((payload.new as { body: GameEvent }).body))
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'game_events' }, () => onStatus('reset'))
        .subscribe((status) => onStatus(status === 'SUBSCRIBED' ? 'live' : 'reconnecting'));
      return () => { void client.removeChannel(channel); };
    },
    broadcastSkip(sessionId) {
      void displayChannel(sessionId).send({ type: 'broadcast', event: 'skip-travel', payload: {} });
    },
    broadcastQr(sessionId, visible) {
      void displayChannel(sessionId).send({ type: 'broadcast', event: 'qr', payload: { visible } });
    },
    releaseParticipant: (sessionId, participantId, commandId) => invoke({ sessionId, action: 'release', participantId, commandId }),
    async loadDevices(sessionId) {
      const { data, error } = await client.from('participant_devices').select('participant_id, created_at')
        .eq('session_id', sessionId).is('revoked_at', null);
      if (error) throw error;
      return ((data ?? []) as { participant_id: string; created_at: string }[])
        .map((r) => ({ participantId: r.participant_id, createdAt: r.created_at }));
    },
    subscribePublicState(sessionId, onChange) {
      // 공개 화면과 같은 테이블 구독 (anon도 읽을 수 있는 public_states): 휴대폰 입장 등 다른 경로의 변경 신호
      const channel = client
        .channel(`ops-public:${sessionId}:${crypto.randomUUID()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'public_states', filter: `session_id=eq.${sessionId}` }, () => onChange())
        .subscribe();
      return () => { void client.removeChannel(channel); };
    },
    subscribeDevices(sessionId, onChange) {
      const channel = client
        .channel(`devices:${sessionId}:${crypto.randomUUID()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'participant_devices', filter: `session_id=eq.${sessionId}` }, () => onChange())
        .subscribe((status) => { if (status === 'SUBSCRIBED') onChange(); });
      return () => { void client.removeChannel(channel); };
    },
  };
}
