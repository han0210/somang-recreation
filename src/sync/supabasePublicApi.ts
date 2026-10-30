/** 공개 화면용 Supabase 읽기 API (anon 권한: public_states·game_sessions 읽기만 가능) */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { PublicStateApi, PublicStateRow } from './realtimePublicTransport';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function createSupabasePublicApi(client: SupabaseClient, search = window.location.search): PublicStateApi {
  return {
    async resolveSessionId() {
      const fromUrl = new URLSearchParams(search).get('session');
      if (fromUrl && UUID.test(fromUrl)) return fromUrl;
      const { data, error } = await client.from('game_sessions').select('id').eq('is_active', true).maybeSingle();
      if (error) throw error;
      return (data as { id: string } | null)?.id ?? null;
    },
    async fetchState(sessionId) {
      const { data, error } = await client.from('public_states').select('view, updated_at').eq('session_id', sessionId).maybeSingle();
      if (error) throw error;
      return (data as PublicStateRow | null) ?? null;
    },
    subscribe(sessionId, handlers) {
      // 공개 상태 변경: 구독마다 고유 채널 이름 (supabase-js는 같은 이름이면 기존 채널을 돌려주고,
      // 구독된 채널에 .on()을 더하면 예외 → React 재마운트 시 공개 화면이 멈추던 원인)
      const stateChannel = client
        .channel(`display-state:${sessionId}:${crypto.randomUUID()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'public_states', filter: `session_id=eq.${sessionId}` },
          (payload) => {
            const row = payload.new as Partial<PublicStateRow>;
            if (row && row.view && row.updated_at) handlers.onState(row as PublicStateRow);
          })
        .subscribe((status) => handlers.onStatus(status === 'SUBSCRIBED' ? 'live' : 'reconnecting'));

      // 운영자의 연출 방송(이동 건너뛰기): 운영자와 같은 이름이어야 하므로, 남아 있는 이전 채널을 정리한 뒤 만든다.
      // 실패해도 공개 상태 수신에는 영향이 없도록 분리한다.
      const topic = `display:${sessionId}`;
      let skipChannel: ReturnType<SupabaseClient['channel']> | null = null;
      try {
        const stale = client.getChannels().find((c) => c.topic === `realtime:${topic}`);
        if (stale) void client.removeChannel(stale);
        skipChannel = client.channel(topic)
          .on('broadcast', { event: 'skip-travel' }, () => handlers.onSkip())
          .on('broadcast', { event: 'qr' }, ({ payload }) => handlers.onQr?.(!!(payload as { visible?: unknown })?.visible))
          .subscribe();
      } catch (err) {
        console.error('[display] 연출 방송 채널을 열지 못했습니다 (공개 상태 수신은 계속됩니다).', err);
      }
      return () => {
        void client.removeChannel(stateChannel);
        if (skipChannel) void client.removeChannel(skipChannel);
      };
    },
  };
}
