/**
 * 참가자 화면 흐름 테스트 (서버는 실제 handleParticipantJoin + 메모리 저장소로 흉내).
 * 이름 입력 → 본인 확인 → 로비(IN_LOBBY) → 포털 입장(ENTERED). 다시 열면 항상 이름부터.
 */
import { describe, expect, it } from 'vitest';
import { ctx } from '../game/testFixtures';
import type { GameEvent } from '../game/types';
import { BOARDING_DOOR_X as PORTAL_X } from '../lobby/geometry'; // 처음 로비 탑승 자리 = 객차 문 (2026-11-12)
import { handleParticipantJoin } from '../server/participantJoin';
import { memoryJoinRepo } from '../server/testing/memoryJoinRepo';
import { createJoinController, type TokenStore } from './joinController';

const SESSION = '11111111-1111-4111-8111-111111111111';

function setup(content = ctx) {
  const server = memoryJoinRepo(content);
  let offline = false;
  const calls: Array<Record<string, unknown>> = [];
  const invoke = async (body: Record<string, unknown>) => {
    calls.push(body);
    if (offline) throw new Error('network');
    return (await handleParticipantJoin({ payload: body, now: 1 }, server.repo)).body;
  };
  const saved = new Map<string, string>();
  const tokens: TokenStore = { get: (s) => saved.get(s) ?? null, set: (s, t) => void saved.set(s, t), clear: (s) => void saved.delete(s) };
  const controller = () => createJoinController({ sessionId: SESSION, invoke, tokens });
  return { server, saved, calls, controller, goOffline: (v: boolean) => { offline = v; } };
}

async function toLobby(c: ReturnType<ReturnType<typeof setup>['controller']>, name = '김하늘') {
  await c.init();
  await c.submitName(name);
  await c.confirm();
}

/** 프로젝터 입장 수 = 공개 상태의 boarded 수 (서버가 기록한 마지막 공개 상태 기준) */
const projectorCount = (s: ReturnType<typeof setup>) =>
  s.server.views.at(-1)?.participants.filter((p) => p.boarded).length ?? 0;

describe('프로젝터 입장 수는 확인된 포털 입장만 센다 (NEW → VERIFIED/LOBBY → PORTAL_ENTERED)', () => {
  it('이름 확인 후 0, 포털 입장 후 1, 연타·재접속 후에도 1', async () => {
    const s = setup();
    const c = s.controller();
    await toLobby(c);
    expect(c.getState().kind).toBe('lobby');
    expect(projectorCount(s)).toBe(0); // 본인 확인만으로는 세지 않는다
    await Promise.all([c.enter(PORTAL_X), c.enter(PORTAL_X)]);
    expect(c.getState().kind).toBe('entered');
    expect(projectorCount(s)).toBe(1);
    await c.enter(PORTAL_X);
    const reopened = s.controller();
    await toLobby(reopened); // 새로 고침 후 이름 재입력: 기존 입장 상태 복원, 새 기록 없음
    expect(reopened.getState().kind).toBe('entered');
    expect(projectorCount(s)).toBe(1);
    expect(s.server.events.filter((e) => e.type === 'BOARD')).toHaveLength(1);
  });
  it('입장 전 새로 고침하면 로비로 돌아올 뿐 입장되지 않는다', async () => {
    const s = setup();
    await toLobby(s.controller());
    const reopened = s.controller();
    await toLobby(reopened);
    expect(reopened.getState().kind).toBe('lobby');
    expect(s.server.events).toHaveLength(0);
    expect(s.calls.some((b) => b.action === 'enter')).toBe(false);
  });
});

