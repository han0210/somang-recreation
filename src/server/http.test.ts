/** Edge Function HTTP 처리 테스트: CORS, 인증 헤더, 운영자 확인, 응답 형식 */
import { describe, expect, it } from 'vitest';
import { ctx } from '../game/testFixtures';
import type { GameRepository } from './commandService';
import { type HttpDeps, handleHttpRequest, handleJoinHttpRequest } from './http';
import { memoryJoinRepo } from './testing/memoryJoinRepo';
import { DbError } from './supabaseAdapters';

const SESSION = '11111111-1111-4111-8111-111111111111';
const repo: GameRepository = {
  loadContent: async () => ctx, loadEvents: async () => [], appendEvent: async () => 'ok', resetSession: async () => {}, revokeDevices: async () => 0,
};
const deps = (over: Partial<HttpDeps> = {}): HttpDeps => ({
  repo,
  getUserId: async (token) => (token === 'op-token' ? 'op-1' : token === 'user-token' ? 'u-2' : null),
  isOperator: async (userId) => userId === 'op-1',
  allowedOrigin: 'https://somang.example',
  now: () => 1,
  ...over,
});
const post = (body: unknown, token?: string) => new Request('https://fn.example/game-command', {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin: 'https://somang.example', ...(token ? { authorization: `Bearer ${token}` } : {}) },
  body: JSON.stringify(body),
});
const body = { sessionId: SESSION, command: { type: 'BOARD', participantId: 'p1', commandId: 'c1' } };

describe('handleHttpRequest', () => {
  it('OPTIONS 사전 요청에 CORS 헤더로 응답', async () => {
    const r = await handleHttpRequest(new Request('https://fn.example', { method: 'OPTIONS' }), deps());
    expect(r.status).toBe(204);
    expect(r.headers.get('access-control-allow-origin')).toBe('https://somang.example');
    expect(r.headers.get('access-control-allow-headers')).toMatch(/authorization/i);
  });
  it('POST 외 메서드는 405', async () => {
    expect((await handleHttpRequest(new Request('https://fn.example', { method: 'GET' }), deps())).status).toBe(405);
  });
  it('토큰이 없거나 잘못되면 401', async () => {
    expect((await handleHttpRequest(post(body), deps())).status).toBe(401);
    expect((await handleHttpRequest(post(body, 'bad'), deps())).status).toBe(401);
  });
  it('운영자가 아닌 사용자는 403', async () => {
    expect((await handleHttpRequest(post(body, 'user-token'), deps())).status).toBe(403);
  });
  it('운영자 명령은 200과 JSON 본문', async () => {
    const r = await handleHttpRequest(post(body, 'op-token'), deps());
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toMatch(/json/);
    expect(await r.json()).toMatchObject({ ok: true, seq: 1 });
  });
  it('JSON이 아닌 본문은 400', async () => {
    const req = new Request('https://fn.example', { method: 'POST', headers: { authorization: 'Bearer op-token' }, body: '{oops' });
    expect((await handleHttpRequest(req, deps())).status).toBe(400);
  });
  it('저장소 오류는 500이며 내부 메시지를 노출하지 않는다', async () => {
    const broken: GameRepository = { ...repo, loadContent: async () => { throw new Error('db password=xyz'); } };
    const r = await handleHttpRequest(post(body, 'op-token'), deps({ repo: broken }));
    expect(r.status).toBe(500);
    expect(await r.text()).not.toContain('password');
  });
  it('DB 오류는 단계와 SQLSTATE만 알려 준다 (메시지는 숨김)', async () => {
    const failing = deps({ isOperator: async () => { throw new DbError('isOperator', '42501', 'permission denied for table operators'); } });
    const r = await handleHttpRequest(post(body, 'op-token'), failing);
    expect(r.status).toBe(500);
    const json = await r.json();
    expect(json).toMatchObject({ ok: false, code: 'INTERNAL', stage: 'isOperator', dbCode: '42501' });
    expect(JSON.stringify(json)).not.toContain('permission denied');
  });
});

describe('handleJoinHttpRequest (참가자, 로그인 없음)', () => {
  const joinDeps = () => ({ repo: memoryJoinRepo().repo, allowedOrigin: 'https://somang.example', now: () => 1 });
  const joinPost = (b: unknown) => new Request('https://fn.example/participant-join', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b),
  });
  it('사용자 토큰 없이 이름 조회가 된다', async () => {
    const r = await handleJoinHttpRequest(joinPost({ sessionId: SESSION, action: 'lookup', name: '김하늘' }), joinDeps());
    expect(r.status).toBe(200);
    expect(r.headers.get('access-control-allow-origin')).toBe('https://somang.example');
  });
  it('게임 명령은 받지 않는다 (400)', async () => {
    const r = await handleJoinHttpRequest(joinPost({ sessionId: SESSION, action: 'command', command: { type: 'START_GAME', commandId: 'x' } }), joinDeps());
    expect(r.status).toBe(400);
  });
  it('OPTIONS 204, GET 405, JSON 아님 400', async () => {
    expect((await handleJoinHttpRequest(new Request('https://fn.example', { method: 'OPTIONS' }), joinDeps())).status).toBe(204);
    expect((await handleJoinHttpRequest(new Request('https://fn.example', { method: 'GET' }), joinDeps())).status).toBe(405);
    expect((await handleJoinHttpRequest(new Request('https://fn.example', { method: 'POST', body: '{x' }), joinDeps())).status).toBe(400);
  });
  it('내부 오류는 500, 단계·코드만', async () => {
    const deps = joinDeps();
    deps.repo.loadContent = async () => { throw new DbError('loadContent', '42501', 'permission denied secret detail'); };
    const r = await handleJoinHttpRequest(joinPost({ sessionId: SESSION, action: 'lookup', name: '김하늘' }), deps);
    expect(r.status).toBe(500);
    const text = await r.text();
    expect(text).toContain('loadContent');
    expect(text).not.toContain('secret detail');
  });
});
