/**
 * QR 참가자 탑승 서버 로직 테스트 (participant-join).
 * TC-001 정상 등록 / TC-002 없는 이름 / TC-003 공백 정규화 / TC-004 중복 입장 / TC-005 재접속(이름 재입력) / TC-006 동명이인
 * 본인 확인(confirm)과 포털 입장(enter)은 분리된 단계다.
 */
import { describe, expect, it } from 'vitest';
import { ctx } from '../game/testFixtures';
import type { GameEvent } from '../game/types';
import { handleParticipantJoin, hashToken, type JoinRepository, normalizeName } from './participantJoin';
import { memoryJoinRepo } from './testing/memoryJoinRepo';
import { BOARDING_DOOR_X as PORTAL_X, PORTAL_ENTER_RANGE, PORTAL_X as OLD_PORTAL_X } from '../lobby/geometry'; // 처음 로비 탑승 자리 = 객차 문 (2026-11-12)

const SESSION = '11111111-1111-4111-8111-111111111111';

const call = (repo: JoinRepository, payload: Record<string, unknown>) =>
  handleParticipantJoin({ payload: { sessionId: SESSION, ...payload }, now: 1000 }, repo);

describe('이름 조회 (lookup)', () => {
  it('명단의 이름이면 후보를 돌려준다 (공백·유니코드 정규화)', async () => {
    const { repo } = memoryJoinRepo();
    const r = await call(repo, { action: 'lookup', name: ' 김 하늘 ' });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: true, candidates: [{ participantId: 'p1', name: '김하늘', entered: false, claimed: false }] });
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

describe('본인 확인 (confirm): 로비 입장 자격만 부여, 포털 입장(BOARD)은 기록하지 않음', () => {
  it('정상 확인: 기기 토큰 발급(해시만 저장), 게임 기록은 없음', async () => {
    const { repo, events, devices } = memoryJoinRepo();
    const r = await call(repo, { action: 'confirm', participantId: 'p1', name: '김하늘' });
    expect(r.status).toBe(200);
    const body = r.body as { ok: true; deviceToken: string; entered: boolean };
    expect(body).toMatchObject({ ok: true, participant: { id: 'p1', name: '김하늘' }, entered: false });
    expect(body.deviceToken).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(devices[0]!.tokenHash).toBe(await hashToken(body.deviceToken));
    expect(JSON.stringify(devices)).not.toContain(body.deviceToken);
    expect(events).toHaveLength(0);
  });
  it('이름이 그 참가자와 다르면 확인 불가 (ID만 알아서는 안 됨)', async () => {
    const { repo, devices } = memoryJoinRepo();
    const r = await call(repo, { action: 'confirm', participantId: 'p1', name: '이바다' });
    expect(r.status).toBe(404);
    expect(devices).toHaveLength(0);
  });
  it('다른 기기가 이미 연결된 이름은 409', async () => {
    const { repo, devices } = memoryJoinRepo();
    await call(repo, { action: 'confirm', participantId: 'p1', name: '김하늘' });
    const second = await call(repo, { action: 'confirm', participantId: 'p1', name: '김하늘' });
    expect(second.status).toBe(409);
    expect(second.body).toMatchObject({ code: 'ALREADY_CLAIMED' });
    expect(devices).toHaveLength(1);
  });
  it('재접속: 이름을 다시 입력하면 저장된 토큰으로 같은 참가자를 이어 간다 (입장 상태 유지, 새 기록 없음)', async () => {
    const { repo, events, devices } = memoryJoinRepo();
    const first = (await call(repo, { action: 'confirm', participantId: 'p1', name: '김하늘' })).body as { deviceToken: string };
    await call(repo, { action: 'enter', deviceToken: first.deviceToken, x: PORTAL_X });
    const again = await call(repo, { action: 'confirm', participantId: 'p1', name: ' 김 하늘', deviceToken: first.deviceToken });
    expect(again.status).toBe(200);
    expect(again.body).toMatchObject({ ok: true, deviceToken: first.deviceToken, entered: true });
    expect(events).toHaveLength(1);
    expect(devices).toHaveLength(1);
  });
  it('다른 참가자의 토큰으로는 이어 갈 수 없다 (그 이름에 다른 기기가 있으면 409)', async () => {
    const { repo } = memoryJoinRepo();
    const a = (await call(repo, { action: 'confirm', participantId: 'p1', name: '김하늘' })).body as { deviceToken: string };
    await call(repo, { action: 'confirm', participantId: 'p2', name: '이바다' });
    const r = await call(repo, { action: 'confirm', participantId: 'p2', name: '이바다', deviceToken: a.deviceToken });
    expect(r.status).toBe(409);
  });
  it('운영자가 이미 입장 처리한 참가자도 기기를 연결할 수 있다', async () => {
    const { repo, events } = memoryJoinRepo();
    events.push({ type: 'BOARD', participantId: 'p1', seq: 1, at: 1 } as GameEvent);
    const r = await call(repo, { action: 'confirm', participantId: 'p1', name: '김하늘' });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ entered: true });
    expect(events).toHaveLength(1);
  });
  it('게임이 끝났으면 확인 불가 (기기도 등록하지 않음)', async () => {
    const finished = memoryJoinRepo();
    finished.events.push({ type: 'START_GAME', seq: 1, at: 1, stageId: 1, toQuestionId: 'q1' } as GameEvent,
      { type: 'FINISH_GAME', seq: 2, at: 2 } as GameEvent);
    const r = await call(finished.repo, { action: 'confirm', participantId: 'p1', name: '김하늘' });
    expect(r.status).toBe(422);
    expect(finished.devices).toHaveLength(0);
  });
});

