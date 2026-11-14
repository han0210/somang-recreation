/**
 * Stage 3 ROOM 2 「사계절의 봉인」 규칙·진행·권한·동기화 테스트.
 * 가상 설정(seasonsRoomFixtures)으로 규칙을 검사하고, 실제 설정(private/stage3-room2.json)은 있을 때만 검사한다.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type AppendInput, type GameRepository, handleGameCommand } from '../server/commandService';
import { createGameEngine, replayEvents } from './engine';
import { isScriptFinal, validateEscapeScript, withSeasonsRoom } from './escape';
import { maskPuzzleId, passwordPuzzleId } from './photoRoom';
import { TEST_ROOM } from './photoRoomFixtures';
import { toPublicView } from './publicView';
import {
  derivedPassword, initialSeasonsState, isSeasonsRoomFinal, localPhotoKeys, reduceSeasons, requiredTurns, type SeasonsAction, type SeasonsRoom, seasonsPuzzleIds, validateSeasonsRoom,
} from './seasonsRoom';
import { ctxRooms, TEST_SEASONS_ROOM as ROOM } from './seasonsRoomFixtures';
import type { GameCommand, GameEvent } from './types';

const clone = (r: SeasonsRoom): SeasonsRoom => JSON.parse(JSON.stringify(r));
const IDS = seasonsPuzzleIds(ROOM);
const mech = (action: SeasonsAction): GameCommand => ({ type: 'ESCAPE_MECH', roomId: ROOM.id, action });
const photo = (slot: number) => mech({ kind: 'photo', slot });
const symbol = (slot: number) => mech({ kind: 'symbol', slot });
const medal = (index: number) => mech({ kind: 'medallion', index });
const times = <T,>(n: number, x: T) => Array.from({ length: n }, () => x);

/** 로비 → Stage 3 → ROOM 1 해결 → 챕터 2(ROOM 2) 조사 단계 */
const toRoom2: GameCommand[] = [
  { type: 'BOARD', participantId: 'p1' }, { type: 'BOARD', participantId: 'p2' },
  { type: 'START_GAME' }, { type: 'GRANT_EXP', participantId: 'p1' },
  { type: 'START_STAGE', stageId: 2 }, { type: 'START_STAGE', stageId: 3 },
  { type: 'ESCAPE_ADVANCE', toStep: 1 }, { type: 'ESCAPE_ADVANCE', toStep: 2 },
  ...TEST_ROOM.masks.map((m) => ({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: maskPuzzleId(TEST_ROOM, m.no), answer: m.answer! }) as GameCommand),
  { type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: passwordPuzzleId(TEST_ROOM), answer: '26816' },
  ...[3, 4, 5, 6].map((toStep) => ({ type: 'ESCAPE_ADVANCE', toStep }) as GameCommand),
];
/** 처음 [p3,p1,p4,p2] → [p1,p2,p3,p4] (맞바꾸기 3번) */
const SWAPS: GameCommand[] = [photo(0), photo(1), photo(1), photo(3), photo(2), photo(3)];
/** 처음 문양 [여름,가을,겨울,봄] → [겨울,봄,여름,가을] (자리마다 2번) */
const SYMBOLS: GameCommand[] = [0, 1, 2, 3].flatMap((i) => [symbol(i), symbol(i)]);
const SOLVE_A: GameCommand[] = [...SWAPS, ...SYMBOLS];
const TO_B: GameCommand[] = [...SOLVE_A, mech({ kind: 'takeKey' }), mech({ kind: 'openBox' })];
/** 정해진 회전 1·2·1·3 */
const SOLVE_B: GameCommand[] = [...TO_B, medal(0), medal(1), medal(1), medal(2), medal(3), medal(3), medal(3)];

function engineAt(extra: GameCommand[] = []) {
  const e = createGameEngine(ctxRooms);
  for (const c of [...toRoom2, ...extra]) {
    const r = e.dispatch(c);
    if (!r.ok) throw new Error(`${c.type} ${JSON.stringify((c as { action?: unknown }).action ?? '')} 실패: ${r.error}`);
  }
  return e;
}
const pub = (e: ReturnType<typeof engineAt>) => toPublicView(e.state, ctxRooms).escape!.seasonsRoom!;

