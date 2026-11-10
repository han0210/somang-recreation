/**
 * Stage 3 ROOM 3 「마지막 약속」 + 엔딩 광장 테스트.
 * 가상 설정(finalRoomFixtures: hope 4526, start 3521, 정답 조각 start[1] → hope[2] = 52)으로 규칙을 검사하고,
 * 실제 설정(private/stage3-room3.json)은 있을 때만 검사한다.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type AppendInput, type GameRepository, handleGameCommand } from '../server/commandService';
import { createGameEngine, replayEvents } from './engine';
import { validateEscapeScript, withFinalRoom } from './escape';
import { type FinalAction, type FinalRoom, finalPuzzleIds, initialFinalState, reduceFinal, validateFinalRoom } from './finalRoom';
import { ctxAllRooms, TEST_FINAL_ROOM as ROOM } from './finalRoomFixtures';
import { maskPuzzleId, passwordPuzzleId } from './photoRoom';
import { TEST_ROOM } from './photoRoomFixtures';
import { participantLocation, toPublicView } from './publicView';
import { ctxRooms } from './seasonsRoomFixtures';
import type { GameCommand, GameEvent } from './types';

const IDS = finalPuzzleIds(ROOM);
const mech = (action: FinalAction): GameCommand => ({ type: 'ESCAPE_MECH', roomId: ROOM.id, action });
const ring = (lock: string, index: number, delta: 1 | -1 = 1) => mech({ kind: 'ring', lock, index, delta });
const unlock = (lock: string) => mech({ kind: 'unlock', lock });
const tile = (lock: string, index: number) => mech({ kind: 'tile', lock, index });
/** 고리를 0000에서 code로 (각 고리를 위로 d번) */
const dial = (lock: string, code: string): GameCommand[] => [...code].flatMap((d, i) => Array.from({ length: Number(d) }, () => ring(lock, i)));
const room2 = (a: unknown) => ({ type: 'ESCAPE_MECH', roomId: 'room2', action: a }) as GameCommand;

/** ROOM 1·2를 풀고 챕터 3(ROOM 3) 조사 단계까지 */
const toRoom3: GameCommand[] = [
  { type: 'BOARD', participantId: 'p1' }, { type: 'BOARD', participantId: 'p2' },
  { type: 'START_GAME' }, { type: 'GRANT_EXP', participantId: 'p1' },
  { type: 'START_STAGE', stageId: 2 }, { type: 'START_STAGE', stageId: 3 },
  { type: 'ESCAPE_ADVANCE', toStep: 1 }, { type: 'ESCAPE_ADVANCE', toStep: 2 },
  ...TEST_ROOM.masks.map((m) => ({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: maskPuzzleId(TEST_ROOM, m.no), answer: m.answer! }) as GameCommand),
  { type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: passwordPuzzleId(TEST_ROOM), answer: '26816' },
  ...[3, 4, 5, 6].map((toStep) => ({ type: 'ESCAPE_ADVANCE', toStep }) as GameCommand),
  // ROOM 2 (가상 설정의 정답 조작)
  ...[[0, 1], [1, 3], [2, 3]].flatMap(([a, b]) => [room2({ kind: 'photo', slot: a }), room2({ kind: 'photo', slot: b })]),
  ...[0, 1, 2, 3].flatMap((i) => [room2({ kind: 'symbol', slot: i }), room2({ kind: 'symbol', slot: i })]),
  room2({ kind: 'takeKey' }), room2({ kind: 'openBox' }),
  ...[[0, 1], [1, 2], [2, 1], [3, 3]].flatMap(([i, n]) => Array.from({ length: n! }, () => room2({ kind: 'medallion', index: i }))),
  ...[[0, 1], [1, 2], [2, 1], [3, 3]].flatMap(([i, n]) => Array.from({ length: n! }, () => room2({ kind: 'ring', index: i, delta: 1 }))),
  room2({ kind: 'unlock' }),
  ...[7, 8, 9, 10].map((toStep) => ({ type: 'ESCAPE_ADVANCE', toStep }) as GameCommand),
];
const OPEN_BOTH: GameCommand[] = [...dial('hope', '4526'), unlock('hope'), ...dial('start', '3521'), unlock('start')];
const SOLVE: GameCommand[] = [...OPEN_BOTH, tile('start', 1), tile('hope', 2), mech({ kind: 'confirmTiles' })];

