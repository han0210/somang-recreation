/** 공개 화면 Realtime 구독 테스트: StrictMode처럼 구독→해제→재구독해도 오류 없이 동작 (실제 장애 재현) */
import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { createSupabasePublicApi } from './supabasePublicApi';
import { createFakeRealtimeClient } from './testing/fakeRealtimeClient';

const SESSION = 'e0692227-7ebc-4b41-a9be-ec8f4b61b463';
const handlers = () => {
  const log: string[] = [];
  return { log, h: { onState: () => log.push('state'), onSkip: () => log.push('skip'), onStatus: (s: string) => log.push(s) } };
};

describe('createSupabasePublicApi.subscribe', () => {
  it('구독 → 해제 → 즉시 재구독(StrictMode 재마운트)해도 예외 없이 다시 구독된다', () => {
    const fake = createFakeRealtimeClient();
    const api = createSupabasePublicApi(fake.client as unknown as SupabaseClient, '');
    const first = handlers();
    const off = api.subscribe(SESSION, first.h);
    off();
    const second = handlers();
    expect(() => api.subscribe(SESSION, second.h)).not.toThrow();
    expect(second.log).toContain('live');
  });

  it('같은 화면에서 두 번 구독해도(해제 전) 공개 상태 채널은 서로 다른 이름이다', () => {
    const fake = createFakeRealtimeClient();
    const api = createSupabasePublicApi(fake.client as unknown as SupabaseClient, '');
    api.subscribe(SESSION, handlers().h);
    expect(() => api.subscribe(SESSION, handlers().h)).not.toThrow();
    const stateTopics = fake.created.filter((t) => t.startsWith(`display-state:${SESSION}`));
    expect(new Set(stateTopics).size).toBe(2);
  });

  it('공개 상태 변경과 이동 건너뛰기 방송을 전달한다', () => {
    const fake = createFakeRealtimeClient();
    const api = createSupabasePublicApi(fake.client as unknown as SupabaseClient, '');
    const { log, h } = handlers();
    api.subscribe(SESSION, h);
    const stateCh = fake.channels.find((c) => c.topic.startsWith(`realtime:display-state:${SESSION}`))!;
    stateCh.handlers.find((x) => x.type === 'postgres_changes')!.cb({ new: { view: { phase: 'lobby' }, updated_at: '2026-10-30T00:00:00Z' } });
    const skipCh = fake.channels.find((c) => c.topic === `realtime:display:${SESSION}`)!;
    skipCh.handlers.find((x) => x.type === 'broadcast')!.cb({});
    expect(log).toEqual(['live', 'state', 'skip']);
  });
});