describe('방 설정 검사', () => {
  it('가상 설정: 오류 없음, 메달 회전 수 = 1·2·1·3 = 비밀번호 1213', () => {
    expect(validateSeasonsRoom(ROOM)).toEqual({ errors: [], warnings: [], pending: [] });
    expect(ROOM.medallions.map(requiredTurns)).toEqual([1, 2, 1, 3]);
    expect(derivedPassword(ROOM)).toBe('1213');
    expect(isSeasonsRoomFinal(ROOM)).toBe(true);
    expect(validateEscapeScript(ctxRooms.escape!).errors).toEqual([]);
  });
  it('메달 처음·목표 방향이 비밀번호와 안 맞으면 오류', () => {
    const r = clone(ROOM);
    r.medallions[0]!.start = 2;
    expect(validateSeasonsRoom(r).errors.join()).toContain('메달 회전 수(2213)');
  });
  it('처음부터 정답인 배치·문양·메달은 오류', () => {
    const r = clone(ROOM);
    r.startPhotoOrder = ['p1', 'p2', 'p3', 'p4'];
    r.startSymbols = ['winter', 'spring', 'summer', 'autumn'];
    r.medallions[1]!.start = 0;
    const e = validateSeasonsRoom(r).errors.join('\n');
    expect(e).toContain('이미 정답 순서');
    expect(e).toContain('처음 문양이 이미 정답');
    expect(e).toContain('메달 2: 처음부터 바로 서 있습니다');
  });
  it('사진 주소·ID에 계절 이름이 있으면 오류 (공개 화면에서 정답이 드러남)', () => {
    const r = clone(ROOM);
    r.photos[0]!.url = '/photos/winter.jpg';
    expect(validateSeasonsRoom(r).errors.join()).toContain('주소에 계절 이름');
  });
  it('공개 단서에 비밀번호가 있으면 오류', () => {
    const r = clone(ROOM);
    r.lockClue = '12월 13일을 떠올려라'; // 숫자만 모으면 1213
    expect(validateSeasonsRoom(r).errors.join()).toContain('비밀번호가 들어 있습니다');
  });
  it('계절 미확인 사진은 pending → 최종 아님, 사진 장치가 절대 풀리지 않음 (추측하지 않음)', () => {
    const r = clone(ROOM);
    r.photos[0] = { ...r.photos[0]!, season: null, status: 'pending' };
    expect(validateSeasonsRoom(r).pending.length).toBeGreaterThan(0);
    expect(isSeasonsRoomFinal(r)).toBe(false);
  });
});