function engineAt(extra: GameCommand[] = []) {
  const e = createGameEngine(ctxAllRooms);
  for (const c of [...toRoom3, ...extra]) {
    const r = e.dispatch(c, 1000);
    if (!r.ok) throw new Error(`${c.type} ${JSON.stringify((c as { action?: unknown }).action ?? '')} 실패: ${r.error}`);
  }
  return e;
}
const pubView = (e: ReturnType<typeof engineAt>) => toPublicView(e.state, ctxAllRooms);
const pub = (e: ReturnType<typeof engineAt>) => pubView(e).escape!.finalRoom!;

describe('방 설정 검사', () => {
  it('가상 설정 오류 없음, 대본 전체(ROOM 1·2·3) 검사 통과', () => {
    expect(validateFinalRoom(ROOM)).toEqual({ errors: [], warnings: [] });
    expect(validateEscapeScript(ctxAllRooms.escape!).errors).toEqual([]);
  });
  it('정답 조각 숫자가 최종 숫자와 다르면 오류, 없는 자리·중복 조각 오류', () => {
    const r: FinalRoom = JSON.parse(JSON.stringify(ROOM));
    r.finalNumber = '25';
    expect(validateFinalRoom(r).errors.join()).toContain('최종 숫자');
    r.tileAnswer = [{ lock: 'start', index: 4 }, { lock: 'start', index: 4 }];
    const e = validateFinalRoom(r).errors.join('\n');
    expect(e).toContain('없는 자리');
    expect(e).toContain('같은 조각');
  });
  it('공개 단서에 자물쇠 번호가 있으면 오류', () => {
    const r: FinalRoom = JSON.parse(JSON.stringify(ROOM));
    r.locks[0]!.clue = '45-26을 찾아라';
    expect(validateFinalRoom(r).errors.join()).toContain('번호가 들어 있습니다');
  });
  it('이전 방 비밀번호와 같아야 하는 자물쇠가 다르면 대본 오류 (ROOM 2 → ROOM 3 재사용)', () => {
    const r: FinalRoom = JSON.parse(JSON.stringify(ROOM));
    r.locks[1]!.sameAsRoomId = 'room2';
    expect(validateEscapeScript(withFinalRoom(ctxRooms.escape!, r)).errors.join()).toContain('room2의 비밀번호와 다릅니다');
    r.locks[1]!.code = '1213'; // 가상 ROOM 2 비밀번호
    r.finalNumber = '22';
    expect(validateEscapeScript(withFinalRoom(ctxRooms.escape!, r)).errors).toEqual([]);
  });
});

describe('3-A 소망의 봉인 · 3-B 시작의 봉인', () => {
  it('처음: 두 자물쇠 0000, 가운데 장치 봉인, 번호·기록·초대장 없음', () => {
    const v = pub(engineAt());
    expect(v.locks.map((l) => [l.id, l.rings.join(''), l.open, l.record])).toEqual([['hope', '0000', false, null], ['start', '0000', false, null]]);
    expect(v).toMatchObject({ tilesActive: false, tileClue: null, solved: false, finalNumber: null, invitation: null });
    const json = JSON.stringify(pubView(engineAt()));
    for (const secret of ['4526', '3521', '"tileAnswer"', '"finalNumber":"52"']) expect(json).not.toContain(secret);
  });
  it('틀린 번호: 잠긴 채, 시도한 번호만 표시', () => {
    const e = engineAt([...dial('hope', '4527'), unlock('hope')]);
    expect(pub(e).locks[0]).toMatchObject({ open: false, lastWrong: '4527', record: null });
    expect(JSON.stringify(pubView(e))).not.toContain('4526');
  });
  it('맞는 번호: 열리고 그 기록(번호)이 조각으로 공개, 다시 조작 거부', () => {
    const e = engineAt([...dial('hope', '4526'), unlock('hope')]);
    expect(pub(e).locks[0]).toMatchObject({ open: true, record: [4, 5, 2, 6] });
    expect(e.state.escape!.solvedPuzzleIds).toContain(IDS.lock('hope'));
    expect(e.dispatch(unlock('hope')).ok).toBe(false);
    expect(e.dispatch(ring('hope', 0)).ok).toBe(false);
  });
  it('두 자물쇠는 독립 (오른쪽 먼저 열어도 됨), 하나만 열면 가운데 장치는 그대로', () => {
    const e = engineAt([...dial('start', '3521'), unlock('start')]);
    expect(pub(e)).toMatchObject({ tilesActive: false });
    expect(pub(e).locks.map((l) => l.open)).toEqual([false, true]);
    expect(e.dispatch(tile('start', 1)).ok).toBe(false);
  });
  it('둘 다 열면 3-C 활성 (단서 공개)', () => {
    const v = pub(engineAt(OPEN_BOTH));
    expect(v.tilesActive).toBe(true);
    expect(v.tileClue).toBe(ROOM.tileClue);
  });
  it('자물쇠는 답 제출·정답 공개 명령으로 열 수 없다', () => {
    const e = engineAt();
    expect(e.dispatch({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: IDS.lock('hope'), answer: '4526' }).ok).toBe(false);
    expect(e.dispatch({ type: 'ESCAPE_REVEAL_SOLUTION', puzzleId: IDS.lock('hope') }).ok).toBe(false);
  });
});

