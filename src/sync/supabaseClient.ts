/**
 * 브라우저용 Supabase 클라이언트 (anon/publishable 키만 사용).
 * 권한은 키가 아니라 로그인 토큰 + RLS + Edge Function 운영자 확인으로 결정된다.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { isBrowserSafeKey } from './supabaseKey';

let client: SupabaseClient | null | undefined;

/**
 * VITE_SUPABASE_ANON_KEY에는 새 형식 publishable 키(sb_publishable_…) 또는 기존 anon 키를 넣는다.
 * 비밀 키(sb_secret_…, service_role)는 거부한다 (빌드 단계에서도 vite.config.ts가 막음).
 */
function browserConfig(): { url: string; key: string } | null {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  if (!isBrowserSafeKey(key)) {
    console.error('[supabase] VITE_SUPABASE_ANON_KEY는 publishable(또는 anon) 키여야 합니다. 서버 모드를 끕니다.');
    return null;
  }
  return { url, key };
}

/** 환경 변수가 올바르게 설정되었을 때만 서버 모드 */
export function isServerMode(): boolean {
  return browserConfig() !== null;
}

export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  const config = browserConfig();
  client = config ? createClient(config.url, config.key, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
  return client;
}
