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
      // 같은 토픽에서 공개 상태 변경(postgres_changes)과 운영자의 연출 방송(broadcast)을 함께 받는다
      const channel = client
        .channel(`display:${sessionId}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'public_states', filter: `session_id=eq.${sessionId}` },
          (payload) => {
            const row = payload.new as Partial<PublicStateRow>;
            if (row && row.view && row.updated_at) handlers.onState(row as PublicStateRow);
          })
        .on('broadcast', { event: 'skip-travel' }, () => handlers.onSkip())
        .subscribe((status) => handlers.onStatus(status === 'SUBSCRIBED' ? 'live' : 'reconnecting'));
      return () => { void client.removeChannel(channel); };
    },
  };
}
