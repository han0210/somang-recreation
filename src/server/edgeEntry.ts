/**
 * Edge Function 번들 진입점. `npm run build:edge`가 이 파일과 게임 엔진을 하나의 JS로 묶어
 * supabase/functions/_shared/game-server.js를 만든다 (외부 패키지 없음, supabase-js는 함수에서 주입).
 */
export { handleHttpRequest, handleJoinHttpRequest } from './http';
export { createSupabaseAuth, createSupabaseJoinRepository, createSupabaseRepository } from './supabaseAdapters';
export { resolveAdminKey } from './edgeEnv';