describe('이름 확인 → 로비', () => {
  it('이름 확인은 로비 입장일 뿐, 포털 입장(BOARD)을 기록하지 않는다', async () => {
    const s = setup();
    const c = s.controller();
    await c.init();
    expect(c.getState().kind).toBe('enterName');
    await c.submitName('김하늘');
    expect(c.getState()).toMatchObject({ kind: 'confirm', candidate: { participantId: 'p1', name: '김하늘' } });
    await c.confirm();
    expect(c.getState()).toMatchObject({ kind: 'lobby', participant: { id: 'p1' } });
    expect(s.saved.get(SESSION)).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(s.server.events).toHaveLength(0);
  });
  it('없는 이름: 안내 후 다시 입력', async () => {
    const c = setup().controller();
    await c.init();
    await c.submitName('홍길동');
    expect(c.getState()).toMatchObject({ kind: 'enterName', message: expect.stringMatching(/찾지 못했/) });
  });
  it('아니요(뒤로): 이름을 다시 입력', async () => {
    const c = setup().controller();
    await c.init();
    await c.submitName('김하늘');
    c.back();
    expect(c.getState().kind).toBe('enterName');
  });
  it('다른 휴대폰이 이미 연결된 이름은 안내 (운영자에게 문의)', async () => {
    const s = setup();
    await toLobby(s.controller());
    s.saved.clear(); // 다른 휴대폰
    const other = s.controller();
    await toLobby(other);
    expect(other.getState()).toMatchObject({ kind: 'enterName', message: expect.stringMatching(/다른 휴대폰/) });
  });
});

describe('포털 입장', () => {
  it('포털 근처에서 입장하면 ENTERED, 서버에 BOARD 한 번', async () => {
    const s = setup();
    const c = s.controller();
    await toLobby(c);
    await c.enter(PORTAL_X);
    expect(c.getState()).toMatchObject({ kind: 'entered', participant: { id: 'p1' }, justEntered: true });
    expect(s.server.events.filter((e) => e.type === 'BOARD')).toHaveLength(1);
  });
  it('입장 요청 중 다시 눌러도 한 번만 보낸다', async () => {
    const s = setup();
    const c = s.controller();
    await toLobby(c);
    await Promise.all([c.enter(PORTAL_X), c.enter(PORTAL_X), c.enter(PORTAL_X)]);
    expect(s.calls.filter((b) => b.action === 'enter')).toHaveLength(1);
  });
  it('멀리서 누르면(화면 판정을 벗어난 경우) 로비에 머물며 안내', async () => {
    const s = setup();
    const c = s.controller();
    await toLobby(c);
    await c.enter(PORTAL_X - 300);
    expect(c.getState()).toMatchObject({ kind: 'lobby', message: expect.stringMatching(/소망호 문/) });
    expect(s.server.events).toHaveLength(0);
  });
  it('네트워크 오류: 로비에 머물고 다시 누를 수 있다', async () => {
    const s = setup();
    const c = s.controller();
    await toLobby(c);
    s.goOffline(true);
    await c.enter(PORTAL_X);
    expect(c.getState()).toMatchObject({ kind: 'lobby', entering: false, message: expect.stringMatching(/연결/) });
    s.goOffline(false);
    await c.enter(PORTAL_X);
    expect(c.getState().kind).toBe('entered');
  });
  it('운영자가 연결을 해제하면 입장 시 이름 화면으로 (토큰 삭제)', async () => {
    const s = setup();
    const c = s.controller();
    await toLobby(c);
    s.server.devices[0]!.revokedAt = 'now';
    await c.enter(PORTAL_X);
    expect(c.getState()).toMatchObject({ kind: 'enterName', message: expect.stringMatching(/이름/) });
    expect(s.saved.has(SESSION)).toBe(false);
  });
  it('운영자가 입장을 취소하면(공개 상태) 로비로 돌아가고, 운영자가 입장 처리하면 입장 상태로', async () => {
    const s = setup();
    const c = s.controller();
    await toLobby(c);
    await c.enter(PORTAL_X);
    c.syncEntered(false);
    expect(c.getState()).toMatchObject({ kind: 'lobby' });
    c.syncEntered(true);
    expect(c.getState()).toMatchObject({ kind: 'entered', justEntered: false });
  });
});