describe('포털 입장 (enter)', () => {
  const identify = async (repo: JoinRepository, participantId = 'p1', name = '김하늘') =>
    ((await call(repo, { action: 'confirm', participantId, name })).body as { deviceToken: string }).deviceToken;

  it('포털 근처에서 입장하면 BOARD 1회 기록 + 공개 상태 반영', async () => {
    const { repo, events, views } = memoryJoinRepo();
    const deviceToken = await identify(repo);
    const r = await call(repo, { action: 'enter', deviceToken, x: PORTAL_X + 10 });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: true, participant: { id: 'p1' }, entered: true, alreadyEntered: false });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: 'BOARD', participantId: 'p1' });
    expect(views[0]!.participants.find((p) => p.id === 'p1')?.boarded).toBe(true);
  });
  it('중복 입장 요청은 한 번만 기록 (재시도·연타 안전)', async () => {
    const { repo, events } = memoryJoinRepo();
    const deviceToken = await identify(repo);
    const results = await Promise.all([1, 2, 3].map(() => call(repo, { action: 'enter', deviceToken, x: PORTAL_X })));
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(events.filter((e) => e.type === 'BOARD')).toHaveLength(1);
    const later = await call(repo, { action: 'enter', deviceToken, x: PORTAL_X });
    expect(later.body).toMatchObject({ entered: true, alreadyEntered: true });
  });
  it('여러 참가자가 동시에 입장해도 각각 한 번씩 기록', async () => {
    const { repo, events } = memoryJoinRepo();
    const t1 = await identify(repo, 'p1', '김하늘');
    const t2 = await identify(repo, 'p2', '이바다');
    const t3 = await identify(repo, 'p3', '박구름');
    const rs = await Promise.all([t1, t2, t3].map((deviceToken) => call(repo, { action: 'enter', deviceToken, x: PORTAL_X })));
    expect(rs.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(events.map((e) => (e as { participantId?: string }).participantId).sort()).toEqual(['p1', 'p2', 'p3']);
  });
  it('처음 로비 탑승 = 소망호 객차 문 앞 (문 범위 밖은 거절, 2026-11-13 문 가운데 게임 x 415)', async () => {
    const { repo, events } = memoryJoinRepo();
    const deviceToken = await identify(repo);
    expect(PORTAL_X).not.toBe(OLD_PORTAL_X); // 탑승 자리는 예전 가운데 포털이 아니라 객차 문 (2026-11-13 배율 승인 후 x 415)
    expect(PORTAL_X).toBe(415);
    expect((await call(repo, { action: 'enter', deviceToken, x: PORTAL_X - PORTAL_ENTER_RANGE - 1 })).status).toBe(422);
    expect(events).toHaveLength(0);
    expect((await call(repo, { action: 'enter', deviceToken, x: PORTAL_X + PORTAL_ENTER_RANGE - 1 })).status).toBe(200);
    expect(events).toHaveLength(1);
  });
  it('포털에서 멀면 거절 (위치 누락·형식 오류 포함)', async () => {
    const { repo, events } = memoryJoinRepo();
    const deviceToken = await identify(repo);
    for (const x of [0, PORTAL_X + PORTAL_ENTER_RANGE + 20, undefined, 'x', Number.NaN]) {
      const r = await call(repo, { action: 'enter', deviceToken, x });
      expect(r.status).toBe(422);
    }
    expect(events).toHaveLength(0);
  });
  it('본인 확인 없이(토큰 없음·모름·해제됨) 입장 불가', async () => {
    const { repo, events, devices } = memoryJoinRepo();
    expect((await call(repo, { action: 'enter', x: PORTAL_X })).status).toBe(401);
    expect((await call(repo, { action: 'enter', deviceToken: 'x'.repeat(43), x: PORTAL_X })).status).toBe(401);
    const deviceToken = await identify(repo);
    devices[0]!.revokedAt = 'now';
    expect((await call(repo, { action: 'enter', deviceToken, x: PORTAL_X })).status).toBe(401);
    expect(events).toHaveLength(0);
  });
  it('운영자가 입장을 취소(UNBOARD)하면 다시 입장할 수 있다', async () => {
    const { repo, events } = memoryJoinRepo();
    const deviceToken = await identify(repo);
    await call(repo, { action: 'enter', deviceToken, x: PORTAL_X });
    events.push({ type: 'UNBOARD', participantId: 'p1', seq: 2, at: 2 } as GameEvent);
    const r = await call(repo, { action: 'enter', deviceToken, x: PORTAL_X });
    expect(r.body).toMatchObject({ entered: true, alreadyEntered: false });
    expect(events.filter((e) => e.type === 'BOARD')).toHaveLength(2);
  });
  it('입장은 모험 시작 전·진행 중 모두 가능, 종료 후는 불가', async () => {
    const { repo, events } = memoryJoinRepo();
    const deviceToken = await identify(repo);
    events.push({ type: 'START_GAME', seq: 1, at: 1, stageId: 1, toQuestionId: 'q1' } as GameEvent);
    expect((await call(repo, { action: 'enter', deviceToken, x: PORTAL_X })).status).toBe(200);
    const lateDevice = await identify(repo, 'p2', '이바다'); // 종료 전 확인
    events.push({ type: 'FINISH_GAME', seq: 3, at: 3 } as GameEvent);
    expect((await call(repo, { action: 'enter', deviceToken: lateDevice, x: PORTAL_X })).status).toBe(422);
  });
  it('입장해도 EXP·다른 상태는 바뀌지 않는다', async () => {
    const { repo, views } = memoryJoinRepo();
    const deviceToken = await identify(repo);
    await call(repo, { action: 'enter', deviceToken, x: PORTAL_X });
    expect(views[0]!.phase).toBe('lobby');
    expect(views[0]!.participants.every((p) => p.points === 0)).toBe(true);
  });
});

