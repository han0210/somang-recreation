/**
 * 공식 행사 세션: 등록 SQL과 QR 본인 확인이 공식 명단으로만 동작하는지 확인.
 */
import { describe, expect, it } from 'vitest';
import { officialContent } from '../data/officialRoster';
import { BOARDING_DOOR_X as PORTAL_X } from '../lobby/geometry'; // 처음 로비 탑승 자리 = 객차 문
import { buildSeedSql } from './contentSeed';
import { handleParticipantJoin } from './participantJoin';
import { memoryJoinRepo } from './testing/memoryJoinRepo';

const SESSION = '22222222-2222-4222-8222-222222222222';
const call = (repo: ReturnType<typeof memoryJoinRepo>['repo'], payload: Record<string, unknown>) =>
  handleParticipantJoin({ payload: { sessionId: SESSION, ...payload }, now: 1 }, repo);

describe('공식 세션 등록 SQL', () => {
  it('새 세션을 만들고 이전 활성 세션은 비활성화만 한다 (삭제 없음), 초기 공개 상태는 전원 0점·미입장', () => {
    const sql = buildSeedSql(officialContent(), { sessionId: SESSION, title: 'Patience of hope' });
    expect(sql).toContain('update public.game_sessions set is_active = false where is_active;');
    expect(sql).toContain(`insert into public.game_sessions (id, title, is_active) values ('${SESSION}', 'Patience of hope', true);`);
    expect(sql).not.toMatch(/\bdelete\b|\btruncate\b|\bdrop\b/i);
    expect(sql).not.toMatch(/game_events|participant_devices/); // 이전 기록·기기 토큰을 가져오지 않음
    const view = JSON.parse(sql.match(/insert into public\.public_states \(session_id, seq, view\) values \('[^']+', 0, '(.+)'::jsonb\);/)![1]!.replace(/''/g, "'"));
    expect(view.participants).toHaveLength(20);
    expect(view.participants.every((p: { points: number; boarded: boolean }) => p.points === 0 && !p.boarded && !('level' in p) && !('exp' in p))).toBe(true);
    expect(view.answer).toBeNull();
  });
});

describe('공식 명단으로 QR 본인 확인', () => {
  it('공식 이름은 정확한 참가자로 확인 (공백 정규화 포함)', async () => {
    const { repo } = memoryJoinRepo(officialContent());
    const a = await call(repo, { action: 'lookup', name: '유영훈' });
    expect(a.body).toMatchObject({ ok: true, candidates: [{ participantId: 'b01', name: '유영훈', entered: false }] });
    const b = await call(repo, { action: 'lookup', name: ' 이 혜진 ' });
    expect(b.body).toMatchObject({ ok: true, candidates: [{ participantId: 's10', name: '이혜진' }] });
  });
  it('명단에 없는 이름·데모 이름은 거절', async () => {
    const { repo } = memoryJoinRepo(officialContent());
    for (const name of ['홍길동', '김민준', '김하늘']) {
      const r = await call(repo, { action: 'lookup', name });
      expect(r.status).toBe(404);
      expect(r.body).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    }
  });
  it('20명 모두 이름 확인 → 포털 입장이 각각 한 번씩, 재접속해도 같은 참가자', async () => {
    const content = officialContent();
    const { repo, events, devices } = memoryJoinRepo(content);
    for (const p of content.participants) {
      const c = await call(repo, { action: 'confirm', participantId: p.id, name: p.name });
      const token = (c.body as { deviceToken: string }).deviceToken;
      expect((await call(repo, { action: 'enter', deviceToken: token, x: PORTAL_X })).status).toBe(200);
      const again = await call(repo, { action: 'confirm', participantId: p.id, name: p.name, deviceToken: token });
      expect(again.body).toMatchObject({ ok: true, participant: { id: p.id }, entered: true });
    }
    expect(events.filter((e) => e.type === 'BOARD')).toHaveLength(20);
    expect(new Set(events.map((e) => (e as { participantId: string }).participantId)).size).toBe(20);
    expect(devices).toHaveLength(20);
  });
});
