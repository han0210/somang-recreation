/** 참가자 탑승 화면 흐름 테스트 (서버는 실제 handleParticipantJoin + 메모리 저장소로 흉내) */
import { describe, expect, it } from 'vitest';
import { ctx } from '../game/testFixtures';
import { handleParticipantJoin } from '../server/participantJoin';
import { memoryJoinRepo } from '../server/testing/memoryJoinRepo';
import { createJoinController, type TokenStore } from './joinController';

const SESSION = '11111111-1111-4111-8111-111111111111';

function setup(content = ctx) {
  const server = memoryJoinRepo(content);
  let offline = false;
  const invoke = async (body: Record<string, unknown>) => {
    if (offline) throw new Error('network');
    return (await handleParticipantJoin({ payload: body, now: 1 }, server.repo)).body;
  };
  const saved = new Map<string, string>();
  const tokens: TokenStore = { get: (s) => saved.get(s) ?? null, set: (s, t) => void saved.set(s, t), clear: (s) => void saved.delete(s) };
  const controller = () => createJoinController({ sessionId: SESSION, invoke, tokens });
  return { server, saved, controller, goOffline: (v: boolean) => { offline = v; } };
}

describe('createJoinController', () => {
  it('정상 등록: 이름 → 본인 확인 → 탑승 완료, 기기 토큰 저장', async () => {
    const s = setup();
    const c = s.controller();
    await c.init();
    expect(c.getState().kind).toBe('enterName');
    await c.submitName('김하늘');
    expect(c.getState()).toMatchObject({ kind: 'confirm', candidate: { participantId: 'p1', name: '김하늘' } });
    await c.confirm();
    expect(c.getState()).toMatchObject({ kind: 'done', participant: { id: 'p1' }, boarded: true });
    expect(s.saved.get(SESSION)).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(s.server.events.at(-1)).toMatchObject({ type: 'BOARD', participantId: 'p1' });
  });
  it('없는 이름: 안내 후 다시 입력', async () => {
    const c = setup().controller();
    await c.init();
    await c.submitName('홍길동');
    expect(c.getState()).toMatchObject({ kind: 'enterName', message: expect.stringMatching(/찾지 못했/) });
  });
  it('잘못 고른 사람: 확인 전에는 취소하고 다시 입력할 수 있다', async () => {
    const s = setup();
    const c = s.controller();
    await c.init();
    await c.submitName('김하늘');
    c.back();
    expect(c.getState().kind).toBe('enterName');
    expect(s.server.events).toHaveLength(0);
  });
  it('동명이인: 구분 이름이 있으면 선택, 없으면 운영자 안내', async () => {
    const labeled = structuredClone(ctx);
    labeled.participants[0]!.displayName = '김하늘(A)';
    labeled.participants.push({ ...labeled.participants[0]!, id: 'p9', seat: 9, displayName: '김하늘(B)' });
    const a = setup(labeled).controller();
    await a.init();
    await a.submitName('김하늘');
    expect(a.getState()).toMatchObject({ kind: 'choose', candidates: [{ name: '김하늘(A)' }, { name: '김하늘(B)' }] });
    a.choose('p9');
    expect(a.getState()).toMatchObject({ kind: 'confirm', candidate: { participantId: 'p9' } });
    const same = structuredClone(ctx);
    same.participants.push({ ...same.participants[0]!, id: 'p9', seat: 9 });
    const b = setup(same).controller();
    await b.init();
    await b.submitName('김하늘');
    expect(b.getState()).toMatchObject({ kind: 'enterName', message: expect.stringMatching(/운영자/) });
  });
  it('다른 휴대폰이 이미 탑승: 운영자 안내, 새 토큰 없음', async () => {
    const s = setup();
    const first = s.controller();
    await first.init(); await first.submitName('김하늘'); await first.confirm();
    s.saved.clear(); // 다른 휴대폰
    const second = s.controller();
    await second.init(); await second.submitName('김하늘'); await second.confirm();
    expect(second.getState()).toMatchObject({ kind: 'enterName', message: expect.stringMatching(/이미 다른 휴대폰/) });
    expect(s.saved.size).toBe(0);
  });
  it('재접속: 페이지를 다시 열면 저장된 토큰으로 바로 탑승 완료 화면', async () => {
    const s = setup();
    const c = s.controller();
    await c.init(); await c.submitName('김하늘'); await c.confirm();
    const reopened = s.controller();
    await reopened.init();
    expect(reopened.getState()).toMatchObject({ kind: 'done', participant: { id: 'p1' }, boarded: true });
    expect(s.server.events).toHaveLength(1);
  });
  it('운영자가 연결을 해제한 휴대폰: 토큰을 지우고 처음부터', async () => {
    const s = setup();
    const c = s.controller();
    await c.init(); await c.submitName('김하늘'); await c.confirm();
    s.server.devices[0]!.revokedAt = 'now';
    const reopened = s.controller();
    await reopened.init();
    expect(reopened.getState().kind).toBe('enterName');
    expect(s.saved.size).toBe(0);
  });
  it('네트워크 오류: 다시 시도 안내, 저장된 토큰은 지우지 않음', async () => {
    const s = setup();
    const c = s.controller();
    await c.init(); await c.submitName('김하늘'); await c.confirm();
    s.goOffline(true);
    const reopened = s.controller();
    await reopened.init();
    expect(reopened.getState()).toMatchObject({ kind: 'error', retry: true });
    expect(s.saved.size).toBe(1);
    s.goOffline(false);
    await reopened.init();
    expect(reopened.getState().kind).toBe('done');
  });
});