describe('다시 열기·재접속', () => {
  it('다시 열면 저장된 토큰이 있어도 이름 화면부터 (토큰으로 서버 호출하지 않음)', async () => {
    const s = setup();
    await toLobby(s.controller());
    const reopened = s.controller();
    await reopened.init();
    expect(reopened.getState().kind).toBe('enterName');
    expect(s.calls.filter((b) => b.action !== 'lookup' && b.action !== 'confirm')).toHaveLength(0);
  });
  it('이름을 다시 입력하면 같은 참가자로 이어지고, 이미 입장했다면 입장 상태 유지 (중복 기록 없음)', async () => {
    const s = setup();
    const first = s.controller();
    await toLobby(first);
    await first.enter(PORTAL_X);
    const reopened = s.controller();
    await toLobby(reopened);
    expect(reopened.getState()).toMatchObject({ kind: 'entered', participant: { id: 'p1' }, justEntered: false });
    expect(s.server.events.filter((e) => e.type === 'BOARD')).toHaveLength(1);
    expect(s.server.devices).toHaveLength(1);
  });
  it('EXP는 재접속과 무관하게 서버 기록 그대로', async () => {
    const s = setup();
    const c = s.controller();
    await toLobby(c);
    await c.enter(PORTAL_X);
    s.server.events.push({ type: 'START_GAME', seq: 2, at: 2, stageId: 1, toQuestionId: 'q1' } as GameEvent);
    const again = s.controller();
    await toLobby(again);
    expect(again.getState().kind).toBe('entered');
  });
  it('네트워크 오류 화면에서 다시 시도', async () => {
    const s = setup();
    const c = s.controller();
    await c.init();
    s.goOffline(true);
    await c.submitName('김하늘');
    expect(c.getState()).toMatchObject({ kind: 'error', retry: true });
    s.goOffline(false);
    await c.retry();
    expect(c.getState().kind).toBe('confirm');
  });
});

describe('단계 사이 로비와 진행 중 참가 (2026-11-06)', () => {
  /** ctx 명단: p1·p2 입장 → 시작 → 단계 사이 로비 상태를 이벤트로 흉내 (stage 1 완료 → 다음 2) */
  function inTransit(s: ReturnType<typeof setup>) {
    s.server.events.push(
      { type: 'START_GAME', seq: s.server.events.length + 1, at: 1, stageId: 1, toQuestionId: 'q1' } as GameEvent,
    );
  }
  it('이미 참가한 사람(entered)도 단계 사이 입구로 다시 enter를 보낼 수 있고, 성공하면 장면 키를 기억', async () => {
    const s = setup();
    const c = s.controller();
    await toLobby(c);
    await c.enter(PORTAL_X);
    expect(c.getState()).toMatchObject({ kind: 'entered', enteredKey: 'initial' });
    inTransit(s);
    // 진행 중(단계 사이 로비가 아님): 서버가 이미 참가자로 보고 기록 없이 성공 → 상태 유지
    const n = s.server.events.length;
    await Promise.all([c.enter(null, 'transit-2'), c.enter(null, 'transit-2')]); // 연타
    expect(s.calls.filter((b) => b.action === 'enter')).toHaveLength(2); // 처음 1 + 이번 1
    expect(s.server.events.length).toBe(n);
    expect(c.getState()).toMatchObject({ kind: 'entered', justEntered: false, enteredKey: 'transit-2' });
  });
  it('진행 중 처음 접속(미참가)은 위치 없이 enter → 지금 스테이지에 참가', async () => {
    const s = setup();
    inTransit(s);
    const c = s.controller();
    await toLobby(c);
    expect(c.getState().kind).toBe('lobby');
    await c.enter(null, 'stage');
    expect(c.getState()).toMatchObject({ kind: 'entered', justEntered: true, enteredKey: 'stage' });
    expect(s.server.events.at(-1)).toMatchObject({ type: 'BOARD', participantId: 'p1' });
    expect(s.calls.at(-1)).not.toHaveProperty('x');
  });
  it('입장 요청이 실패하면 원래 상태로 (참가자 상태는 그대로, 안내 문구)', async () => {
    const s = setup();
    const c = s.controller();
    await toLobby(c);
    await c.enter(PORTAL_X);
    s.goOffline(true);
    await c.enter(800, 'transit-2');
    expect(c.getState()).toMatchObject({ kind: 'entered', entering: false, enteredKey: 'initial' });
    expect((c.getState() as { message?: string }).message).toBeTruthy();
    c.clearMessage();
    expect((c.getState() as { message?: string }).message).toBeUndefined();
  });
});
