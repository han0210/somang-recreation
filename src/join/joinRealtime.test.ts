/**
 * 포털 입장 → 공개 화면 실시간 반영 (서버 처리 → public_states 갱신 → Realtime 수신)
 * 서버는 handleParticipantJoin, 공개 화면은 실제 createPublicSource + Realtime 전송 계층을 사용한다.
 */
import { describe, expect, it } from 'vitest';
import { BOARDING_DOOR_X as PORTAL_X } from '../lobby/geometry'; // 처음 로비 탑승 자리 = 객차 문 (2026-11-12)
import { handleParticipantJoin } from '../server/participantJoin';
import { memoryJoinRepo } from '../server/testing/memoryJoinRepo';
import { createPublicSource } from '../sync/publicChannel';
import { createRealtimePublicTransport, type PublicStateApi, type PublicStateRow } from '../sync/realtimePublicTransport';

const SESSION = '11111111-1111-4111-8111-111111111111';

describe('QR 탑승 실시간 반영', () => {
  it('참가자가 포털로 입장하면 공개 화면 입장 인원이 즉시 늘고, 정답은 전달되지 않는다', async () => {
    const server = memoryJoinRepo();
    let push: ((row: PublicStateRow) => void) | null = null;
    let clock = 0;
    const api: PublicStateApi = {
      resolveSessionId: async () => SESSION,
      fetchState: async () => null,
      subscribe(_id, h) { push = h.onState; h.onStatus('live'); return () => {}; },
    };
    const display = createPublicSource({ transport: createRealtimePublicTransport(api) });
    await new Promise((r) => setTimeout(r, 0));

    const confirmed = await handleParticipantJoin({ payload: { sessionId: SESSION, action: 'confirm', participantId: 'p2', name: '이바다' }, now: 1 }, server.repo);
    expect(server.views).toHaveLength(0); // 이름 확인만으로는 공개 상태가 바뀌지 않는다
    const { deviceToken } = confirmed.body as { deviceToken: string };
    const r = await handleParticipantJoin({ payload: { sessionId: SESSION, action: 'enter', deviceToken, x: PORTAL_X }, now: 2 }, server.repo);
    expect(r.status).toBe(200);
    // DB의 append_game_event가 public_states를 갱신하면 Realtime이 새 행을 보낸다
    push!({ view: server.views.at(-1)!, updated_at: new Date(Date.UTC(2026, 10, 14, 10, 0, ++clock)).toISOString() });

    const view = display.getView();
    expect(view.participants.filter((p) => p.boarded).map((p) => p.id)).toEqual(['p2']);
    expect(JSON.stringify(view)).not.toContain('최은혜');
  });
});
