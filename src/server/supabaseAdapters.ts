/**
 * Edge Function용 Supabase 연결 (서비스 롤 클라이언트로 생성).
 * 서비스 롤 키는 Supabase가 함수 실행 환경에만 주입하며, 프론트엔드 코드에는 절대 들어가지 않는다.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { PublicView } from '../game/publicView';
import type { GameContext, GameEvent } from '../game/types';
import type { AppendInput, GameRepository } from './commandService';

const UNIQUE_VIOLATION = '23505';
const MAX_EVENTS = 10_000;

/**
 * DB 오류: 단계(stage)와 SQLSTATE/PostgREST 코드만 응답에 쓰고, 메시지는 함수 로그에만 남긴다.
 */
export class DbError extends Error {
  constructor(readonly stage: string, readonly dbCode: string | undefined, message: string) {
    super(`${stage}: ${dbCode ?? ''} ${message}`);
    this.name = 'DbError';
  }
}

function dbError(where: string, error: { message: string; code?: string }): DbError {
  return new DbError(where, error.code, error.message);
}

/** 저장된 콘텐츠가 엔진이 기대하는 모양인지 최소 확인 */
function isGameContext(v: unknown): v is GameContext {
  if (typeof v !== 'object' || v === null) return false;
  const c = v as Record<string, unknown>;
  return Array.isArray(c.participants) && Array.isArray(c.questions) && Array.isArray(c.stages)
    && typeof c.config === 'object' && c.config !== null;
}

export function createSupabaseRepository(client: SupabaseClient): GameRepository {
  return {
    async loadContent(sessionId) {
      const { data, error } = await client.from('game_content').select('content').eq('session_id', sessionId).maybeSingle();
      if (error) throw dbError('loadContent', error);
      if (!data) return null;
      const content: unknown = (data as { content: unknown }).content;
      if (!isGameContext(content)) throw new Error('loadContent: stored content has an invalid shape');
      return content;
    },
    async loadEvents(sessionId) {
      const { data, error } = await client.from('game_events').select('body')
        .eq('session_id', sessionId).order('seq', { ascending: true }).range(0, MAX_EVENTS - 1);
      if (error) throw dbError('loadEvents', error);
      return ((data ?? []) as { body: GameEvent }[]).map((row) => row.body);
    },
    async appendEvent({ sessionId, event, actor, view }: AppendInput) {
      const { error } = await client.rpc('append_game_event', {
        p_session: sessionId,
        p_seq: event.seq,
        p_command_id: event.commandId ?? null,
        p_type: event.type,
        p_body: event,
        p_actor: actor,
        p_view: view,
      });
      if (!error) return 'ok';
      if (error.code === UNIQUE_VIOLATION) return 'conflict';
      throw dbError('appendEvent', error);
    },
    async resetSession(sessionId: string, view: PublicView) {
      const { error } = await client.rpc('reset_game_session', { p_session: sessionId, p_view: view });
      if (error) throw dbError('resetSession', error);
    },
  };
}

export function createSupabaseAuth(client: SupabaseClient) {
  return {
    /** 토큰을 Supabase Auth로 검증. 익명 키·만료·위조 토큰이면 null */
    async getUserId(accessToken: string): Promise<string | null> {
      try {
        const { data, error } = await client.auth.getUser(accessToken);
        return error ? null : data.user?.id ?? null;
      } catch {
        return null;
      }
    },
    async isOperator(userId: string): Promise<boolean> {
      const { data, error } = await client.from('operators').select('user_id').eq('user_id', userId).maybeSingle();
      if (error) throw dbError('isOperator', error);
      return data !== null;
    },
  };
}
