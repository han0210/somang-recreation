/** 운영자용 Supabase API: 명령은 Edge Function, 로그 읽기·구독은 운영자 RLS 권한으로 */
import { FunctionsHttpError, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type { GameEvent } from '../game/types';
import type { ServiceBody } from '../server/commandService';
import type { RemoteApi } from './remoteHostStore';

export function createSupabaseRemoteApi(client: SupabaseClient): RemoteApi {
  const displayChannels = new Map<string, RealtimeChannel>();

  /** 4xx·5xx는 서버가 보낸 JSON 본문을 그대로 돌려주고, 네트워크 오류만 throw (재시도 대상) */
  async function invoke(body: Record<string, unknown>): Promise<ServiceBody> {
    const { data, error } = await client.functions.invoke('game-command', { body });
    if (!error) return data as ServiceBody;
    if (error instanceof FunctionsHttpError) {
      try {
        return (await (error.context as Response).json()) as ServiceBody;
      } catch {
        return { ok: false, code: 'REJECTED', error: '서버 응답을 해석하지 못했습니다.' };
      }
    }
    throw error;
  }

  const displayChannel = (sessionId: string) => {
    let ch = displayChannels.get(sessionId);
    if (!ch) {
      ch = client.channel(`display:${sessionId}`);
      ch.subscribe();
      displayChannels.set(sessionId, ch);
    }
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
        .channel(`ops:${sessionId}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'game_events', filter: `session_id=eq.${sessionId}` },
          (payload) => onEvent((payload.new as { body: GameEvent }).body))
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'game_events' }, () => onStatus('reset'))
        .subscribe((status) => onStatus(status === 'SUBSCRIBED' ? 'live' : 'reconnecting'));
      return () => { void client.removeChannel(channel); };
    },
    broadcastSkip(sessionId) {
      void displayChannel(sessionId).send({ type: 'broadcast', event: 'skip-travel', payload: {} });
    },
  };
}