describe('ROOM 2-A 사계절 사진', () => {
  it('처음: 섞인 사진(A~D)과 섞인 문양, 계절 정보는 공개 상태에 없다', () => {
    const v = pub(engineAt());
    expect(v.view).toBe('photos');
    expect(v.photos.map((p) => [p.id, p.label])).toEqual([['p3', 'A'], ['p1', 'B'], ['p4', 'C'], ['p2', 'D']]);
    expect(v.symbols).toEqual(['summer', 'autumn', 'winter', 'spring']);
    expect(v.clues.photos).toBe('계절은 반복되지만, 모든 기억이 봄에서 시작되는 것은 아니다.');
    const json = JSON.stringify(toPublicView(engineAt().state, ctxRooms));
    expect(json).not.toMatch(/"season":"(winter|spring|summer|autumn)","status"/);
    expect(json).not.toContain('"solutionOrder"');
    expect(json).not.toContain('1213');
    expect(json).not.toContain('"target"');
  });
  it('두 번 클릭 = 맞바꾸기, 같은 자리 다시 누르면 선택 취소, 문양은 자리에 남는다', () => {
    const e = engineAt([photo(0)]);
    expect(pub(e).selectedSlot).toBe(0);
    e.dispatch(photo(0));
    expect(pub(e).selectedSlot).toBeNull();
    e.dispatch(photo(0));
    e.dispatch(photo(2));
    const v = pub(e);
    expect(v.photos.map((p) => p.id)).toEqual(['p4', 'p1', 'p3', 'p2']);
    expect(v.symbols).toEqual(['summer', 'autumn', 'winter', 'spring']); // 사진만 움직임
    expect(v.selectedSlot).toBeNull();
  });
  it('문양은 누를 때마다 겨울→봄→여름→가을→겨울', () => {
    const e = engineAt(times(4, symbol(0)));
    expect(pub(e).symbols[0]).toBe('summer');
    e.dispatch(symbol(0));
    expect(pub(e).symbols[0]).toBe('autumn');
  });
  it('봄부터 시작하는 순서(봄·여름·가을·겨울)로 맞춰도 풀리지 않는다 — 겨울이 먼저', () => {
    // [p2,p3,p4,p1] + 문양 [봄,여름,가을,겨울]
    const e = engineAt([photo(0), photo(3), photo(1), photo(3), symbol(0), symbol(0), symbol(0), symbol(1), symbol(1), symbol(1), symbol(2), symbol(2), symbol(2), symbol(3), symbol(3), symbol(3)]);
    const v = pub(e);
    expect(v.photos.map((p) => p.id)).toEqual(['p2', 'p3', 'p4', 'p1']);
    expect(v.symbols).toEqual(['spring', 'summer', 'autumn', 'winter']);
    expect(v.photosSolved).toBe(false);
  });
  it('사진 순서만 맞고 문양 하나가 틀리면 풀리지 않는다 (둘 다 맞아야 함)', () => {
    const e = engineAt([...SWAPS, ...SYMBOLS.slice(0, -1)]);
    expect(pub(e).photosSolved).toBe(false);
    expect(e.state.escape!.solvedPuzzleIds).not.toContain(IDS.photos);
  });
  it('문양만 맞고 사진 순서가 틀리면 풀리지 않는다', () => {
    const e = engineAt([...SYMBOLS, ...SWAPS.slice(0, 4)]);
    expect(pub(e).photosSolved).toBe(false);
  });
  it('사진·문양 모두 맞는 순간 풀림 (한 번만 기록), 이후 사진·문양 조작 거부', () => {
    const e = engineAt(SOLVE_A);
    expect(pub(e)).toMatchObject({ photosSolved: true, keyTaken: false, view: 'photos' });
    expect(e.state.escape!.solvedPuzzleIds.filter((id) => id === IDS.photos)).toHaveLength(1);
    expect(e.dispatch(photo(0)).ok).toBe(false);
    expect(e.dispatch(symbol(0)).ok).toBe(false);
    expect(e.state.escape!.stepIndex).toBe(6); // 출구는 아직 (방 완료 아님)
    expect(e.dispatch({ type: 'ESCAPE_ADVANCE', toStep: 7 }).ok).toBe(false);
  });
});

describe('열쇠와 상자', () => {
  it('풀기 전에는 열쇠·상자 불가, 열쇠 없이 상자 불가, 순서대로만', () => {
    const e = engineAt();
    expect(e.dispatch(mech({ kind: 'takeKey' })).ok).toBe(false);
    expect(e.dispatch(mech({ kind: 'openBox' })).ok).toBe(false);
    const s = engineAt(SOLVE_A);
    expect(s.dispatch(mech({ kind: 'openBox' })).ok).toBe(false);
    expect(s.dispatch(mech({ kind: 'takeKey' })).ok).toBe(true);
    expect(s.dispatch(mech({ kind: 'takeKey' })).ok).toBe(false); // 중복
    expect(s.dispatch(mech({ kind: 'openBox' })).ok).toBe(true);
    expect(s.dispatch(mech({ kind: 'openBox' })).ok).toBe(false);
    expect(pub(s)).toMatchObject({ keyTaken: true, boxOpened: true, view: 'medallions' });
  });
});

