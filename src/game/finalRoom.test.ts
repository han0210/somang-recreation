/**
 * Stage 3 ROOM 3 「마지막 약속」 + 엔딩 광장 테스트.
 * 가상 설정(finalRoomFixtures: 왼쪽 hope 4526, 오른쪽 start 3521)으로 8단 밸브 회로·HOPE 이중 고리 규칙을 검사하고,
 * 실제 설정(private/stage3-room3.json)은 있을 때만 검사한다 (목표 [7,1,1,4] · [1,2,1,3]).
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type AppendInput, type GameRepository, handleGameCommand } from '../server/commandService';
import { createGameEngine, replayEvents } from './engine';
import { validateEscapeScript, withFinalRoom } from './escape';
import {
  type FinalAction, type FinalRoom, type FinalRoomState, finalPuzzleIds, HOPE_CLICKS, HOPE_START, type HopeRing, initialFinalState, reduceFinal, validateFinalRoom,
} from './finalRoom';
import { ctxAllRooms, TEST_FINAL_ROOM as ROOM } from './finalRoomFixtures';
import { maskPuzzleId, passwordPuzzleId } from './photoRoom';
import { TEST_ROOM } from './photoRoomFixtures';
import { participantLocation, toPublicView } from './publicView';
import { ctxRooms } from './seasonsRoomFixtures';
import type { GameCommand, GameEvent } from './types';

const IDS = finalPuzzleIds(ROOM);
const mech = (action: FinalAction): GameCommand => ({ type: 'ESCAPE_MECH', roomId: ROOM.id, action });
const valve = (lock: string, index: number, from: number) => mech({ kind: 'valve', lock, index, from });
const power = (lock: string) => mech({ kind: 'power', lock });
const ringCmd = (ring: HopeRing, attempt: number, click: number) => mech({ kind: 'hopeRing', ring, attempt, click });
/** 밸브를 0000에서 목표로 (각 밸브를 시계 방향으로 d칸) */
const dial = (lock: string, code: string): GameCommand[] => [...code].flatMap((d, i) => Array.from({ length: Number(d) }, (_, k) => valve(lock, i, k)));
/** 한 번의 시도 (3클릭) */
const attempt = (rings: HopeRing[], no = 0): GameCommand[] => rings.map((r, i) => ringCmd(r, no, i));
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
const OPEN_BOTH: GameCommand[] = [...dial('hope', '4526'), power('hope'), ...dial('start', '3521'), power('start')];
const SOLVE: GameCommand[] = [...OPEN_BOTH, ...attempt(['inner', 'outer', 'inner'])];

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
  it('회로 목표는 0–7 숫자 4자리 (8단 밸브에 없는 8·9는 오류)', () => {
    const r: FinalRoom = JSON.parse(JSON.stringify(ROOM));
    r.locks[0]!.code = '4528';
    expect(validateFinalRoom(r).errors.join()).toContain('0–7');
    r.locks[0]!.code = '452';
    expect(validateFinalRoom(r).errors.join()).toContain('0–7');
  });
  it('공개 단서에 회로 목표가 있으면 오류, HOPE 안내·힌트·초대장 필수', () => {
    const r: FinalRoom = JSON.parse(JSON.stringify(ROOM));
    r.locks[0]!.clue = '45-26을 찾아라';
    r.hopeClue = ' ';
    r.hints.hope = [];
    const e = validateFinalRoom(r).errors.join('\n');
    expect(e).toContain('목표가 들어 있습니다');
    expect(e).toContain('HOPE 장치 안내');
    expect(e).toContain('HOPE 장치 힌트');
  });
  it('HOPE 고정 규칙: 처음 안쪽 6 · 바깥쪽 7, 시도당 3클릭 = 정렬까지 필요한 클릭 수와 같다', () => {
    expect(HOPE_START).toEqual({ inner: 6, outer: 7 });
    expect(HOPE_CLICKS).toBe(3);
    expect((8 - HOPE_START.inner) % 8 + (8 - HOPE_START.outer) % 8).toBe(HOPE_CLICKS);
  });
  it('이전 방 비밀번호와 같아야 하는 회로가 다르면 대본 오류 (ROOM 2 → ROOM 3 재사용)', () => {
    const r: FinalRoom = JSON.parse(JSON.stringify(ROOM));
    r.locks[1]!.sameAsRoomId = 'room2';
    expect(validateEscapeScript(withFinalRoom(ctxRooms.escape!, r)).errors.join()).toContain('room2의 비밀번호와 다릅니다');
    r.locks[1]!.code = '1213'; // 가상 ROOM 2 비밀번호
    expect(validateEscapeScript(withFinalRoom(ctxRooms.escape!, r)).errors).toEqual([]);
  });
});

