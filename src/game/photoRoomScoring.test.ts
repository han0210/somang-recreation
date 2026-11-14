/**
 * FINAL STAGE ROOM 1 게임 개편 회귀 테스트 (2026-11-10).
 * 운영자 힌트 1~5(공개 전 숨김·순서 자유·한 번만 차감) / 가면·비밀번호 정답 EXP(한 번만) / 순위 갱신·공동 순위 /
 * 비밀번호 팝업 시점 / 권한 / 재생·jsonb 재생 / 같은 명령 중복.
 * 설정은 가상(photoRoomFixtures)이며 실제 교회·멤버 정보가 아니다.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { createGameEngine, replayEvents } from './engine';
import { maskPuzzleId, passwordPuzzleId, photoRoomScoring, PROVISIONAL_PHOTO_ROOM_SCORING } from './photoRoom';
import { ctxPhotoRoom, TEST_ROOM } from './photoRoomFixtures';
import { toPublicView } from './publicView';
import type { GameCommand, GameEvent } from './types';
import { PhotoRoomScreen } from '../projector/PhotoRoomScreen';
import { handleGameCommand, type GameRepository } from '../server/commandService';

const toRoom: GameCommand[] = [
  { type: 'BOARD', participantId: 'p1' }, { type: 'BOARD', participantId: 'p2' },
  { type: 'START_GAME' }, { type: 'GRANT_EXP', participantId: 'p1' },
  { type: 'START_STAGE', stageId: 2 }, { type: 'START_STAGE', stageId: 3 },
  { type: 'ESCAPE_ADVANCE', toStep: 1 }, { type: 'ESCAPE_ADVANCE', toStep: 2 },
];
const S = photoRoomScoring(TEST_ROOM);
const mask = (no: number) => maskPuzzleId(TEST_ROOM, no);
const PW = passwordPuzzleId(TEST_ROOM);
const ANSWERS = ['테스트가', '테스트나', '테스트다', '테스트라', '테스트마'];
const submit = (puzzleId: string, answer: string, participantId?: string): GameCommand =>
  ({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId, answer, ...(participantId ? { participantId } : {}) });
const hint = (hintNo: number, participantId: string): GameCommand => ({ type: 'ESCAPE_ROOM_HINT', roomId: TEST_ROOM.id, hintNo, participantId });
const allMasks = ANSWERS.map((a, i) => submit(mask(i + 1), a));

function engineAt(extra: GameCommand[] = []) {
  const e = createGameEngine(ctxPhotoRoom);
  for (const c of [...toRoom, ...extra]) {
    const r = e.dispatch(c);
    if (!r.ok) throw new Error(`${c.type} 실패: ${r.error}`);
  }
  return e;
}
const view = (e: ReturnType<typeof engineAt>) => toPublicView(e.state, ctxPhotoRoom);
const room = (e: ReturnType<typeof engineAt>) => view(e).escape!.photoRoom!;
const pts = (e: ReturnType<typeof engineAt>, id: string) => view(e).participants.find((p) => p.id === id)!.points;

describe('점수 설정', () => {
  it('임시값 50 / 25 / 100, 방 설정으로 바꿀 수 있고 음수·소수는 거부', () => {
    expect(PROVISIONAL_PHOTO_ROOM_SCORING).toEqual({ maskCorrect: 50, hint: 25, password: 100 });
    expect(photoRoomScoring({ scoring: { hint: 10 } })).toEqual({ maskCorrect: 50, hint: 10, password: 100 });
    expect(() => photoRoomScoring({ scoring: { hint: -5 } })).toThrow();
    expect(() => photoRoomScoring({ scoring: { password: 1.5 } })).toThrow();
  });
});

describe('운영자 힌트 1~5', () => {
  it('처음에는 5개 모두 잠김, 문구가 공개 상태에 없다', () => {
    const e = engineAt();
    const r = room(e);
    expect(r.hints).toHaveLength(5);
    expect(r.hints.every((h) => !h.revealed && h.text === null)).toBe(true);
    const json = JSON.stringify(view(e));
    for (const c of TEST_ROOM.clues) expect(json).not.toContain(c.text);
  });
  it('순서와 상관없이 공개, 공개한 것만 문구가 보이고 요청자에게서 한 번 차감', () => {
    const e = engineAt();
    const before = pts(e, 'p1');
    expect(e.dispatch(hint(4, 'p1')).ok).toBe(true);
    const r = room(e);
    expect(r.hints.filter((h) => h.revealed).map((h) => h.no)).toEqual([4]);
    expect(r.hints[3]).toMatchObject({ text: TEST_ROOM.clues[3]!.text, paidBy: 'p1', cost: S.hint });
    expect(JSON.stringify(view(e))).not.toContain(TEST_ROOM.clues[0]!.text);
    expect(pts(e, 'p1')).toBe(before - S.hint);
  });
  it('이미 공개된 힌트는 다시 공개·차감하지 않는다 (같은 사람·다른 사람 모두)', () => {
    const e = engineAt([hint(2, 'p1')]);
    const after = pts(e, 'p1');
    expect(e.dispatch(hint(2, 'p1')).ok).toBe(false);
    expect(e.dispatch(hint(2, 'p2')).ok).toBe(false);
    expect(pts(e, 'p1')).toBe(after);
    expect(e.state.grants.filter((g) => g.questionId === `${TEST_ROOM.id}-hint-2`)).toHaveLength(1);
  });
  it('EXP가 모자라면 거부 (EXP는 0 미만이 될 수 없음), 상태 변화 없음', () => {
    const e = engineAt();
    expect(pts(e, 'p2')).toBeLessThan(S.hint);
    const r = e.dispatch(hint(1, 'p2'));
    expect(r.ok).toBe(false);
    expect(room(e).hints[0]!.revealed).toBe(false);
    expect(pts(e, 'p2')).toBe(0);
  });
  it('범위 밖 번호·없는 참가자·입장 안 한 참가자는 거부', () => {
    const e = engineAt();
    expect(e.dispatch(hint(0, 'p1')).ok).toBe(false);
    expect(e.dispatch(hint(6, 'p1')).ok).toBe(false);
    expect(e.dispatch(hint(1, 'nobody')).ok).toBe(false);
    const notBoarded = ctxPhotoRoom.participants.find((p) => !['p1', 'p2'].includes(p.id));
    if (notBoarded) expect(e.dispatch(hint(1, notBoarded.id)).ok).toBe(false);
  });
  it('클라이언트가 금액을 보내도 무시하고 설정값으로 차감한다', () => {
    const e = engineAt();
    const before = pts(e, 'p1');
    expect(e.dispatch({ ...hint(3, 'p1'), cost: 1 } as unknown as GameCommand).ok).toBe(true);
    expect(pts(e, 'p1')).toBe(before - S.hint);
  });
  it('힌트 차감은 Undo(지급 취소)로 되돌릴 수 있다', () => {
    const e = engineAt([hint(1, 'p1')]);
    const g = e.state.grants.at(-1)!;
    expect(g.amount).toBe(-S.hint);
    const before = pts(e, 'p1');
    expect(e.dispatch({ type: 'REVOKE_GRANT', grantId: g.id }).ok).toBe(true);
    expect(pts(e, 'p1')).toBe(before + S.hint);
  });
});

describe('정답 EXP', () => {
  it('가면 정답 → 정답자에게 +maskCorrect 한 번, 오답은 0', () => {
    const e = engineAt();
    const before = pts(e, 'p2');
    expect(e.dispatch(submit(mask(1), '테스트나', 'p2')).ok).toBe(true); // 오답
    expect(pts(e, 'p2')).toBe(before);
    expect(e.dispatch(submit(mask(1), '테스트가', 'p2')).ok).toBe(true);
    expect(pts(e, 'p2')).toBe(before + S.maskCorrect);
    expect(e.dispatch(submit(mask(1), '테스트가', 'p1')).ok).toBe(false); // 이미 확인된 가면
    expect(pts(e, 'p2')).toBe(before + S.maskCorrect);
  });
  it('정답자 없이 제출하면 점수 없이 판정만', () => {
    const e = engineAt();
    const before = e.state.grants.length;
    expect(e.dispatch(submit(mask(1), '테스트가')).ok).toBe(true);
    expect(e.state.grants).toHaveLength(before);
  });
  it('비밀번호 정답 → +password 한 번, 비밀번호 26816 그대로', () => {
    const e = engineAt(allMasks);
    const before = pts(e, 'p2');
    expect(e.dispatch(submit(PW, '61268', 'p2')).ok).toBe(true);
    expect(pts(e, 'p2')).toBe(before);
    expect(e.dispatch(submit(PW, '26816', 'p2')).ok).toBe(true);
    expect(pts(e, 'p2')).toBe(before + S.password);
    expect(room(e).doorOpen).toBe(true);
    expect(e.dispatch(submit(PW, '26816', 'p1')).ok).toBe(false);
  });
  it('순위가 바로 갱신되고 공동 순위(1-1-3)·100 EXP = 1레벨 규칙 유지', () => {
    const e = engineAt();
    const p1 = pts(e, 'p1');
    // p2를 p1과 동점으로 만든다
    const need = p1 / S.maskCorrect;
    const cmds = ANSWERS.slice(0, need).map((a, i) => submit(mask(i + 1), a, 'p2'));
    for (const c of cmds) expect(e.dispatch(c).ok).toBe(true);
    const ranking = view(e).ranking;
    expect(ranking.find((p) => p.id === 'p1')!.rank).toBe(1);
    expect(ranking.find((p) => p.id === 'p2')!.rank).toBe(1);
    expect(ctxPhotoRoom.config.expPerLevel).toBe(100);
  });
  it('기존 일반 지급(GRANT_EXP)은 Stage 3에서 여전히 거부', () => {
    const e = engineAt();
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'p1' }).ok).toBe(false);
  });
});

describe('비밀번호 팝업 (공개 화면)', () => {
  const html = (e: ReturnType<typeof engineAt>) => renderToStaticMarkup(createElement(PhotoRoomScreen, { view: view(e) }));
  it('가면 4개까지는 팝업이 없고 힌트판·순위판·카드가 있다', () => {
    const e = engineAt(allMasks.slice(0, 4));
    const out = html(e);
    expect(out).not.toContain('pr-pw-popup');
    expect(out).toContain('pr-hintboard');
    expect(out).toContain('pr-rank');
    expect(out).toContain('pr-cards');
    expect(out).toContain('공개 0 / 5');
    expect(out).not.toContain('보기 이름');
  });
  it('5개 확인 후 가운데 팝업 + 받은 숫자는 카드에 그대로', () => {
    const e = engineAt(allMasks);
    const out = html(e);
    expect(out).toContain('pr-pw-popup');
    for (const d of TEST_ROOM.masks.map((m) => m.digit)) expect(out).toContain(`pr-card-digit">${d}<`);
  });
  it('순위판은 이름을 가리지 않고 전체를 보여 준다 (2026-11-14 사용자 결정, Stage 2와 같음)', () => {
    const e = engineAt(allMasks);
    const out = html(e);
    expect(out).not.toMatch(/pr-rank-name">[^<]*○/);
    const top = toPublicView(e.state, ctxPhotoRoom).ranking[0];
    expect(top).toBeDefined();
    expect(out).toContain(`pr-rank-name">${top!.name}<`);
  });
});

describe('재생·재접속', () => {
  const run = [hint(5, 'p1'), submit(mask(2), '테스트나', 'p2'), hint(1, 'p1'), ...allMasks.filter((_, i) => i !== 1), submit(PW, '26816', 'p1')];
  it('이벤트 재생 결과가 같다 (기록된 차감액 기준)', () => {
    const e = engineAt(run);
    const replayed = replayEvents(e.events, ctxPhotoRoom);
    expect(replayed.events).toHaveLength(e.events.length);
    expect(toPublicView(replayed.state, ctxPhotoRoom)).toEqual(view(e));
  });
  it('jsonb처럼 키 순서가 바뀐 이벤트도 같은 결과로 재생된다', () => {
    const e = engineAt(run);
    const shuffled = e.events.map((ev) => JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(ev).reverse()))) as GameEvent);
    const replayed = replayEvents(shuffled, ctxPhotoRoom);
    expect(replayed.events).toHaveLength(e.events.length);
    expect(replayed.state.exp).toEqual(e.state.exp);
  });
});

describe('서버 권한·중복 명령', () => {
  const SESSION = '11111111-1111-4111-8111-111111111111';
  function repo() {
    const events: GameEvent[] = [];
    let conflicts = 0;
    const r: GameRepository = {
      loadContent: async () => ctxPhotoRoom,
      loadEvents: async () => [...events],
      async appendEvent({ event }) {
        if (conflicts > 0) { conflicts--; return 'conflict'; }
        if (events.some((x) => x.seq === event.seq || (event.commandId && x.commandId === event.commandId))) return 'conflict';
        events.push(event);
        return 'ok';
      },
      async resetSession() { events.length = 0; },
      async revokeDevices() { return 0; },
    };
    return { r, events, conflict: (n: number) => { conflicts = n; } };
  }
  const op = { userId: 'op', isOperator: true };
  const pay = (c: GameCommand, id: string = crypto.randomUUID()) => ({ sessionId: SESSION, command: { ...c, commandId: id } });
  async function atRoom() {
    const x = repo();
    for (const c of toRoom) expect((await handleGameCommand({ ...op, payload: pay(c), now: 1 }, x.r)).status).toBe(200);
    return x;
  }
  it('운영자가 아니면 403, 로그인 안 하면 401 (힌트·정답 모두)', async () => {
    const x = await atRoom();
    for (const c of [hint(1, 'p1'), submit(mask(1), '테스트가', 'p1')]) {
      expect((await handleGameCommand({ userId: 'u', isOperator: false, payload: pay(c), now: 2 }, x.r)).status).toBe(403);
      expect((await handleGameCommand({ userId: null, isOperator: false, payload: pay(c), now: 2 }, x.r)).status).toBe(401);
    }
    expect(x.events).toHaveLength(toRoom.length);
  });
  it('같은 commandId 재전송·다른 commandId 중복 공개 모두 한 번만 차감', async () => {
    const x = await atRoom();
    expect((await handleGameCommand({ ...op, payload: pay(hint(1, 'p1'), 'h1'), now: 2 }, x.r)).status).toBe(200);
    expect((await handleGameCommand({ ...op, payload: pay(hint(1, 'p1'), 'h1'), now: 3 }, x.r)).status).toBe(200);
    expect((await handleGameCommand({ ...op, payload: pay(hint(1, 'p1'), 'h2'), now: 4 }, x.r)).status).toBe(422);
    expect(x.events.filter((e) => e.type === 'ESCAPE_ROOM_HINT')).toHaveLength(1);
  });
  it('동시 쓰기 충돌 뒤 재시도해도 정답 EXP는 한 번만', async () => {
    const x = await atRoom();
    x.conflict(1);
    expect((await handleGameCommand({ ...op, payload: pay(submit(mask(1), '테스트가', 'p2'), 'a1'), now: 2 }, x.r)).status).toBe(200);
    expect((await handleGameCommand({ ...op, payload: pay(submit(mask(1), '테스트가', 'p1'), 'a2'), now: 3 }, x.r)).status).toBe(422);
    const answers = x.events.filter((e) => e.type === 'ESCAPE_SUBMIT_ANSWER');
    expect(answers).toHaveLength(1);
  });
});