describe('ROOM 2-B 회전 메달', () => {
  it('처음 각도: 1·2·1·3번 더 돌려야 바로 서는 모습 (270·180·270·90)', () => {
    expect(pub(engineAt(TO_B)).medallions.map((m) => m.angle)).toEqual([270, 180, 270, 90]);
  });
  it('한 번 누르면 시계 방향 90°, 4번이면 한 바퀴', () => {
    const e = engineAt([...TO_B, medal(1)]);
    expect(pub(e).medallions[1]!.angle).toBe(270);
    for (let i = 0; i < 3; i++) e.dispatch(medal(1));
    expect(pub(e).medallions[1]!.angle).toBe(180);
  });
  it('회전 1·2·1·3 → 풀림 = ROOM 2 완료 (2026-11-14: Puzzle C 없음, 메달 화면에 머묾)', () => {
    const e = engineAt(SOLVE_B);
    const v = pub(e);
    expect(v).toMatchObject({ medallionsSolved: true, view: 'medallions', completed: true, lastUnlock: null });
    expect(v.medallions.every((m) => m.angle === 0)).toBe(true);
    // 자물쇠 퍼즐도 함께 해결 처리 → 이미 등록된 콘텐츠(필수 퍼즐 3개) 그대로 챕터 해결
    expect(e.state.escape!.solvedPuzzleIds).toEqual(expect.arrayContaining([IDS.photos, IDS.medallions, IDS.lock]));
  });
  it('돌린 횟수가 많아도(한 바퀴 더) 같은 방향이면 풀리고, 비밀번호는 그대로 1213', () => {
    const e = engineAt([...TO_B, ...times(7, medal(3)), ...times(5, medal(0)), ...times(2, medal(1)), medal(2)]);
    expect(pub(e).medallionsSolved).toBe(true);
    expect(derivedPassword(ROOM)).toBe('1213');
  });
  it('초기화: 메달만 처음 방향으로, 열쇠·상자·사진 풀림은 유지. 이미 처음 상태면 거부', () => {
    const e = engineAt([...TO_B, medal(0), medal(2)]);
    expect(e.dispatch(mech({ kind: 'resetMedallions' })).ok).toBe(true);
    const v = pub(e);
    expect(v.medallions.map((m) => m.angle)).toEqual([270, 180, 270, 90]);
    expect(v).toMatchObject({ photosSolved: true, keyTaken: true, boxOpened: true, view: 'medallions' });
    expect(e.dispatch(mech({ kind: 'resetMedallions' })).ok).toBe(false);
  });
  it('메달은 상자를 열기 전이나 ROOM 2 완료 뒤에는 돌릴 수 없다', () => {
    expect(engineAt(SOLVE_A).dispatch(medal(0)).ok).toBe(false);
    expect(engineAt(SOLVE_B).dispatch(medal(0)).ok).toBe(false);
  });
});

describe('ROOM 2 완료 (2026-11-14 승인: PUZZLE A → PUZZLE B → ROOM 2 완료, Puzzle C 없음)', () => {
  it('메달을 풀기 전에는 숫자 고리로 갈 수 없고, 숫자 고리 화면이 아니면 뒤로가기 없음', () => {
    const e = engineAt(TO_B);
    expect(e.dispatch(mech({ kind: 'view', to: 'lock' })).ok).toBe(false);
    expect(e.dispatch(mech({ kind: 'view', to: 'medallions' })).ok).toBe(false);
  });
  it('완료 뒤에는 숫자 고리·잠금 해제·화면 전환·메달·초기화 모두 거부 (중복 완료 없음)', () => {
    const e = engineAt(SOLVE_B);
    for (const a of [{ kind: 'view', to: 'lock' }, { kind: 'ring', index: 0, delta: 1 }, { kind: 'unlock' }, { kind: 'medallion', index: 0 }, { kind: 'resetMedallions' }] as SeasonsAction[]) {
      expect(e.dispatch(mech(a)).ok).toBe(false);
    }
    expect(pub(e)).toMatchObject({ completed: true, view: 'medallions' });
  });
  it('완료 → 운영자 「다음」으로 ROOM 3(챕터 3)로, ROOM 2 화면은 사라짐', () => {
    const e = engineAt(SOLVE_B);
    expect(toPublicView(e.state, ctxRooms).escape!.obstacleActive).toBe(false);
    expect(e.dispatch({ type: 'ESCAPE_ADVANCE', toStep: 7 }).ok).toBe(true); // 해결
    expect(e.dispatch({ type: 'ESCAPE_ADVANCE', toStep: 8 }).ok).toBe(true); // 이동
    expect(e.dispatch({ type: 'ESCAPE_ADVANCE', toStep: 9 }).ok).toBe(true); // 챕터 3 장애물
    expect(toPublicView(e.state, ctxRooms).escape!.chapter?.id).toBe('ch3');
    expect(toPublicView(e.state, ctxRooms).escape!.seasonsRoom).toBeNull();
  });
  it('공개 상태에 비밀번호(예전 Puzzle C 답)가 나가지 않는다', () => {
    expect(JSON.stringify(toPublicView(engineAt(SOLVE_B).state, ctxRooms))).not.toContain('1213');
  });
  it('장치 퍼즐은 답 제출·정답 공개 명령으로 풀 수 없다', () => {
    const e = engineAt(TO_B);
    expect(e.dispatch({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: IDS.lock, answer: '1213' }).ok).toBe(false);
    expect(e.dispatch({ type: 'ESCAPE_REVEAL_SOLUTION', puzzleId: IDS.lock }).ok).toBe(false);
    expect(e.dispatch({ type: 'ESCAPE_REVEAL_SOLUTION', puzzleId: IDS.photos }).ok).toBe(false);
  });
  it('힌트는 운영자가 1단계씩, 잠긴 단계의 힌트는 공개 불가', () => {
    const e = engineAt();
    expect(e.dispatch({ type: 'ESCAPE_REVEAL_HINT', puzzleId: IDS.medallions, level: 1 }).ok).toBe(false);
    expect(e.dispatch({ type: 'ESCAPE_REVEAL_HINT', puzzleId: IDS.photos, level: 1 }).ok).toBe(true);
    expect(pub(e).hints).toEqual({ photos: ['h1'], medallions: [], lock: [] });
  });
});

