/**
 * 브라우저용 Supabase 클라이언트 (anon/publishable 키만 사용).
 * 권한은 키가 아니라 로그인 토큰 + RLS + Edge Function 운영자 확인으로 결정된다.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null | undefined;

/** 환경 변수가 둘 다 있을 때만 서버 모드 */
export function isServerMode(): boolean {
  return Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
}

export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  client = url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
  return client;
}
