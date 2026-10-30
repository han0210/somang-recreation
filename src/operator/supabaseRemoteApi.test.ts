/** 운영자 Realtime 구독 테스트: 같은 세션을 다시 구독해도 채널 이름이 겹치지 않는다 (실제 장애 재현) */
import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { createFakeRealtimeClient } from '../sync/testing/fakeRealtimeClient';
import { createSupabaseRemoteApi } from './supabaseRemoteApi';

const SESSION = 'e0692227-7ebc-4b41-a9be-ec8f4b61b463';

describe('createSupabaseRemoteApi', () => {
  it('이벤트 구독을 두 번 해도(해제 전) 예외가 나지 않는다', () => {
    const fake = createFakeRealtimeClient();
    const api = createSupabaseRemoteApi(fake.client as unknown as SupabaseClient);
    api.subscribeEvents(SESSION, () => {}, () => {});
    expect(() => api.subscribeEvents(SESSION, () => {}, () => {})).not.toThrow();
  });

  it('이동 건너뛰기 방송은 이미 구독된 같은 이름 채널이 있어도 예외 없이 보낸다', () => {
    const fake = createFakeRealtimeClient();
    fake.client.channel(`display:${SESSION}`).subscribe(); // 같은 탭의 다른 연결이 이미 사용 중
    const api = createSupabaseRemoteApi(fake.client as unknown as SupabaseClient);
    expect(() => api.broadcastSkip(SESSION)).not.toThrow();
    expect(fake.channels.find((c) => c.topic === `realtime:display:${SESSION}`)!.sent).toHaveLength(1);
  });
});