describe('토큰만으로 참가자를 되살리는 요청은 없다 (이름 재입력 필수)', () => {
  it('resume은 지원하지 않음', async () => {
    const { repo } = memoryJoinRepo();
    const { deviceToken } = (await call(repo, { action: 'confirm', participantId: 'p1', name: '김하늘' })).body as { deviceToken: string };
    expect((await call(repo, { action: 'resume', deviceToken })).status).toBe(400);
  });
});

describe('권한 경계', () => {
  it('참가자 함수는 탑승 외의 동작을 받지 않는다', async () => {
    const { repo, events } = memoryJoinRepo();
    for (const payload of [{ action: 'command', command: { type: 'GRANT_EXP', participantId: 'p1' } }, { action: 'reset' }, { action: 'release', participantId: 'p1' }, {}]) {
      expect((await call(repo, payload)).status).toBe(400);
      // enter도 EXP·운영 명령을 실어 보낼 수 없다
      expect((await call(repo, { ...payload, action: 'enter', x: PORTAL_X })).status).toBe(401);
    }
    expect(events).toHaveLength(0);
  });
  it('세션 ID 형식 오류·콘텐츠 없음', async () => {
    const { repo } = memoryJoinRepo();
    expect((await handleParticipantJoin({ payload: { sessionId: 'x', action: 'lookup', name: 'a' }, now: 1 }, repo)).status).toBe(400);
    expect((await call(memoryJoinRepo(null).repo, { action: 'lookup', name: '김하늘' })).status).toBe(404);
  });
});
