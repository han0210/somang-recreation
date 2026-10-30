/** Supabase 어댑터 테스트: 가짜 클라이언트로 쿼리·오류 변환을 확인한다 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { ctx } from '../game/testFixtures';
import type { GameEvent } from '../game/types';
import { createSupabaseAuth, createSupabaseJoinRepository, createSupabaseRepository } from './supabaseAdapters';

type Result = { data: unknown; error: { message: string; code?: string } | null };

/** select 체인을 흉내 내는 가짜 클라이언트. 호출 기록을 남긴다 */
function fakeClient(results: { from?: Record<string, Result>; rpc?: Result; user?: { id: string } | null; userError?: boolean }) {
  const calls: string[] = [];
  const chain = (table: string) => {
    const r = results.from?.[table] ?? { data: null, error: null };
    const q: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'order', 'range', 'is', 'update', 'insert']) q[m] = (...args: unknown[]) => { calls.push(`${table}.${m}(${JSON.stringify(args)})`); return q; };
    q.maybeSingle = async () => r;
    q.then = (resolve: (v: Result) => void) => resolve(r);
    return q;
  };
  const client = {
    from: chain,
    rpc: async (fn: string, args: unknown) => { calls.push(`rpc.${fn}(${JSON.stringify(args)})`); return results.rpc ?? { data: null, error: null }; },
    auth: { getUser: async () => (results.userError ? { data: { user: null }, error: { message: 'bad' } } : { data: { user: results.user ?? null }, error: null }) },
  };
  return { client: client as unknown as SupabaseClient, calls };
}

const event = { type: 'BOARD', participantId: 'p1', seq: 1, at: 5, commandId: 'c1' } as GameEvent;
const view = { phase: 'lobby' } as never;

describe('createSupabaseRepository', () => {
  it('콘텐츠를 읽고 형식을 확인한다', async () => {
    const ok = fakeClient({ from: { game_content: { data: { content: ctx }, error: null } } });
    expect(await createSupabaseRepository(ok.client).loadContent('s')).toEqual(ctx);
    const none = fakeClient({ from: { game_content: { data: null, error: null } } });
    expect(await createSupabaseRepository(none.client).loadContent('s')).toBeNull();
    const broken = fakeClient({ from: { game_content: { data: { content: { questions: 'x' } }, error: null } } });
    await expect(createSupabaseRepository(broken.client).loadContent('s')).rejects.toThrow(/invalid shape/);
  });
  it('이벤트를 seq 순서로 읽는다', async () => {
    const f = fakeClient({ from: { game_events: { data: [{ body: event }], error: null } } });
    expect(await createSupabaseRepository(f.client).loadEvents('s')).toEqual([event]);
    expect(f.calls.join()).toMatch(/order\(\["seq",\{"ascending":true\}\]\)/);
  });
  it('이벤트 저장은 RPC 하나로 이벤트와 공개 상태를 함께 넘긴다', async () => {
    const f = fakeClient({});
    expect(await createSupabaseRepository(f.client).appendEvent({ sessionId: 's', event, actor: 'op', view })).toBe('ok');
    expect(f.calls[0]).toMatch(/^rpc\.append_game_event/);
    expect(f.calls[0]).toContain('"p_seq":1');
    expect(f.calls[0]).toContain('"p_command_id":"c1"');
  });
  it('유일 제약 위반(23505)은 conflict, 그 외 오류는 예외', async () => {
    const dup = fakeClient({ rpc: { data: null, error: { code: '23505', message: 'dup' } } });
    expect(await createSupabaseRepository(dup.client).appendEvent({ sessionId: 's', event, actor: 'op', view })).toBe('conflict');
    const other = fakeClient({ rpc: { data: null, error: { code: '42501', message: 'denied' } } });
    await expect(createSupabaseRepository(other.client).appendEvent({ sessionId: 's', event, actor: 'op', view })).rejects.toThrow(/42501/);
  });
});

describe('createSupabaseAuth', () => {
  it('유효한 토큰이면 사용자 ID, 아니면 null', async () => {
    expect(await createSupabaseAuth(fakeClient({ user: { id: 'u1' } }).client).getUserId('t')).toBe('u1');
    expect(await createSupabaseAuth(fakeClient({ userError: true }).client).getUserId('t')).toBeNull();
  });
  it('operators 테이블에 있어야 운영자', async () => {
    expect(await createSupabaseAuth(fakeClient({ from: { operators: { data: { user_id: 'u1' }, error: null } } }).client).isOperator('u1')).toBe(true);
    expect(await createSupabaseAuth(fakeClient({ from: { operators: { data: null, error: null } } }).client).isOperator('u2')).toBe(false);
  });
});

describe('createSupabaseJoinRepository', () => {
  it('기기 등록: 유일 제약 위반(23505)은 conflict', async () => {
    const ok = fakeClient({ from: { participant_devices: { data: null, error: null } } });
    expect(await createSupabaseJoinRepository(ok.client).insertDevice({ sessionId: 's', participantId: 'p1', tokenHash: 'h' })).toBe('ok');
    expect(ok.calls.join()).toContain('participant_devices.insert');
    const dup = fakeClient({ from: { participant_devices: { data: null, error: { code: '23505', message: 'dup' } } } });
    expect(await createSupabaseJoinRepository(dup.client).insertDevice({ sessionId: 's', participantId: 'p1', tokenHash: 'h' })).toBe('conflict');
  });
  it('활성 기기 조회는 해제되지 않은 것만 (revoked_at is null)', async () => {
    const f = fakeClient({ from: { participant_devices: { data: { session_id: 's', participant_id: 'p1', token_hash: 'h', revoked_at: null }, error: null } } });
    expect(await createSupabaseJoinRepository(f.client).activeDeviceFor('s', 'p1')).toMatchObject({ participantId: 'p1', revokedAt: null });
    expect(f.calls.join()).toContain('participant_devices.is(["revoked_at",null])');
  });
  it('운영자 해제는 활성 기기만 revoked_at을 기록하고 개수를 돌려준다', async () => {
    const f = fakeClient({ from: { participant_devices: { data: [{ id: 'a' }], error: null } } });
    expect(await createSupabaseRepository(f.client).revokeDevices('s', 'p1')).toBe(1);
    expect(f.calls.join()).toMatch(/participant_devices\.update\(\[\{"revoked_at":"/);
  });
});