describe('동기화·재접속·중복·권한', () => {
  it('공개 상태는 엔진 상태를 그대로 따른다 (공개 화면·운영자 같은 상태)', () => {
    const e = engineAt([photo(1)]);
    expect(pub(e).selectedSlot).toBe(1);
  });
  it('이벤트 재생(재접속·새로고침) 결과가 같다', () => {
    const e = engineAt([...TO_B, medal(2), mech({ kind: 'resetMedallions' }), ...SOLVE_B.slice(TO_B.length)]);
    const replayed = replayEvents(e.events, ctxRooms);
    expect(replayed.events).toHaveLength(e.events.length);
    expect(toPublicView(replayed.state, ctxRooms)).toEqual(toPublicView(e.state, ctxRooms));
  });
  it('기록된 다음 상태를 조작한 이벤트는 재생에서 버린다 (서버 판정이 기준)', () => {
    const e = engineAt(SOLVE_A);
    const events = e.events.map((ev) => ev) as GameEvent[];
    const last = events.at(-1) as GameEvent & { next: { completed: boolean } };
    events[events.length - 1] = { ...last, next: { ...last.next, completed: true } } as GameEvent;
    const replayed = replayEvents(events, ctxRooms);
    expect(replayed.events.length).toBe(events.length - 1);
  });
  it('같은 commandId 재전송은 한 번만 처리 (회전·잠금 해제 중복 방지)', () => {
    const e = engineAt(TO_B);
    const n = e.events.length;
    expect(e.dispatch({ ...medal(0), commandId: 'dup-1' }).ok).toBe(true);
    const again = e.dispatch({ ...medal(0), commandId: 'dup-1' });
    expect(again).toMatchObject({ ok: true, duplicate: true });
    expect(e.events.length).toBe(n + 1);
    expect(pub(e).medallions[0]!.angle).toBe(0);
  });
  it('조작은 운영자만: 비운영자 403, 운영자는 서버 명령으로 처리', async () => {
    const events = [...engineAt().events];
    const repo: GameRepository = {
      loadContent: async () => ctxRooms,
      loadEvents: async () => [...events],
      async appendEvent({ event }: AppendInput) {
        if (events.some((x) => x.seq === event.seq)) return 'conflict';
        events.push(event);
        return 'ok';
      },
      resetSession: async () => undefined,
      revokeDevices: async () => 0,
    };
    let n = 0;
    const send = (command: GameCommand, isOperator: boolean) => handleGameCommand({
      userId: isOperator ? 'op' : 'someone', isOperator,
      payload: { sessionId: '11111111-1111-4111-8111-111111111111', command: { ...command, commandId: `cmd-${++n}` } }, now: 9,
    }, repo);
    const before = events.length;
    expect((await send(photo(0), false)).status).toBe(403);
    expect(events.length).toBe(before);
    expect((await send(photo(0), true)).status).toBe(200);
    expect(events.at(-1)).toMatchObject({ type: 'ESCAPE_MECH', action: { kind: 'photo', slot: 0 } });
    const grant = { type: 'GRANT_EXP', participantId: 'p2', roomAward: { roomId: ROOM.id, puzzleId: IDS.photos, difficulty: 'normal' } } as const;
    expect((await send(grant, false)).status).toBe(403);
    expect((await send(grant, true)).status).toBe(200);
    expect((await send(grant, true)).status).toBe(422);
  });
  it('ROOM 2 수동 점수는 퍼즐 진행과 독립적이며 퍼즐별로 지급·취소·복원한다', () => {
    const e = engineAt(SOLVE_A);
    const before = e.state.escape;
    const grant = { type: 'GRANT_EXP', participantId: 'p2', roomAward: { roomId: ROOM.id, puzzleId: IDS.photos, difficulty: 'normal' }, commandId: 'room2-award' } as const;
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'p2' }).ok).toBe(false);
    expect(e.dispatch({ ...grant, participantId: 'observer' }).ok).toBe(false);
    expect(e.dispatch({ ...grant, roomAward: { ...grant.roomAward, puzzleId: IDS.lock } }).ok).toBe(false);
    const first = e.dispatch(grant);
    if (!first.ok) throw new Error(first.error);
    expect(e.dispatch(grant)).toMatchObject({ ok: true, duplicate: true });
    expect(e.dispatch({ ...grant, commandId: 'room2-duplicate' }).ok).toBe(false);
    expect(e.dispatch({ ...grant, commandId: 'room2-other', roomAward: { ...grant.roomAward, puzzleId: IDS.medallions } }).ok).toBe(true);
    expect(e.state.escape).toEqual(before);
    const beforeUndo = toPublicView(e.state, ctxRooms);
    expect(beforeUndo.ranking[0]).toMatchObject({ id: 'p2', points: 2 * ctxRooms.config.expByDifficulty.normal });
    const undo = { type: 'REVOKE_GRANT', grantId: first.event.seq } as const;
    expect(e.dispatch(undo).ok).toBe(true);
    expect(e.dispatch(undo).ok).toBe(false);
    expect(replayEvents(e.events, ctxRooms).state).toEqual(e.state);
  });
  it('순수 함수: 같은 상태·같은 조작이면 같은 결과', () => {
    const a = reduceSeasons(ROOM, initialSeasonsState(ROOM), { kind: 'symbol', slot: 0 });
    const b = reduceSeasons(ROOM, initialSeasonsState(ROOM), { kind: 'symbol', slot: 0 });
    expect(a).toEqual(b);
    expect(reduceSeasons(ROOM, initialSeasonsState(ROOM), { kind: 'nope' } as never).ok).toBe(false);
  });
});

