/** Edge Function 관리자 키 선택 테스트 (가짜 값만 사용) */
import { describe, expect, it } from 'vitest';
import { resolveAdminKey } from './edgeEnv';

const env = (vars: Record<string, string>) => (name: string) => vars[name];

describe('resolveAdminKey', () => {
  it('새 형식: SUPABASE_SECRET_KEYS JSON의 default 키를 쓴다', () => {
    expect(resolveAdminKey(env({ SUPABASE_SECRET_KEYS: '{"default":"sb_secret_A","other":"sb_secret_B"}', SUPABASE_SERVICE_ROLE_KEY: 'legacy' })))
      .toBe('sb_secret_A');
  });
  it('default가 없으면 첫 번째 키', () => {
    expect(resolveAdminKey(env({ SUPABASE_SECRET_KEYS: '{"main":"sb_secret_M"}' }))).toBe('sb_secret_M');
  });
  it('새 형식이 없거나 잘못되면 기존 SUPABASE_SERVICE_ROLE_KEY', () => {
    expect(resolveAdminKey(env({ SUPABASE_SERVICE_ROLE_KEY: 'legacy-key' }))).toBe('legacy-key');
    expect(resolveAdminKey(env({ SUPABASE_SECRET_KEYS: 'not json', SUPABASE_SERVICE_ROLE_KEY: 'legacy-key' }))).toBe('legacy-key');
  });
  it('둘 다 없으면 오류 (키 값은 메시지에 넣지 않음)', () => {
    expect(() => resolveAdminKey(env({}))).toThrow(/SUPABASE_SECRET_KEYS/);
  });
});
