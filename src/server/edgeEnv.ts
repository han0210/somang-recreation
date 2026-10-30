/**
 * Edge Function 관리자(RLS 우회) 키 선택.
 * Supabase가 함수 실행 환경에 자동으로 넣어 주는 값만 사용한다 (사용자가 직접 설정하지 않음).
 * - 새 형식: SUPABASE_SECRET_KEYS = {"default": "sb_secret_…"} (JSON)
 * - 기존 형식: SUPABASE_SERVICE_ROLE_KEY (JWT, 지원 종료 예정 경로)
 */
export function resolveAdminKey(getEnv: (name: string) => string | undefined): string {
  const raw = getEnv('SUPABASE_SECRET_KEYS');
  if (raw) {
    try {
      const keys = JSON.parse(raw) as Record<string, unknown>;
      const key = keys.default ?? Object.values(keys)[0];
      if (typeof key === 'string' && key) return key;
    } catch {
      // 형식이 잘못되면 기존 키로 넘어간다
    }
  }
  const legacy = getEnv('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  throw new Error('Edge Function admin key not found (SUPABASE_SECRET_KEYS / SUPABASE_SERVICE_ROLE_KEY)');
}
