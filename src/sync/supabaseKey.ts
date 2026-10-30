/**
 * Supabase API 키 종류 판별 (브라우저에 넣어도 되는 키인지 확인).
 * - 새 형식: sb_publishable_… (브라우저용) / sb_secret_… (서버 전용, RLS 우회)
 * - 기존 형식: JWT의 role 값이 anon(브라우저용) / service_role(서버 전용)
 * 비밀 키가 VITE_ 환경 변수에 잘못 들어가면 번들에 그대로 포함되므로 빌드와 실행 시 모두 거부한다.
 */
export type SupabaseKeyKind = 'publishable' | 'secret' | 'legacy-anon' | 'legacy-service-role' | 'unknown';

function jwtRole(key: string): string | null {
  const parts = key.split('.');
  if (parts.length !== 3 || !parts[0]!.startsWith('eyJ')) return null;
  try {
    const b64 = parts[1]!.replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='))) as { role?: unknown };
    return typeof payload.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}

export function classifySupabaseKey(key: string): SupabaseKeyKind {
  if (key.startsWith('sb_publishable_')) return 'publishable';
  if (key.startsWith('sb_secret_')) return 'secret';
  const role = jwtRole(key);
  if (role === 'anon') return 'legacy-anon';
  if (role === 'service_role') return 'legacy-service-role';
  return 'unknown';
}

export function isBrowserSafeKey(key: string): boolean {
  const kind = classifySupabaseKey(key);
  return kind === 'publishable' || kind === 'legacy-anon';
}