describe('3-C 기억의 조각 (기록·자리·순서 검사)', () => {
  it('정답: 시작의 기록 두 번째 → 소망의 기록 세 번째', () => {
    const e = engineAt(SOLVE);
    const v = pub(e);
    expect(v).toMatchObject({ solved: true, finalNumber: '52', invitation: ROOM.invitation });
    expect(e.state.escape!.solvedPuzzleIds).toContain(IDS.tiles);
  });
  it('순서가 거꾸로면 오답', () => {
    const e = engineAt([...OPEN_BOTH, tile('hope', 2), tile('start', 1), mech({ kind: 'confirmTiles' })]);
    expect(pub(e)).toMatchObject({ solved: false, lastTilesWrong: true });
  });
  it('같은 숫자 "52"라도 출처·자리가 다르면 오답 (hope[1]=5 · start[2]=2 등)', () => {
    for (const pair of [[['hope', 1], ['hope', 2]], [['start', 1], ['start', 2]], [['hope', 1], ['start', 2]]] as const) {
      const e = engineAt([...OPEN_BOTH, tile(pair[0][0], pair[0][1]), tile(pair[1][0], pair[1][1]), mech({ kind: 'confirmTiles' })]);
      expect(pub(e).selected.map((t) => t.digit).join('')).toBe('52');
      expect(pub(e)).toMatchObject({ solved: false, lastTilesWrong: true, finalNumber: null, invitation: null });
    }
  });
  it('조각은 2개까지, 다시 누르면 빼기, 2개가 아니면 맞추기 불가', () => {
    const e = engineAt([...OPEN_BOTH, tile('start', 1)]);
    expect(e.dispatch(mech({ kind: 'confirmTiles' })).ok).toBe(false);
    e.dispatch(tile('hope', 0));
    expect(e.dispatch(tile('hope', 1)).ok).toBe(false);
    e.dispatch(tile('hope', 0)); // 빼기
    expect(pub(e).selected.map((t) => [t.lock, t.index])).toEqual([['start', 1]]);
  });
  it('초기화: 조각만 비우고 열린 자물쇠는 그대로', () => {
    const e = engineAt([...OPEN_BOTH, tile('hope', 1), tile('start', 2), mech({ kind: 'confirmTiles' }), mech({ kind: 'resetTiles' })]);
    expect(pub(e)).toMatchObject({ selected: [], lastTilesWrong: false, tilesActive: true });
    expect(pub(e).locks.every((l) => l.open)).toBe(true);
    expect(e.dispatch(mech({ kind: 'resetTiles' })).ok).toBe(false); // 이미 비어 있음
  });
  it('완료 후 모든 조작 거부 (중복 완료 없음), 초대장 공개 중에도 자동으로 엔딩으로 가지 않음', () => {
    const e = engineAt(SOLVE);
    const n = e.events.length;
    expect(e.dispatch(mech({ kind: 'confirmTiles' })).ok).toBe(false);
    expect(e.dispatch(tile('start', 1)).ok).toBe(false);
    expect(e.events.length).toBe(n);
    expect(pubView(e).escape).toMatchObject({ ending: false, plaza: null });
    expect(e.state.escape!.solvedPuzzleIds.filter((id) => id === IDS.tiles)).toHaveLength(1);
  });
  it('조작은 순수 함수: 같은 상태·조작이면 같은 결과, 이상한 조작 거부', () => {
    const s = initialFinalState(ROOM);
    expect(reduceFinal(ROOM, s, { kind: 'ring', lock: 'hope', index: 0, delta: 1 })).toEqual(reduceFinal(ROOM, s, { kind: 'ring', lock: 'hope', index: 0, delta: 1 }));
    expect(reduceFinal(ROOM, s, { kind: 'ring', lock: 'nope', index: 0, delta: 1 }).ok).toBe(false);
    expect(reduceFinal(ROOM, s, { kind: 'ring', lock: 'hope', index: 4, delta: 1 }).ok).toBe(false);
    expect(reduceFinal(ROOM, s, { kind: 'x' } as never).ok).toBe(false);
  });
});