describe('힌트 (기존 Stage 3 운영자 힌트 공개 재사용)', () => {
  const hint = (puzzleId: string, level: number): GameCommand => ({ type: 'ESCAPE_REVEAL_HINT', puzzleId, level });
  it('2-A·2-B 힌트는 서로 독립, 1단계씩 순서대로, 같은 단계 반복 거부, 공개 전에는 보이지 않음', () => {
    const e = engineAt(TO_B);
    expect(pub(e).hints).toEqual({ photos: [], medallions: [], lock: [] });
    expect(e.dispatch(hint(IDS.medallions, 2)).ok).toBe(false); // 건너뛰기 불가
    expect(e.dispatch(hint(IDS.medallions, 1)).ok).toBe(true);
    expect(e.dispatch(hint(IDS.medallions, 1)).ok).toBe(false); // 중복
    expect(pub(e).hints).toEqual({ photos: [], medallions: ['m1'], lock: [] });
    expect(e.dispatch(hint(IDS.photos, 1)).ok).toBe(false); // 이미 풀린 2-A
  });
  it('완료 뒤에도 힌트 자동 공개 없음', () => {
    const e = engineAt(SOLVE_B);
    expect(pub(e).hints).toEqual({ photos: [], medallions: [], lock: [] });
  });
  it('공개한 힌트는 재접속(재생) 후에도 그대로', () => {
    const e = engineAt([hint(IDS.photos, 1), hint(IDS.photos, 2), ...SOLVE_A, mech({ kind: 'takeKey' }), mech({ kind: 'openBox' }), hint(IDS.medallions, 1)]);
    const replayed = replayEvents(e.events, ctxRooms);
    expect(toPublicView(replayed.state, ctxRooms).escape!.seasonsRoom!.hints).toEqual({ photos: ['h1', 'h2'], medallions: ['m1'], lock: [] });
  });
  it('힌트 공개는 운영자만 (비운영자 403)', async () => {
    const events = [...engineAt().events];
    const repo: GameRepository = {
      loadContent: async () => ctxRooms, loadEvents: async () => [...events],
      async appendEvent({ event }: AppendInput) { events.push(event); return 'ok'; },
      resetSession: async () => undefined, revokeDevices: async () => 0,
    };
    const send = (isOperator: boolean, id: string) => handleGameCommand({
      userId: 'x', isOperator, payload: { sessionId: '11111111-1111-4111-8111-111111111111', command: { ...hint(IDS.photos, 1), commandId: id } }, now: 9,
    }, repo);
    expect((await send(false, 'h-a')).status).toBe(403);
    expect((await send(true, 'h-b')).status).toBe(200);
  });
});

