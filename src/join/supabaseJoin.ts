/** 참가자 페이지의 서버 연결: participant-join 함수 호출, 기기 토큰 저장 (브라우저 localStorage) */
import { FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';
import type { JoinBody } from '../server/participantJoin';
import type { TokenStore } from './joinController';

/** 4xx·5xx는 서버 본문을 그대로, 네트워크 오류만 throw (재시도 화면) */
export function createSupabaseJoinInvoke(client: SupabaseClient) {
  return async (body: Record<string, unknown>): Promise<JoinBody> => {
    const { data, error } = await client.functions.invoke('participant-join', { body });
    if (!error) return data as JoinBody;
    if (error instanceof FunctionsHttpError) {
      try {
        return (await (error.context as Response).json()) as JoinBody;
      } catch {
        return { ok: false, code: 'REJECTED', error: '서버 응답을 해석하지 못했습니다. 운영자에게 문의해 주세요.' };
      }
    }
    throw error;
  };
}

/** 세션별 기기 토큰. 저장이 막힌 브라우저(시크릿 모드 등)에서도 예외 없이 동작 */
export const browserTokenStore: TokenStore = {
  get(sessionId) {
    try { return localStorage.getItem(`somang:join:${sessionId}`); } catch { return null; }
  },
  set(sessionId, token) {
    try { localStorage.setItem(`somang:join:${sessionId}`, token); } catch { /* 저장 불가: 재접속 시 다시 입력 */ }
  },
  clear(sessionId) {
    try { localStorage.removeItem(`somang:join:${sessionId}`); } catch { /* 무시 */ }
  },
};