describe('왼쪽 「소망의 기록」 · 오른쪽 「시작의 기록」 (8단 밸브 회로)', () => {
  it('처음: 두 회로 모두 0000, 가운데 봉인, 목표·초대장 없음', () => {
    const v = pub(engineAt());
    expect(v.circuits.map((c) => [c.id, c.title, c.valves.join(''), c.open, c.wrong])).toEqual([['hope', '소망의 기록', '0000', false, false], ['start', '시작의 기록', '0000', false, false]]);
    expect(v.hope).toMatchObject({ active: false, clue: null, inner: 6, outer: 7, clicksLeft: 3 });
    expect(v).toMatchObject({ solved: false, invitation: null });
    const json = JSON.stringify(pubView(engineAt()));
    for (const secret of ['4526', '3521', '[4,5,2,6]', '[3,5,2,1]', '"acceptedAnswers"', ROOM.invitation.call]) expect(json).not.toContain(secret);
  });
  it('밸브 한 번 = 시계 방향 한 칸, 여덟 칸이 모두 다르고 7 다음은 0', () => {
    const seen: number[] = [];
    const e = engineAt();
    for (let k = 0; k < 8; k++) {
      seen.push(pub(e).circuits[0]!.valves[0]!);
      expect(e.dispatch(valve('hope', 0, k)).ok).toBe(true);
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(pub(e).circuits[0]!.valves[0]).toBe(0);
  });
  it('밸브마다 독립 (한 밸브를 돌려도 나머지·반대 회로는 그대로)', () => {
    const e = engineAt([valve('hope', 2, 0), valve('hope', 2, 1)]);
    expect(pub(e).circuits.map((c) => c.valves.join(''))).toEqual(['0020', '0000']);
  });
  it('정답 목표면 그 회로만 풀리고 반대 회로는 그대로, 풀린 회로 재조작·중복 완료 거부', () => {
    const e = engineAt([...dial('hope', '4526'), power('hope')]);
    expect(pub(e).circuits.map((c) => c.open)).toEqual([true, false]);
    expect(pub(e).circuits[1]!.valves.join('')).toBe('0000');
    expect(e.state.escape!.solvedPuzzleIds.filter((id) => id === IDS.lock('hope'))).toHaveLength(1);
    const n = e.events.length;
    expect(e.dispatch(power('hope')).ok).toBe(false);
    expect(e.dispatch(valve('hope', 0, 4)).ok).toBe(false);
    expect(e.events.length).toBe(n);
    expect(pub(e).hope.active).toBe(false);
  });
  it('틀리면 잠긴 채 위치 유지 (어느 밸브가 틀렸는지 없음), 고쳐서 다시 연결하면 풀린다', () => {
    const e = engineAt([...dial('hope', '4527'), power('hope')]);
    const c = pub(e).circuits[0]!;
    expect(c).toMatchObject({ open: false, wrong: true, valves: [4, 5, 2, 7] });
    expect(Object.keys(c).sort()).toEqual(['clue', 'id', 'open', 'seal', 'title', 'valves', 'wrong']);
    expect(JSON.stringify(pubView(e))).not.toContain('4526');
    // 7 → 0 → ... → 6 (한 바퀴 돌아 6으로)
    for (let k = 7; k < 7 + 7; k++) e.dispatch(valve('hope', 3, k % 8));
    expect(pub(e).circuits[0]).toMatchObject({ valves: [4, 5, 2, 6], wrong: false });
    expect(e.dispatch(power('hope')).ok).toBe(true);
    expect(pub(e).circuits[0]!.open).toBe(true);
  });
  it('정확한 8단 비교: 4칸(180°) 차이 상태는 오답 (mod 4 비교 아님)', () => {
    // 목표 4526의 각 자리 +4 (mod 8) = 0162 → 같은 방향 모양이라도 다른 상태
    const e = engineAt([...dial('hope', '0162'), power('hope')]);
    expect(pub(e).circuits[0]).toMatchObject({ open: false, wrong: true });
  });
  it('어느 쪽부터 풀어도 됨: 오른쪽 먼저 → 왼쪽, 둘 다 풀려야 가운데 활성', () => {
    const e = engineAt([...dial('start', '3521'), power('start')]);
    expect(pub(e).circuits.map((c) => c.open)).toEqual([false, true]);
    expect(pub(e).hope.active).toBe(false);
    expect(e.dispatch(ringCmd('inner', 0, 0)).ok).toBe(false);
    for (const c of [...dial('hope', '4526'), power('hope')]) expect(e.dispatch(c).ok).toBe(true);
    expect(pub(e).hope).toMatchObject({ active: true, clue: ROOM.hopeClue });
  });
  it('늦게 도착한 밸브 클릭(화면이 본 단이 다름)은 거부 → 두 번 적용되지 않음', () => {
    const e = engineAt([valve('hope', 0, 0)]);
    expect(e.dispatch(valve('hope', 0, 0)).ok).toBe(false);
    expect(pub(e).circuits[0]!.valves[0]).toBe(1);
  });
  it('회로는 답 제출·정답 공개 명령으로 열 수 없다', () => {
    const e = engineAt();
    expect(e.dispatch({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: IDS.lock('hope'), answer: '4526' }).ok).toBe(false);
    expect(e.dispatch({ type: 'ESCAPE_REVEAL_SOLUTION', puzzleId: IDS.lock('hope') }).ok).toBe(false);
  });
});

describe('가운데 HOPE 이중 고리 (3클릭 시도)', () => {
  it('안쪽 2번 + 바깥쪽 1번 = 성공 (클릭 순서는 자유)', () => {
    for (const order of [['inner', 'inner', 'outer'], ['inner', 'outer', 'inner'], ['outer', 'inner', 'inner']] as HopeRing[][]) {
      const e = engineAt([...OPEN_BOTH, ...attempt(order)]);
      expect(pub(e)).toMatchObject({ solved: true, invitation: ROOM.invitation });
      expect(pub(e).hope).toMatchObject({ inner: 0, outer: 0, clicksLeft: 0 });
      expect(e.state.escape!.solvedPuzzleIds).toContain(IDS.rings);
    }
  });
  it('나머지 3클릭 조합은 모두 실패 → 가운데만 처음 상태로, 회로는 풀린 채', () => {
    const all: HopeRing[][] = [];
    for (const a of ['inner', 'outer'] as const) for (const b of ['inner', 'outer'] as const) for (const c of ['inner', 'outer'] as const) all.push([a, b, c]);
    const wrong = all.filter((o) => !(o.filter((r) => r === 'inner').length === 2));
    expect(wrong).toHaveLength(5);
    for (const order of wrong) {
      const e = engineAt([...OPEN_BOTH, ...attempt(order)]);
      const inner = (6 + order.filter((r) => r === 'inner').length) % 8;
      const outer = (7 + order.filter((r) => r === 'outer').length) % 8;
      expect(pub(e)).toMatchObject({ solved: false, invitation: null });
      expect(pub(e).hope).toMatchObject({ active: true, inner: 6, outer: 7, clicksLeft: 3, attempt: 1, lastWrong: { inner, outer, attempt: 0 } });
      expect(pub(e).circuits.every((c) => c.open)).toBe(true);
      expect(e.state.escape!.solvedPuzzleIds).not.toContain(IDS.rings);
    }
  });
  it('3클릭 전에는 판정하지 않고, 정렬된 모습이 되어도 3클릭을 모두 써야 판정', () => {
    const e = engineAt([...OPEN_BOTH, ...attempt(['inner', 'inner'])]);
    expect(pub(e).hope).toMatchObject({ inner: 0, outer: 7, clicksLeft: 1 });
    expect(pub(e).solved).toBe(false);
  });
  it('실패 후 다음 시도에서 성공할 수 있다', () => {
    const e = engineAt([...OPEN_BOTH, ...attempt(['outer', 'outer', 'outer']), ...attempt(['outer', 'inner', 'inner'], 1)]);
    expect(pub(e).solved).toBe(true);
  });
  it('가운데 초기화(운영자): 쓴 클릭만 처음으로, 회로 그대로, 처음 상태면 거부', () => {
    const e = engineAt([...OPEN_BOTH, ringCmd('inner', 0, 0)]);
    expect(e.dispatch(mech({ kind: 'resetHope' })).ok).toBe(true);
    expect(pub(e).hope).toMatchObject({ inner: 6, outer: 7, clicksLeft: 3, attempt: 1, lastWrong: null });
    expect(pub(e).circuits.every((c) => c.open)).toBe(true);
    expect(e.dispatch(mech({ kind: 'resetHope' })).ok).toBe(false);
  });
  it('늦게 온 클릭·중복 클릭(시도 번호·클릭 번호가 다름)은 거부 → 판정 뒤 다음 시도로 새지 않는다', () => {
    const e = engineAt([...OPEN_BOTH, ...attempt(['outer', 'outer', 'outer'])]);
    const n = e.events.length;
    expect(e.dispatch(ringCmd('inner', 0, 2)).ok).toBe(false); // 이전 시도의 3번째 클릭이 다시 옴
    expect(e.dispatch(ringCmd('inner', 1, 1)).ok).toBe(false); // 순서가 앞선 클릭
    expect(e.events.length).toBe(n);
    expect(pub(e).hope).toMatchObject({ inner: 6, outer: 7, clicksLeft: 3 });
  });
  it('완료 후 모든 조작 거부 (중복 완료 없음), 초대장 공개 중에도 자동으로 엔딩으로 가지 않음', () => {
    const e = engineAt(SOLVE);
    const n = e.events.length;
    expect(e.dispatch(ringCmd('inner', 0, 3)).ok).toBe(false);
    expect(e.dispatch(mech({ kind: 'resetHope' })).ok).toBe(false);
    expect(e.dispatch(power('hope')).ok).toBe(false);
    expect(e.events.length).toBe(n);
    expect(pubView(e).escape).toMatchObject({ ending: false, plaza: null });
    expect(e.state.escape!.solvedPuzzleIds.filter((id) => id === IDS.rings)).toHaveLength(1);
  });
  it('조작은 순수 함수: 같은 상태·조작이면 같은 결과, 이상한 조작 거부', () => {
    const s = initialFinalState(ROOM);
    const a: FinalAction = { kind: 'valve', lock: 'hope', index: 0, from: 0 };
    expect(reduceFinal(ROOM, s, a)).toEqual(reduceFinal(ROOM, s, a));
    expect(reduceFinal(ROOM, s, { kind: 'valve', lock: 'nope', index: 0, from: 0 }).ok).toBe(false);
    expect(reduceFinal(ROOM, s, { kind: 'valve', lock: 'hope', index: 4, from: 0 }).ok).toBe(false);
    const open: FinalRoomState = { ...s, open: { hope: true, start: true } };
    expect(reduceFinal(ROOM, open, { kind: 'hopeRing', ring: 'middle' as HopeRing, attempt: 0, click: 0 }).ok).toBe(false);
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
  it('같은 commandId 재전송은 한 번만 (동력 연결·고리 클릭)', () => {
    const e = engineAt([...dial('hope', '4526')]);
    const n = e.events.length;
    expect(e.dispatch({ ...power('hope'), commandId: 'u-1' }).ok).toBe(true);
    expect(e.dispatch({ ...power('hope'), commandId: 'u-1' })).toMatchObject({ ok: true, duplicate: true });
    expect(e.events.length).toBe(n + 1);
    const f = engineAt(OPEN_BOTH);
    expect(f.dispatch({ ...ringCmd('inner', 0, 0), commandId: 'r-1' }).ok).toBe(true);
    expect(f.dispatch({ ...ringCmd('inner', 0, 0), commandId: 'r-1' })).toMatchObject({ ok: true, duplicate: true });
    expect(pub(f).hope).toMatchObject({ inner: 7, clicksLeft: 2 });
  });
  it('조작된 기록(다음 상태를 바꾼 이벤트)은 재생에서 버린다', () => {
    const e = engineAt([...dial('hope', '4527'), power('hope')]);
    const events = [...e.events] as GameEvent[];
    const last = events.at(-1) as GameEvent & { next: { open: Record<string, boolean> } };
    events[events.length - 1] = { ...last, next: { ...last.next, open: { hope: true, start: false } } } as GameEvent;
    expect(replayEvents(events, ctxAllRooms).events.length).toBe(events.length - 1);
  });
  it('운영자만: 방 조작(밸브·동력·고리·초기화)·사진·순위 발표는 비운영자 403', async () => {
    const atRoom = [...engineAt(OPEN_BOTH).events];
    const roomRepo: GameRepository = {
      loadContent: async () => ctxAllRooms, loadEvents: async () => [...atRoom],
      async appendEvent({ event }: AppendInput) { atRoom.push(event); return 'ok'; },
      resetSession: async () => undefined, revokeDevices: async () => 0,
    };
    let m = 0;
    const sendRoom = (command: GameCommand, isOperator: boolean) => handleGameCommand({
      userId: 'x', isOperator, payload: { sessionId: '11111111-1111-4111-8111-111111111111', command: { ...command, commandId: `r-${++m}` } }, now: 99,
    }, roomRepo);
    const before = atRoom.length;
    for (const cmd of [ringCmd('inner', 0, 0), mech({ kind: 'resetHope' }), valve('hope', 0, 4), power('start')]) {
      expect((await sendRoom(cmd, false)).status).toBe(403);
    }
    expect(atRoom.length).toBe(before);
    expect((await sendRoom(ringCmd('inner', 0, 0), true)).status).toBe(200);
    expect(atRoom.length).toBe(before + 1);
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
    for (const cmd of [{ type: 'ESCAPE_PHOTO', action: 'start' }, { type: 'FINISH_GAME' }, mech({ kind: 'resetHope' })] as GameCommand[]) {
      expect((await send(cmd, false)).status).toBe(403);
    }
    expect((await send({ type: 'ESCAPE_PHOTO', action: 'start' }, true)).status).toBe(200);
  });
});

// ───────────────────────── 실제 설정 (private) ─────────────────────────

const ROOM3_PATH = 'private/stage3-room3.json';
describe.skipIf(!existsSync(ROOM3_PATH))('실제 ROOM 3 설정 (private/stage3-room3.json)', () => {
  const real = (): FinalRoom => JSON.parse(readFileSync(ROOM3_PATH, 'utf8'));
  const run = (r: FinalRoom, actions: FinalAction[], start = initialFinalState(r)) => actions.reduce((s, a) => {
    const x = reduceFinal(r, s, a);
    if (!x.ok) throw new Error(x.error);
    return x.next;
  }, start);
  const dialTo = (lock: string, code: number[]): FinalAction[] => code.flatMap((d, i) => Array.from({ length: d }, (_, k) => ({ kind: 'valve', lock, index: i, from: k }) as FinalAction));
  it('승인된 회로 목표·단서·초대장 문구 (초대장은 원문 그대로)', () => {
    const r = real();
    expect(validateFinalRoom(r).errors).toEqual([]);
    expect(r.locks.map((l) => [l.recordLabel, l.title, l.clue, l.code])).toEqual([
      ['소망의 기록', '소망의 봉인', '우리가 품은 소망은 어디에 기록되어 있는가?', '7114'],
      ['시작의 기록', '시작의 봉인', '우리의 첫 번째 교제는 언제였는가?', '1213'],
    ]);
    expect(r.invitation).toEqual({
      title: '11월 21일 — 소망부 마지막 교제',
      message: '우리의 첫 만남은 지나갔지만,\n마지막 추억은 아직 만들어지지 않았습니다.',
      call: '21일, 우리 모두 꼭 함께해요!',
    });
  });
  it('시작의 기록 = ROOM 2 비밀번호 (실제 ROOM 2 설정과 비교)', () => {
    const r = real();
    if (!existsSync('private/stage3-room2.json')) return;
    const room2 = JSON.parse(readFileSync('private/stage3-room2.json', 'utf8')) as { id: string; password: string };
    expect(r.locks.find((l) => l.sameAsRoomId === room2.id)?.code).toBe(room2.password);
  });
  it('왼쪽 [7,1,1,4] · 오른쪽 [1,2,1,3] 성공, 어느 순서든, 4칸 차이·한 칸 차이는 실패', () => {
    const r = real();
    const left = run(r, [...dialTo('hope', [7, 1, 1, 4]), { kind: 'power', lock: 'hope' }]);
    expect(left.open).toEqual({ hope: true, start: false });
    const right = run(r, [...dialTo('start', [1, 2, 1, 3]), { kind: 'power', lock: 'start' }]);
    expect(right.open).toEqual({ hope: false, start: true });
    for (const wrong of [[3, 1, 1, 4], [7, 1, 1, 0], [7, 5, 5, 0], [7, 1, 1, 5]]) {
      expect(run(r, [...dialTo('hope', wrong), { kind: 'power', lock: 'hope' }]).open.hope).toBe(false);
    }
    const both = run(r, [...dialTo('start', [1, 2, 1, 3]), { kind: 'power', lock: 'start' }, ...dialTo('hope', [7, 1, 1, 4]), { kind: 'power', lock: 'hope' }]);
    const hope = (rings: HopeRing[]) => run(r, rings.map((ring, click) => ({ kind: 'hopeRing', ring, attempt: 0, click }) as FinalAction), both);
    expect(hope(['outer', 'inner', 'inner']).solved).toBe(true);
    expect(hope(['outer', 'outer', 'inner']).solved).toBe(false);
  });
});