// ───────────────────────── 실제 설정 (private) ─────────────────────────

const ROOM2_PATH = 'private/stage3-room2.json';
describe.skipIf(!existsSync(ROOM2_PATH))('실제 ROOM 2 설정 (private/stage3-room2.json)', () => {
  const real = (): SeasonsRoom => JSON.parse(readFileSync(ROOM2_PATH, 'utf8'));
  it('승인된 힌트·기본 단서 문구 그대로, 힌트에 비밀번호 숫자 없음', () => {
    const r = real();
    expect(r.medallionClue).toBe('흩어진 문양을 하나의 모습으로 되돌려라.');
    expect(r.hints.photos).toEqual([
      '달력의 첫 장이 아니라, 우리의 첫 번째 기억부터 살펴보세요.',
      '가장 추운 계절에 시작된 기억을 먼저 놓아 보세요.',
      '겨울을 맨 앞에 놓고, 나머지 사진과 심볼을 계절의 흐름에 따라 연결하세요.',
    ]);
    expect(r.hints.medallions).toEqual([
      '문양이 바라보는 방향보다 연결되는 부분을 살펴보세요.',
      '각 장식이 처음 자리에서 얼마나 돌아갔는지도 기억하세요.',
      '겨울부터 차례대로, 원래 위치에서 회전한 횟수가 새로운 열쇠가 됩니다.',
    ]);
    for (const h of [...r.hints.photos, ...r.hints.medallions]) expect(h.replace(/\D/g, '')).not.toContain(r.password);
  });
  it('사진 대응: 겨울 p2 · 봄 p3 · 여름 p1 · 가을 p4, 주소는 local:키 (계절 이름 없음)', () => {
    const r = real();
    expect(Object.fromEntries(r.photos.map((p) => [p.id, p.season]))).toEqual({ p1: 'summer', p2: 'winter', p3: 'spring', p4: 'autumn' });
    expect(r.photos.map((p) => p.url)).toEqual(['local:p1', 'local:p2', 'local:p3', 'local:p4']);
    expect(localPhotoKeys(r)).toEqual(['p1', 'p2', 'p3', 'p4']);
    expect(isSeasonsRoomFinal(r)).toBe(true);
  });
  it('구조 오류 없음, 비밀번호 1213 = 메달 회전 1·2·1·3, 겨울부터 시작, 승인된 환경 단서', () => {
    const r = real();
    expect(validateSeasonsRoom(r).errors).toEqual([]);
    expect(r.password).toBe('1213');
    expect(r.medallions.map(requiredTurns)).toEqual([1, 2, 1, 3]);
    expect(r.solutionOrder).toEqual(['winter', 'spring', 'summer', 'autumn']);
    expect(r.photoClue).toBe('계절은 반복되지만, 모든 기억이 봄에서 시작되는 것은 아니다.');
  });
  it('사진 4장 계절 확인됨, 처음 배치는 섞여 있고 제자리 사진 없음', () => {
    const r = real();
    expect(r.photos.map((p) => p.season).sort()).toEqual(['autumn', 'spring', 'summer', 'winter']);
    expect(validateSeasonsRoom(r).warnings).toEqual([]);
    const byId = new Map(r.photos.map((p) => [p.id, p.season] as const));
    expect(r.startPhotoOrder.filter((id, i) => byId.get(id) === r.solutionOrder[i])).toEqual([]);
    expect(r.startSymbols.filter((s, i) => s === r.solutionOrder[i])).toEqual([]);
  });
  it('사진·계절 대응이 확인되기 전까지 최종 아님 (추측해서 채우지 않음)', () => {
    const r = real();
    for (const p of r.photos) if (p.status === 'pending') expect(p.season).toBeNull();
    if (r.photos.some((p) => p.status === 'pending' || !p.url)) {
      expect(isSeasonsRoomFinal(r)).toBe(false);
      expect(isScriptFinal(withSeasonsRoom(ctxRooms.escape!, r))).toBe(false);
    }
  });
});
