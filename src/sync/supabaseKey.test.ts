/** Supabase 키 종류 판별 테스트 (가짜 키만 사용) */
import { describe, expect, it } from 'vitest';
import { classifySupabaseKey, isBrowserSafeKey } from './supabaseKey';

/** 서명 없는 가짜 JWT (형식만 흉내) */
const fakeJwt = (payload: object) =>
  ['eyJhbGciOiJIUzI1NiJ9', btoa(JSON.stringify(payload)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'), 'sig'].join('.');

describe('classifySupabaseKey', () => {
  it.each([
    ['sb_publishable_abc123', 'publishable'],
    ['sb_secret_abc123', 'secret'],
    [fakeJwt({ role: 'anon' }), 'legacy-anon'],
    [fakeJwt({ role: 'service_role' }), 'legacy-service-role'],
    [fakeJwt({ role: 'authenticated' }), 'unknown'],
    ['eyJ.not-base64.x', 'unknown'],
    ['', 'unknown'],
    ['hello', 'unknown'],
  ])('%s → %s', (key, kind) => {
    expect(classifySupabaseKey(key)).toBe(kind);
  });

  it('브라우저에는 publishable·legacy anon 키만 허용', () => {
    expect(isBrowserSafeKey('sb_publishable_x')).toBe(true);
    expect(isBrowserSafeKey(fakeJwt({ role: 'anon' }))).toBe(true);
    expect(isBrowserSafeKey('sb_secret_x')).toBe(false);
    expect(isBrowserSafeKey(fakeJwt({ role: 'service_role' }))).toBe(false);
    expect(isBrowserSafeKey('random')).toBe(false);
  });
});
