/**
 * QR 참가자 탑승 서버 로직 테스트 (participant-join).
 * TC-001 정상 등록 / TC-002 없는 이름 / TC-003 공백 정규화 / TC-004 중복 탑승 / TC-005 재접속 / TC-006 동명이인
 */
import { describe, expect, it } from 'vitest';
import { ctx } from '../game/testFixtures';
import type { GameContext, GameEvent } from '../game/types';
import type { AppendInput } from './commandService';
import { handleParticipantJoin, hashToken, type DeviceRow, type JoinRepository, normalizeName } from './participantJoin';

const SESSION = '11111111-1111-4111-8111-111111111111';

export function memoryJoinRepo(content: GameContext | null = ctx) {
  const events: GameEvent[] = [];
  const views: AppendInput['view'][] = [];
  const devices: DeviceRow[] = [];
  const repo: JoinRepository = {
    loadContent: async () => content,
    loadEvents: async () => [...events],
    async appendEvent({ event, view }) {
      if (events.some((e) => e.seq === event.seq || (event.commandId && e.commandId === event.commandId))) return 'conflict';
      events.push(event);
      views.push(view);
      return 'ok';
    },
    findDeviceByHash: async (_s, tokenHash) => devices.find((d) => d.tokenHash === tokenHash && !d.revokedAt) ?? null,
    activeDeviceFor: async (_s, participantId) => devices.find((d) => d.participantId === participantId && !d.revokedAt) ?? null,
    async insertDevice(row) {
      if (devices.some((d) => d.participantId === row.participantId && !d.revokedAt)) return 'conflict';
      devices.push({ ...row, revokedAt: null });
      return 'ok';
    },
  };
  return { repo, events, views, devices };
}

const call = (repo: JoinRepository, payload: Record<string, unknown>) =>
  handleParticipantJoin({ payload: { sessionId: SESSION, ...payload }, now: 1000 }, repo);

describe('이름 조회 (lookup)', () => {
  it('명단의 이름이면 후보를 돌려준다 (공백·유니코드 정규화)', async () => {
    const { repo } = memoryJoinRepo();
    const r = await call(repo, { action: 'lookup', name: ' 김 하늘 ' });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: true, candidates: [{ participantId: 'p1', name: '김하늘', boarded: false, claimed: false }] });
    expect(normalizeName('김 하늘')).toBe(normalizeName('김하늘'));
  });
  it('명단에 없는 이름은 404 (다른 이름을 추천하지 않음)', async () => {
    const { repo } = memoryJoinRepo();
    const r = await call(repo, { action: 'lookup', name: '홍길동' });
    expect(r.status).toBe(404);
    expect(JSON.stringify(r.body)).not.toContain('김하늘');
  });
  it('동명이인: 구분 표시가 있으면 후보 여러 명, 없으면 운영자 확인(409)', async () => {
    const withLabels = structuredClone(ctx);
    withLabels.participants.push({ ...withLabels.participants[0]!, id: 'p9', seat: 9, displayName: '김하늘(B)' });
    withLabels.participants[0]!.displayName = '김하늘(A)';
    const a = await call(memoryJoinRepo(withLabels).repo, { action: 'lookup', name: '김하늘' });
    expect(a.status).toBe(200);
    expect((a.body as { candidates: unknown[] }).candidates).toHaveLength(2);
    const noLabels = structuredClone(ctx);
    noLabels.participants.push({ ...noLabels.participants[0]!, id: 'p9', seat: 9 });
    const b = await call(memoryJoinRepo(noLabels).repo, { action: 'lookup', name: '김하늘' });
    expect(b.status).toBe(409);
    expect(b.body).toMatchObject({ ok: false, code: 'AMBIGUOUS' });
  });
  it('이름 형식 오류는 400', async () => {
    const { repo } = memoryJoinRepo();
    expect((await call(repo, { action: 'lookup', name: '' })).status).toBe(400);
    expect((await call(repo, { action: 'lookup', name: 'x'.repeat(31) })).status).toBe(400);
  });
});