describe('초대장 → 엔딩 광장 → 단체 사진 → 최종 순위', () => {
  const toPlaza = [...SOLVE, { type: 'ESCAPE_ADVANCE', toStep: 11 } as GameCommand];
  it('운영자가 다음 단계를 눌러야 엔딩 광장 (초대장 현수막 포함)', () => {
    const v = pubView(engineAt(toPlaza));
    expect(v.escape).toMatchObject({ ending: true, finalRoom: null, plaza: { invitation: ROOM.invitation, photo: null } });
  });
  it('참가자 위치: 방탈출 중에는 stage(이동 없음), 엔딩 광장에서만 ending', () => {
    expect(participantLocation(pubView(engineAt()), 'p1')).toBe('stage');
    expect(participantLocation(pubView(engineAt(SOLVE)), 'p1')).toBe('stage');
    const v = pubView(engineAt(toPlaza));
    expect(participantLocation(v, 'p1')).toBe('ending');
    expect(participantLocation(v, 'p3')).toBe('stageJoin'); // 아직 참가하지 않은 사람은 참가 화면
  });
  it('엔딩 광장 중 늦게 참가(BOARD)하면 바로 광장으로 (재접속도 같은 계산)', () => {
    const e = engineAt([...toPlaza, { type: 'BOARD', participantId: 'p3' }]);
    expect(participantLocation(pubView(e), 'p3')).toBe('ending');
    const replayed = replayEvents(e.events, ctxAllRooms);
    expect(participantLocation(toPublicView(replayed.state, ctxAllRooms), 'p3')).toBe('ending');
  });
  it('단체 사진: 시작 시각·길이 기록 → 재개, 중복 시작·광장 밖 시작 거부', () => {
    const e = engineAt(toPlaza);
    expect(e.dispatch({ type: 'ESCAPE_PHOTO', action: 'resume' }).ok).toBe(false);
    expect(e.dispatch({ type: 'ESCAPE_PHOTO', action: 'start' }, 50_000).ok).toBe(true);
    expect(pubView(e).escape!.plaza!.photo).toEqual({ startedAt: 50_000, countdownMs: 5000 });
    expect(e.dispatch({ type: 'ESCAPE_PHOTO', action: 'start' }, 50_100).ok).toBe(false);
    expect(e.dispatch({ type: 'ESCAPE_PHOTO', action: 'resume' }, 60_000).ok).toBe(true);
    expect(pubView(e).escape!.plaza!.photo).toBeNull();
    expect(engineAt(SOLVE).dispatch({ type: 'ESCAPE_PHOTO', action: 'start' }).ok).toBe(false);
  });
  it('최종 순위는 운영자가 FINISH_GAME을 눌러야 (자동 없음), 점수는 Stage 1·2 그대로, 방탈출 점수 없음', () => {
    const e = engineAt(toPlaza);
    expect(pubView(e).phase).toBe('playing');
    const before = pubView(e).ranking.map((r) => [r.id, r.points]);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'p2' }).ok).toBe(false);
    expect(e.dispatch({ type: 'FINISH_GAME' }).ok).toBe(true);
    const v = pubView(e);
    expect(v.phase).toBe('finished');
    expect(v.ranking.map((r) => [r.id, r.points])).toEqual(before);
    expect(participantLocation(v, 'p1')).toBe('finished');
  });
  it('재접속(재생): 방 상태·광장·사진 상태가 같다', () => {
    const e = engineAt([...toPlaza]);
    e.dispatch({ type: 'ESCAPE_PHOTO', action: 'start' }, 70_000);
    const replayed = replayEvents(e.events, ctxAllRooms);
    expect(replayed.events).toHaveLength(e.events.length);
    expect(toPublicView(replayed.state, ctxAllRooms)).toEqual(pubView(e));
  });
  it('같은 commandId 재전송은 한 번만 (잠금 해제·맞추기·사진)', () => {
    const e = engineAt([...dial('hope', '4526')]);
    const n = e.events.length;
    expect(e.dispatch({ ...unlock('hope'), commandId: 'u-1' }).ok).toBe(true);
    expect(e.dispatch({ ...unlock('hope'), commandId: 'u-1' })).toMatchObject({ ok: true, duplicate: true });
    expect(e.events.length).toBe(n + 1);
  });
  it('조작된 기록(다음 상태를 바꾼 이벤트)은 재생에서 버린다', () => {
    const e = engineAt([...dial('hope', '4527'), unlock('hope')]);
    const events = [...e.events] as GameEvent[];
    const last = events.at(-1) as GameEvent & { next: { open: Record<string, boolean> } };
    events[events.length - 1] = { ...last, next: { ...last.next, open: { hope: true, start: false } } } as GameEvent;
    expect(replayEvents(events, ctxAllRooms).events.length).toBe(events.length - 1);
  });
  it('운영자만: 방 조작·사진·순위 발표는 비운영자 403', async () => {
    const events = [...engineAt(toPlaza).events];
    const repo: GameRepository = {
      loadContent: async () => ctxAllRooms, loadEvents: async () => [...events],
      async appendEvent({ event }: AppendInput) { events.push(event); return 'ok'; },
      resetSession: async () => undefined, revokeDevices: async () => 0,
    };
    let n = 0;
    const send = (command: GameCommand, isOperator: boolean) => handleGameCommand({
      userId: 'x', isOperator, payload: { sessionId: '11111111-1111-4111-8111-111111111111', command: { ...command, commandId: `c-${++n}` } }, now: 99,
    }, repo);
    for (const cmd of [{ type: 'ESCAPE_PHOTO', action: 'start' }, { type: 'FINISH_GAME' }, mech({ kind: 'resetTiles' })] as GameCommand[]) {
      expect((await send(cmd, false)).status).toBe(403);
    }
    expect((await send({ type: 'ESCAPE_PHOTO', action: 'start' }, true)).status).toBe(200);
  });
});

