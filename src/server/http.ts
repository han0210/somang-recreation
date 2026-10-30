/**
 * Edge Function HTTP 처리: CORS, Bearer 토큰 → 사용자 확인, 운영자 확인, 명령 처리 위임.
 * Deno(Supabase Edge Runtime)와 Node(테스트) 모두에 있는 표준 Request/Response만 쓴다.
 */
import { type GameRepository, handleGameCommand } from './commandService';
import { handleParticipantJoin, type JoinRepository } from './participantJoin';

export interface HttpDeps {
  repo: GameRepository;
  /** JWT 검증 후 사용자 ID. 익명 키·만료 토큰이면 null */
  getUserId(accessToken: string): Promise<string | null>;
  isOperator(userId: string): Promise<boolean>;
  /** 허용할 웹 출처 (Vercel 주소). 미설정이면 '*' */
  allowedOrigin: string;
  now(): number;
}

function corsHeaders(origin: string): Record<string, string> {
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
    vary: 'origin',
  };
}

function json(status: number, body: unknown, origin: string): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(origin), 'content-type': 'application/json; charset=utf-8' } });
}

export async function handleHttpRequest(req: Request, deps: HttpDeps): Promise<Response> {
  const origin = deps.allowedOrigin;
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) });
  if (req.method !== 'POST') return json(405, { ok: false, code: 'BAD_REQUEST', error: 'POST만 허용됩니다.' }, origin);

  try {
    const token = /^Bearer\s+(.+)$/i.exec(req.headers.get('authorization') ?? '')?.[1] ?? '';
    const userId = token ? await deps.getUserId(token) : null;
    const isOperator = userId ? await deps.isOperator(userId) : false;

    let payload: unknown;
    try {
      payload = await req.json();
    } catch {
      return json(400, { ok: false, code: 'BAD_REQUEST', error: 'JSON 본문이 필요합니다.' }, origin);
    }
    const result = await handleGameCommand({ userId, isOperator, payload, now: deps.now() }, deps.repo);
    return json(result.status, result.body, origin);
  } catch (err) {
    // 내부 오류 내용(쿼리·설정 등)은 응답에 넣지 않고 함수 로그에만 남긴다
    console.error('[game-command] internal error', err);
    // 원인 파악용으로 단계와 DB 오류 코드만 알려 준다 (메시지·쿼리·키는 응답에 넣지 않음)
    const diag = err instanceof Error && 'stage' in err
      ? { stage: String((err as { stage: unknown }).stage), dbCode: (err as { dbCode?: string }).dbCode ?? null }
      : {};
    return json(500, { ok: false, code: 'INTERNAL', error: '서버 오류가 발생했습니다.', ...diag }, origin);
  }
}

export interface JoinHttpDeps {
  repo: JoinRepository;
  allowedOrigin: string;
  now(): number;
}

/**
 * participant-join 함수 HTTP 처리. 로그인 없이 호출되므로 Supabase 사용자 토큰을 요구하지 않는다.
 * 대신 handleParticipantJoin이 이름 일치·기기 토큰·1인 1기기를 서버에서 검증하고, 탑승(BOARD) 외에는 하지 않는다.
 */
export async function handleJoinHttpRequest(req: Request, deps: JoinHttpDeps): Promise<Response> {
  const origin = deps.allowedOrigin;
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) });
  if (req.method !== 'POST') return json(405, { ok: false, code: 'BAD_REQUEST', error: 'POST만 허용됩니다.' }, origin);
  try {
    let payload: unknown;
    try {
      payload = await req.json();
    } catch {
      return json(400, { ok: false, code: 'BAD_REQUEST', error: 'JSON 본문이 필요합니다.' }, origin);
    }
    const result = await handleParticipantJoin({ payload, now: deps.now() }, deps.repo);
    return json(result.status, result.body, origin);
  } catch (err) {
    console.error('[participant-join] internal error', err);
    const diag = err instanceof Error && 'stage' in err
      ? { stage: String((err as { stage: unknown }).stage), dbCode: (err as { dbCode?: string }).dbCode ?? null }
      : {};
    return json(500, { ok: false, code: 'INTERNAL', error: '서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.', ...diag }, origin);
  }
}