describe('탑승 확인 (confirm)', () => {
  it('정상 등록: 기기 토큰 발급(해시만 저장) + 엔진 BOARD 기록 + 공개 상태 탑승 반영', async () => {
    const { repo, events, views, devices } = memoryJoinRepo();
    const r = await call(repo, { action: 'confirm', participantId: 'p1', name: '김하늘' });
    expect(r.status).toBe(200);
    const body = r.body as { ok: true; deviceToken: string; participant: { id: string }; boarded: boolean };
    expect(body).toMatchObject({ ok: true, participant: { id: 'p1', name: '김하늘' }, boarded: true });
    expect(body.deviceToken).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(devices[0]!.tokenHash).toBe(await hashToken(body.deviceToken));
    expect(JSON.stringify(devices)).not.toContain(body.deviceToken);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: 'BOARD', participantId: 'p1' });
    expect(views[0]!.participants.find((p) => p.id === 'p1')?.boarded).toBe(true);
  });
  it('이름이 그 참가자와 다르면 탑승 불가 (ID만 알아서는 안 됨)', async () => {
    const { repo, events } = memoryJoinRepo();
    const r = await call(repo, { action: 'confirm', participantId: 'p1', name: '이바다' });
    expect(r.status).toBe(404);
    expect(events).toHaveLength(0);
  });
  it('다른 기기의 중복 탑승은 409, 기록은 그대로', async () => {
    const { repo, events } = memoryJoinRepo();
    await call(repo, { action: 'confirm', participantId: 'p1', name: '김하늘' });
    const second = await call(repo, { action: 'confirm', participantId: 'p1', name: '김하늘' });
    expect(second.status).toBe(409);
    expect(second.body).toMatchObject({ code: 'ALREADY_CLAIMED' });
    expect(events).toHaveLength(1);
  });
  it('같은 기기의 재확인은 같은 결과, 새 기록 없음 (재시도 안전)', async () => {
    const { repo, events } = memoryJoinRepo();
    const first = (await call(repo, { action: 'confirm', participantId: 'p1', name: '김하늘' })).body as { deviceToken: string };
    const again = await call(repo, { action: 'confirm', participantId: 'p1', name: '김하늘', deviceToken: first.deviceToken });
    expect(again.status).toBe(200);
    expect(again.body).toMatchObject({ ok: true, deviceToken: first.deviceToken, boarded: true });
    expect(events).toHaveLength(1);
  });
  it('운영자가 이미 탑승 처리한 참가자도 기기를 연결할 수 있다 (BOARD 중복 없음)', async () => {
    const { repo, events } = memoryJoinRepo();
    events.push({ type: 'BOARD', participantId: 'p1', seq: 1, at: 1 } as GameEvent);
    const r = await call(repo, { action: 'confirm', participantId: 'p1', name: '김하늘' });
    expect(r.status).toBe(200);
    expect(events).toHaveLength(1);
  });
  it('게임이 끝났으면 탑승 불가 (기기도 등록하지 않음)', async () => {
    const finished = memoryJoinRepo();
    finished.events.push({ type: 'START_GAME', seq: 1, at: 1, stageId: 1, toQuestionId: 'q1' } as GameEvent,
      { type: 'FINISH_GAME', seq: 2, at: 2 } as GameEvent);
    const r = await call(finished.repo, { action: 'confirm', participantId: 'p1', name: '김하늘' });
    expect(r.status).toBe(422);
    expect(finished.devices).toHaveLength(0);
  });
});

describe('재접속 (resume)', () => {
  it('저장된 토큰으로 다시 열면 참가자·탑승 상태를 돌려준다', async () => {
    const { repo } = memoryJoinRepo();
    const { deviceToken } = (await call(repo, { action: 'confirm', participantId: 'p1', name: '김하늘' })).body as { deviceToken: string };
    const r = await call(repo, { action: 'resume', deviceToken });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: true, participant: { id: 'p1' }, boarded: true });
  });
  it('모르는·해제된 토큰은 401 (휴대폰은 처음부터 다시)', async () => {
    const { repo, devices } = memoryJoinRepo();
    expect((await call(repo, { action: 'resume', deviceToken: 'x'.repeat(43) })).status).toBe(401);
    const { deviceToken } = (await call(repo, { action: 'confirm', participantId: 'p1', name: '김하늘' })).body as { deviceToken: string };
    devices[0]!.revokedAt = 'now';
    expect((await call(repo, { action: 'resume', deviceToken })).status).toBe(401);
  });
});

describe('권한 경계', () => {
  it('참가자 함수는 탑승 외의 동작을 받지 않는다', async () => {
    const { repo, events } = memoryJoinRepo();
    for (const payload of [{ action: 'command', command: { type: 'GRANT_EXP', participantId: 'p1' } }, { action: 'reset' }, { action: 'release', participantId: 'p1' }, {}]) {
      expect((await call(repo, payload)).status).toBe(400);
    }
    expect(events).toHaveLength(0);
  });
  it('세션 ID 형식 오류·콘텐츠 없음', async () => {
    const { repo } = memoryJoinRepo();
    expect((await handleParticipantJoin({ payload: { sessionId: 'x', action: 'lookup', name: 'a' }, now: 1 }, repo)).status).toBe(400);
    expect((await call(memoryJoinRepo(null).repo, { action: 'lookup', name: '김하늘' })).status).toBe(404);
  });
});