// ───────────────────────── 실제 설정 (private) ─────────────────────────

const ROOM3_PATH = 'private/stage3-room3.json';
describe.skipIf(!existsSync(ROOM3_PATH))('실제 ROOM 3 설정 (private/stage3-room3.json)', () => {
  const real = (): FinalRoom => JSON.parse(readFileSync(ROOM3_PATH, 'utf8'));
  it('승인된 번호·단서·조각·초대장 문구', () => {
    const r = real();
    expect(validateFinalRoom(r).errors).toEqual([]);
    expect(r.locks.map((l) => [l.title, l.clue, l.code])).toEqual([
      ['소망의 봉인', '우리가 품은 소망은 어디에 기록되어 있는가?', '7114'],
      ['시작의 봉인', '우리의 첫 번째 교제는 언제였는가?', '1213'],
    ]);
    expect(r.tileClue).toBe('마지막 약속을 열 두 조각은 서로 다른 기억 속에 있다.\n시작의 기록에서는 두 번째 조각을,\n소망의 기록에서는 마지막 숫자 바로 앞의 조각을 찾아라.');
    expect(r.tileAnswer).toEqual([{ lock: 'start', index: 1 }, { lock: 'hope', index: 2 }]);
    expect(r.finalNumber).toBe('21');
    expect(r.invitation).toEqual({
      title: '11월 21일 — 소망부 마지막 교제',
      message: '우리의 첫 만남은 지나갔지만,\n마지막 추억은 아직 만들어지지 않았습니다.',
      call: '21일, 우리 모두 꼭 함께해요!',
    });
  });
  it('시작의 봉인 = ROOM 2 비밀번호 (실제 ROOM 2 설정과 비교)', () => {
    const r = real();
    if (!existsSync('private/stage3-room2.json')) return;
    const room2 = JSON.parse(readFileSync('private/stage3-room2.json', 'utf8')) as { id: string; password: string };
    expect(r.locks.find((l) => l.sameAsRoomId === room2.id)?.code).toBe(room2.password);
  });
  it('실제 번호로 "21"이 되는 다른 조각 조합(예: 시작 [0]=1 · 시작 [1]=2 순서 반대 등)은 오답', () => {
    const r = real();
    let s = initialFinalState(r);
    const step = (a: FinalAction) => { const x = reduceFinal(r, s, a); if (!x.ok) throw new Error(x.error); s = x.next; return x; };
    for (const l of r.locks) { [...l.code].forEach((d, i) => { for (let k = 0; k < Number(d); k++) step({ kind: 'ring', lock: l.id, index: i, delta: 1 }); }); step({ kind: 'unlock', lock: l.id }); }
    const opened = s;
    // 2를 주는 조각은 start[1]뿐, 1을 주는 조각: hope[1], hope[2], start[0], start[2]
    for (const second of [{ lock: 'hope', index: 1 }, { lock: 'start', index: 0 }, { lock: 'start', index: 2 }]) {
      s = opened;
      step({ kind: 'tile', lock: 'start', index: 1 });
      step({ kind: 'tile', lock: second.lock, index: second.index });
      expect(step({ kind: 'confirmTiles' }).next.solved).toBe(false);
    }
    s = opened;
    step({ kind: 'tile', lock: 'start', index: 1 });
    step({ kind: 'tile', lock: 'hope', index: 2 });
    expect(step({ kind: 'confirmTiles' }).next.solved).toBe(true);
  });
});
