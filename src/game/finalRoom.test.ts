/**
 * FINAL STAGE · ROOM 3 「마지막 약속」 — 소망호 이중 보안 해킹 테스트 (2026-11-12 승인 규칙).
 * 가상 설정(finalRoomFixtures: 회로 A 1213 · 회로 B 1121, 문구는 [테스트])으로 규칙·추가 힌트(두 사람 점수 기부)·권한·동기화·엔딩을 검사하고,
 * 실제 설정(private/stage3-room3.json)은 있을 때만 검사한다.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type AppendInput, type GameRepository, handleGameCommand } from '../server/commandService';
import { createGameEngine, replayEvents } from './engine';
import { validateEscapeScript } from './escape';
import {
  binaryToDecimal, buildFinalPuzzles, type FinalAction, type FinalRoom, finalPuzzleIds, GRID_SIZE, initialFinalState, NODES_PER_CIRCUIT, reduceFinal, validateFinalRoom,
} from './finalRoom';
import { ctxAllRooms, TEST_FINAL_ROOM as ROOM } from './finalRoomFixtures';
import { maskPuzzleId, passwordPuzzleId } from './photoRoom';
import { TEST_ROOM } from './photoRoomFixtures';
import { participantLocation, toPublicView } from './publicView';
import type { GameCommand, GameEvent } from './types';

const IDS = finalPuzzleIds(ROOM);
const mech = (action: FinalAction): GameCommand => ({ type: 'ESCAPE_MECH', roomId: ROOM.id, action });
const auth = (circuit: string, code: string) => mech({ kind: 'auth', circuit, code });
const hint = (circuit: string, hintNo: number, participantIds: unknown) => ({ type: 'ESCAPE_DUO_HINT', roomId: ROOM.id, circuit, hintNo, participantIds }) as GameCommand;
const room2 = (a: unknown) => ({ type: 'ESCAPE_MECH', roomId: 'room2', action: a }) as GameCommand;

/** ROOM 1·2를 풀고 챕터 3(ROOM 3) 조사 단계까지. 점수: p1 100(정답) · p2 40(보정) · p3 0 */
const toRoom3: GameCommand[] = [
  { type: 'BOARD', participantId: 'p1' }, { type: 'BOARD', participantId: 'p2' },
  { type: 'BOARD', participantId: 'p3' },
  { type: 'START_GAME' }, { type: 'GRANT_EXP', participantId: 'p1' }, { type: 'ADJUST_EXP', participantId: 'p2', delta: 40 },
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
  // 2026-11-14: 메달이 풀리면 ROOM 2 완료 (숫자 고리 자물쇠 Puzzle C 없음)
  ...[7, 8, 9, 10].map((toStep) => ({ type: 'ESCAPE_ADVANCE', toStep }) as GameCommand),
];
const A_OK = [auth('a', '1213')];
const SOLVE = [...A_OK, auth('b', '1121')];

function engineAt(extra: GameCommand[] = []) {
  const e = createGameEngine(ctxAllRooms);
  for (const c of [...toRoom3, ...extra]) {
    const r = e.dispatch(c, 1000);
    if (!r.ok) throw new Error(`${c.type} ${JSON.stringify((c as { action?: unknown }).action ?? '')} 실패: ${r.error}`);
  }
  return e;
}
const pubView = (e: ReturnType<typeof createGameEngine>) => toPublicView(e.state, ctxAllRooms);
const pub = (e: ReturnType<typeof createGameEngine>) => pubView(e).escape!.finalRoom!;
const points = (e: ReturnType<typeof createGameEngine>) => Object.fromEntries(pubView(e).participants.map((p) => [p.id, p.points]));

it('ROOM 3 수동 점수는 회로 상태를 바꾸지 않고 기존 두 사람 힌트 차감과 따로 기록된다', () => {
  const e = engineAt();
  const before = e.state.escape;
  const grant = { type: 'GRANT_EXP', participantId: 'p3', roomAward: { roomId: ROOM.id, puzzleId: IDS.circuit('a'), difficulty: 'hard' }, commandId: 'room3-award' } as const;
  expect(e.dispatch(grant).ok).toBe(true);
  expect(e.state.escape).toEqual(before);
  expect(e.dispatch(grant)).toMatchObject({ ok: true, duplicate: true });
  expect(e.dispatch(hint('a', 1, ['p1'])).ok).toBe(false);
  const previous = points(e);
  expect(e.dispatch(hint('a', 1, ['p1', 'p3'])).ok).toBe(true);
  expect(points(e)).toMatchObject({ p1: previous.p1! - pub(e).hintCost, p3: previous.p3! - pub(e).hintCost });
  expect(e.events.slice(-2).map((ev) => ev.type)).toEqual(['GRANT_EXP', 'ESCAPE_DUO_HINT']);
  expect(replayEvents(e.events, ctxAllRooms).state).toEqual(e.state);
});
/** 공개 상태에 정답(1213·1121)·10진수 값이 없다 */
const noSecrets = (e: ReturnType<typeof createGameEngine>) => {
  const j = JSON.stringify(pubView(e));
  for (const s of ['1213', '1121']) expect(j).not.toContain(s);
};

describe('방 설정 검사', () => {
  it('가상 설정 오류 없음, 대본 전체(ROOM 1·2·3) 검사 통과, 퍼즐은 회로마다 하나 (B는 A 뒤, 퍼즐 자체 힌트 없음)', () => {
    expect(validateFinalRoom(ROOM).errors).toEqual([]);
    expect(validateEscapeScript(ctxAllRooms.escape!).errors).toEqual([]);
    const puzzles = buildFinalPuzzles(ROOM);
    expect(puzzles.map((p) => [p.id, p.requiresPuzzleIds ?? [], p.hints.length])).toEqual([[IDS.circuit('a'), [], 0], [IDS.circuit('b'), [IDS.circuit('a')], 0]]);
  });
  it('퀴즈 A 조건 다섯 개를 만족하는 코드는 1213 하나뿐 (0000–9999 전수 검사)', () => {
    const ok = (c: string) => {
      const d = [...c].map(Number);
      return d.every((x) => x >= 1 && x <= 3) && d[0] === d[2] && d[1] === d[0]! + 1 && d[3] === 3 && d.reduce((a, b) => a + b, 0) === 7;
    };
    expect(Array.from({ length: 10000 }, (_, i) => String(i).padStart(4, '0')).filter(ok)).toEqual(['1213']);
  });
  it('퀴즈 B: 1011₂ = 11, 10101₂ = 21 → 목적지 코드 1121', () => {
    expect([binaryToDecimal('1011'), binaryToDecimal('10101')]).toEqual([11, 21]);
    expect(ROOM.circuits[1]!.encoded!.map(binaryToDecimal).join('')).toBe('1121');
    expect(Number.isNaN(binaryToDecimal('102'))).toBe(true);
    // 문제는 최종 목적지에 관한 것 (운행 기록·연료·정비 기록 아님)
    expect(ROOM.circuits[1]!.clues.join(' ')).toContain('최종 목적지');
    expect(ROOM.circuits[1]!.clues.join(' ')).not.toMatch(/운행|연료|정비/);
  });
  it('설정 오류를 잡는다: 공개 문장에 코드, 2진수와 코드 불일치, 노드 수, 이웃하지 않은 길, B 노드가 A보다 앞, 힌트 3개', () => {
    const bad = (patch: (r: FinalRoom) => FinalRoom) => validateFinalRoom(patch(structuredClone(ROOM))).errors.length;
    expect(bad((r) => { r.circuits[0]!.clues.push('정답은 1213'); return r; })).toBeGreaterThan(0);
    expect(bad((r) => { r.circuits[1]!.encoded = ['1011', '10100']; return r; })).toBeGreaterThan(0);
    expect(bad((r) => { r.circuits[0]!.nodes.pop(); return r; })).toBeGreaterThan(0);
    expect(bad((r) => { r.grid.route.splice(2, 1); return r; })).toBeGreaterThan(0);
    expect(bad((r) => { [r.circuits[0]!.nodes, r.circuits[1]!.nodes] = [r.circuits[1]!.nodes, r.circuits[0]!.nodes]; return r; })).toBeGreaterThan(0);
    expect(bad((r) => { r.circuits[0]!.hints.push('세 번째'); return r; })).toBeGreaterThan(0);
    expect(bad((r) => { r.hintCost = 0; return r; })).toBeGreaterThan(0);
  });
});

describe('보안 회로 매트릭스 (5 × 5, 길 찾기 없음)', () => {
  it('25칸, A 노드 4개 · B 노드 4개, 처음엔 모두 잠김, 입력·출력·끊긴 칸', () => {
    const v = pub(engineAt());
    expect(v.grid.size).toBe(GRID_SIZE);
    expect(v.grid.size ** 2).toBe(25);
    expect(v.circuits.map((c) => [c.id, c.nodes.length, c.restored])).toEqual([['a', NODES_PER_CIRCUIT, false], ['b', NODES_PER_CIRCUIT, false]]);
    expect(new Set([...v.circuits.flatMap((c) => c.nodes), v.grid.input, v.grid.output, ...v.grid.disabled].map(String)).size).toBe(8 + 2 + v.grid.disabled.length);
  });
  it('조작은 인증 하나뿐: 노드 선택·길 연결·회전 같은 조작은 거부 (예전 밸브·고리 조작 포함)', () => {
    for (const action of [{ kind: 'node', cell: [0, 1] }, { kind: 'connect', from: [0, 0], to: [0, 1] }, { kind: 'valve', lock: 'a', index: 0, from: 0 }, { kind: 'hopeRing', ring: 'inner', attempt: 0, click: 0 }, { kind: 'power', lock: 'a' }]) {
      expect(reduceFinal(ROOM, initialFinalState(ROOM), action as never).ok).toBe(false);
    }
  });
});

describe('도착·미션 안내 (운영자 시작 대기) — 챕터 3 장애물 단계', () => {
  /** ROOM 3 조사 단계 바로 앞(장애물 단계)까지 */
  const waitingEngine = () => {
    const e = createGameEngine(ctxAllRooms);
    for (const c of toRoom3.slice(0, -1)) { const r = e.dispatch(c, 1000); if (!r.ok) throw new Error(r.error); }
    return e;
  };
  it('장애물 단계: ROOM 3 화면은 대기(waiting) — 회로는 모두 잠김, 문제·2진수·힌트 문구·정답 없음', () => {
    const e = waitingEngine();
    expect(e.state.escape!.stepIndex).toBe(9);
    const v = pub(e);
    expect(v).toMatchObject({ phase: 'waiting', solved: false, invitation: null, restoredText: null, last: null });
    for (const c of v.circuits) expect(c).toMatchObject({ available: false, active: false, restored: false, clues: null, encoded: null });
    expect(v.circuits.flatMap((c) => c.hints.map((h) => h.text))).toEqual([null, null, null, null]);
    noSecrets(e);
  });
  it('대기 중에는 인증·힌트 구매가 거부된다 (조사 단계가 아님)', () => {
    const e = waitingEngine();
    expect(e.dispatch(auth('a', '1213')).ok).toBe(false);
    expect(e.dispatch(hint('a', 1, ['p1', 'p2'])).ok).toBe(false);
  });
  it('운영자 기존 「다음 단계」(ESCAPE_ADVANCE)가 시작: 회로 A 활성 (phase active), 해결 뒤 phase restored', () => {
    const e = waitingEngine();
    expect(e.dispatch({ type: 'ESCAPE_ADVANCE', toStep: 10 }).ok).toBe(true);
    expect(pub(e)).toMatchObject({ phase: 'active' });
    expect(pub(e).circuits[0]).toMatchObject({ active: true });
    for (const c of SOLVE) expect(e.dispatch(c).ok).toBe(true);
    expect(pub(e)).toMatchObject({ phase: 'restored', solved: true });
  });
  it('참가자는 대기 화면에서도 이동 없음 (위치 stage)', () => {
    const v = pubView(waitingEngine());
    expect(participantLocation(v, 'p1')).toBe('stage');
  });
});

describe('최종 여정 연출 기준 시각 (서버 기록 시각, 화면 연출용)', () => {
  it('단계에 들어간 시각(stepEnteredAt)과 ROOM 3 해결 시각(solvedAt)을 공개 — 연출 시점 계산용, 정답 없음', () => {
    const e = createGameEngine(ctxAllRooms);
    let t = 1000;
    for (const c of toRoom3) { const r = e.dispatch(c, t += 10); if (!r.ok) throw new Error(r.error); }
    const enteredAt = t;
    expect(pubView(e).escape!.stepEnteredAt).toBe(enteredAt);
    expect(pub(e).solvedAt).toBeNull();
    e.dispatch(auth('a', '0000'), t += 10);
    e.dispatch(auth('a', '1213'), t += 10);
    expect(pub(e).solvedAt).toBeNull(); // 회로 A만으로는 해결 아님
    expect(pubView(e).escape!.stepEnteredAt).toBe(enteredAt); // 조작은 단계 시각을 바꾸지 않음
    e.dispatch(auth('b', '1121'), t += 10);
    const solvedAt = t;
    expect(pub(e).solvedAt).toBe(solvedAt);
    expect(e.dispatch(auth('b', '1121'), t += 10).ok).toBe(false); // 다시 해결되지 않음 → 시각 그대로
    expect(pub(e).solvedAt).toBe(solvedAt);
    e.dispatch({ type: 'ESCAPE_ADVANCE', toStep: 11 }, t += 10);
    expect(pubView(e).escape!.stepEnteredAt).toBe(t);
    expect(pubView(e).escape!.plaza).not.toBeNull();
  });
  it('이벤트 재생(새로고침·재접속)에서도 같은 시각', () => {
    const e = createGameEngine(ctxAllRooms);
    let t = 5000;
    for (const c of [...toRoom3, ...SOLVE]) e.dispatch(c, t += 7);
    const replayed = replayEvents(e.events, ctxAllRooms);
    expect(toPublicView(replayed.state, ctxAllRooms).escape!.finalRoom!.solvedAt).toBe(pub(e).solvedAt);
    expect(toPublicView(replayed.state, ctxAllRooms).escape!.stepEnteredAt).toBe(pubView(e).escape!.stepEnteredAt);
  });
});

describe('퀴즈 A — 보안 회로 A 「잠긴 제어 장치」', () => {
  it('처음: 회로 A 차례, 조건 다섯 개 공개, 회로 B 문제·2진수는 숨김, 정답 없음', () => {
    const e = engineAt();
    const [a, b] = pub(e).circuits;
    expect(a).toMatchObject({ active: true, available: true, restored: false, clues: ROOM.circuits[0]!.clues });
    expect(b).toMatchObject({ active: false, available: false, clues: null, encoded: null });
    noSecrets(e);
  });
  it('1213 → A 노드 4개만 복구, B는 잠긴 채 열림 (문제·2진수 공개)', () => {
    const e = engineAt(A_OK);
    const v = pub(e);
    expect(v.circuits.map((c) => [c.id, c.restored, c.active])).toEqual([['a', true, false], ['b', false, true]]);
    expect(v.circuits[1]).toMatchObject({ clues: ROOM.circuits[1]!.clues, encoded: ['1011', '10101'] });
    expect(v.solved).toBe(false);
    expect(e.state.escape!.solvedPuzzleIds).toContain(IDS.circuit('a'));
    noSecrets(e);
  });
  it('틀린 코드: 실패만 기록 (어느 자리가 틀렸는지·정답 없음), 점수·진행 그대로, 바로 다시 입력 가능, 시간 제한 없음', () => {
    const e = engineAt();
    const before = points(e);
    for (const code of ['1231', '1212', '0000', '3213']) expect(e.dispatch(auth('a', code)).ok).toBe(true);
    const v = pub(e);
    expect(v.circuits[0]).toMatchObject({ restored: false, active: true, wrongCount: 4 });
    expect(v.last).toEqual({ circuit: 'a', ok: false, n: 4 });
    expect(points(e)).toEqual(before);
    expect(e.state.grants.length).toBe(engineAt().state.grants.length);
    noSecrets(e);
    expect(e.dispatch(auth('a', '1213'), 9_999_999).ok).toBe(true); // 한참 뒤에도 그대로 인증
    expect(pub(e).circuits[0]!.restored).toBe(true);
  });
  it('형식 오류(네 자리 숫자 아님)는 거부하고 기록하지 않음', () => {
    const e = engineAt();
    const n = e.events.length;
    for (const code of ['121', '12134', '12a3', '', ' 1213']) expect(e.dispatch(auth('a', code)).ok).toBe(false);
    expect(e.dispatch(mech({ kind: 'auth', circuit: 'a', code: 1213 as never })).ok).toBe(false);
    expect(e.events.length).toBe(n);
  });
  it('이미 복구된 A를 다시 인증하면 거부 (두 번 복구되지 않음)', () => {
    const e = engineAt(A_OK);
    const n = e.events.length;
    expect(e.dispatch(auth('a', '1213')).ok).toBe(false);
    expect(e.events.length).toBe(n);
  });
});

describe('퀴즈 B — 최종 목적지 설정', () => {
  it('A 전에는 B 인증 거부 (정답이어도)', () => {
    const e = engineAt();
    expect(e.dispatch(auth('b', '1121'))).toMatchObject({ ok: false });
    expect(pub(e).circuits[1]!.restored).toBe(false);
  });
  it('1121 → B 노드 4개 복구, A 그대로, 노드 8개 = 제어 시스템 복구 = ROOM 3 완료', () => {
    const e = engineAt(SOLVE);
    const v = pub(e);
    expect(v.circuits.every((c) => c.restored)).toBe(true);
    expect(v).toMatchObject({ solved: true, restoredText: ROOM.restoredText, invitation: ROOM.invitation });
    expect(e.state.escape!.solvedPuzzleIds).toEqual(expect.arrayContaining([IDS.circuit('a'), IDS.circuit('b')]));
  });
  it('틀린 B는 A를 건드리지 않음', () => {
    const e = engineAt([...A_OK, auth('b', '1021'), auth('b', '2111')]);
    expect(pub(e).circuits.map((c) => [c.restored, c.wrongCount])).toEqual([[true, 0], [false, 2]]);
  });
  it('완료는 한 번만: 완료 뒤 모든 인증 거부, 다시 기록되지 않음', () => {
    const e = engineAt(SOLVE);
    const n = e.events.length;
    expect(e.dispatch(auth('b', '1121')).ok).toBe(false);
    expect(e.dispatch(auth('a', '1213')).ok).toBe(false);
    expect(e.events.length).toBe(n);
  });
});

describe('추가 힌트 — 두 사람 점수 기부 (사람당 25점, 잠정)', () => {
  it('기부자 없음·한 명·같은 사람 두 번·형식 오류는 거부, 아무도 차감되지 않음', () => {
    const e = engineAt();
    const before = points(e);
    for (const ids of [[], ['p1'], ['p1', 'p1'], ['p1', 'p2', 'p3'], 'p1', [1, 2]]) expect(e.dispatch(hint('a', 1, ids)).ok).toBe(false);
    expect(points(e)).toEqual(before);
    expect(pub(e).circuits[0]!.hints.map((h) => h.text)).toEqual([null, null]);
  });
  it('점수가 모자라거나 입장하지 않았거나 없는 사람(운영자 등)이 섞이면 거부 → 두 사람 모두 차감되지 않음', () => {
    const e = engineAt();
    const before = points(e);
    expect(e.dispatch(hint('a', 1, ['p1', 'p3'])).ok).toBe(false); // p3 0점
    expect(e.dispatch(hint('a', 1, ['p1', 'operator'])).ok).toBe(false);
    expect(e.dispatch(hint('a', 1, ['p1', 'p4'])).ok).toBe(false); // 입장하지 않음
    expect(points(e)).toEqual(before);
    expect(pub(e).circuits[0]!.hints[0]!.text).toBeNull();
  });
  it('서로 다른 두 사람 → 둘만 25점씩 차감, 그 뒤에 힌트 1 공개 (기부자 표시), 순위 다시 계산', () => {
    const e = engineAt();
    const before = points(e);
    expect(e.dispatch(hint('a', 1, ['p1', 'p2'])).ok).toBe(true);
    expect(points(e)).toEqual({ ...before, p1: before.p1! - 25, p2: before.p2! - 25 });
    expect(pub(e).circuits[0]!.hints).toEqual([
      { no: 1, text: ROOM.circuits[0]!.hints[0], by: ['p1', 'p2'], cost: 25 }, { no: 2, text: null, by: null, cost: null },
    ]);
    const ranked = pubView(e).ranking.map((p) => [p.id, p.points]);
    expect(ranked).toEqual([...ranked].sort((x, y) => (y[1] as number) - (x[1] as number)));
    noSecrets(e);
  });
  it('순서대로만: 힌트 2를 먼저 살 수 없고, 같은 힌트를 다시 사면 거부 (다시 차감 없음), 힌트는 회로마다 2개까지', () => {
    const e = engineAt([{ type: 'ADJUST_EXP', participantId: 'p3', delta: 100 }]);
    expect(e.dispatch(hint('a', 2, ['p1', 'p2'])).ok).toBe(false);
    expect(e.dispatch(hint('a', 1, ['p1', 'p2'])).ok).toBe(true);
    const after1 = points(e);
    expect(e.dispatch(hint('a', 1, ['p1', 'p3'])).ok).toBe(false);
    expect(points(e)).toEqual(after1);
    expect(e.dispatch(hint('a', 2, ['p3', 'p1'])).ok).toBe(true);
    expect(e.dispatch(hint('a', 3, ['p3', 'p2'])).ok).toBe(false);
    expect(pub(e).circuits[0]!.hints.map((h) => h.no + ':' + (h.text !== null))).toEqual(['1:true', '2:true']);
  });
  it('같은 commandId로 두 번 눌러도 한 번만 차감 (두 번 클릭·재전송)', () => {
    const e = engineAt();
    const before = points(e);
    expect(e.dispatch({ ...hint('a', 1, ['p1', 'p2']), commandId: 'h-1' }).ok).toBe(true);
    expect(e.dispatch({ ...hint('a', 1, ['p1', 'p2']), commandId: 'h-1' })).toMatchObject({ ok: true, duplicate: true });
    expect(points(e)).toEqual({ ...before, p1: before.p1! - 25, p2: before.p2! - 25 });
  });
  it('회로 B 힌트는 B가 열린 뒤에만, 복구된 회로·완료 뒤에는 살 수 없음, 틀린 코드는 차감 없음', () => {
    const e = engineAt([{ type: 'ADJUST_EXP', participantId: 'p3', delta: 100 }]);
    expect(e.dispatch(hint('b', 1, ['p1', 'p2'])).ok).toBe(false);
    e.dispatch(auth('a', '1213'));
    expect(e.dispatch(hint('a', 1, ['p1', 'p2'])).ok).toBe(false);
    expect(e.dispatch(hint('b', 1, ['p1', 'p3'])).ok).toBe(true);
    expect(pub(e).circuits[1]!.hints[0]!.text).toBe(ROOM.circuits[1]!.hints[0]);
    e.dispatch(auth('b', '1120'));
    e.dispatch(auth('b', '1121'));
    expect(e.dispatch(hint('b', 2, ['p1', 'p3'])).ok).toBe(false);
  });
  it('Undo: 기부 기록은 사람마다 따로 취소(REVOKE_GRANT) → 그 사람 점수만 돌아오고 공개된 힌트는 그대로', () => {
    const e = engineAt();
    const before = points(e);
    e.dispatch(hint('a', 1, ['p1', 'p2']));
    const gifts = e.state.grants.filter((g) => g.questionId === `${ROOM.id}-a-hint-1`);
    expect(gifts.map((g) => [g.participantId, g.amount])).toEqual([['p1', -25], ['p2', -25]]);
    expect(new Set(e.state.grants.map((g) => g.id)).size).toBe(e.state.grants.length); // 지급 기록 ID 중복 없음
    expect(e.dispatch({ type: 'REVOKE_GRANT', grantId: gifts[1]!.id }).ok).toBe(true);
    expect(points(e)).toEqual({ ...before, p1: before.p1! - 25 });
    expect(pub(e).circuits[0]!.hints[0]!.text).not.toBeNull();
    expect(e.dispatch(hint('a', 1, ['p1', 'p2'])).ok).toBe(false); // 다시 사지 않음
  });
  it('예전 무료 힌트 공개(ESCAPE_REVEAL_HINT)로는 ROOM 3 힌트를 열 수 없다', () => {
    expect(engineAt().dispatch({ type: 'ESCAPE_REVEAL_HINT', puzzleId: IDS.circuit('a'), level: 1 }).ok).toBe(false);
  });
});

describe('동기화·재접속·권한', () => {
  it('재접속(재생): 복구된 회로·틀린 횟수·산 힌트·점수가 같다', () => {
    const e = engineAt([auth('a', '1111'), hint('a', 1, ['p1', 'p2']), ...A_OK, auth('b', '1001')]);
    const replayed = replayEvents(e.events, ctxAllRooms);
    expect(replayed.events).toHaveLength(e.events.length);
    expect(toPublicView(replayed.state, ctxAllRooms)).toEqual(pubView(e));
  });
  it('같은 commandId 재전송은 한 번만 (인증)', () => {
    const e = engineAt();
    expect(e.dispatch({ ...auth('a', '1213'), commandId: 'a-1' }).ok).toBe(true);
    expect(e.dispatch({ ...auth('a', '1213'), commandId: 'a-1' })).toMatchObject({ ok: true, duplicate: true });
    expect(pub(e).last).toEqual({ circuit: 'a', ok: true, n: 1 });
  });
  it('조작된 기록(복구 상태를 바꾼 틀린 인증·비용을 바꾼 힌트)은 재생에서 버린다', () => {
    const e = engineAt([auth('a', '9999')]);
    const events = [...e.events] as GameEvent[];
    const last = events.at(-1) as GameEvent & { next: { restored: Record<string, boolean> } };
    events[events.length - 1] = { ...last, next: { ...last.next, restored: { a: true, b: false } } } as GameEvent;
    expect(replayEvents(events, ctxAllRooms).events.length).toBe(events.length - 1);
  });
  it('운영자만: 인증·힌트 구매는 비운영자(참가자 기기) 403, 운영자는 200', async () => {
    const events = [...engineAt().events];
    const repo: GameRepository = {
      loadContent: async () => ctxAllRooms, loadEvents: async () => [...events],
      async appendEvent({ event }: AppendInput) { events.push(event); return 'ok'; },
      resetSession: async () => undefined, revokeDevices: async () => 0,
    };
    let n = 0;
    const send = (command: GameCommand, isOperator: boolean) => handleGameCommand({
      userId: 'x', isOperator, payload: { sessionId: '11111111-1111-4111-8111-111111111111', command: { ...command, commandId: `c-${++n}` } }, now: 99,
    }, repo);
    const before = events.length;
    for (const cmd of [auth('a', '1213'), hint('a', 1, ['p1', 'p2'])]) expect((await send(cmd, false)).status).toBe(403);
    expect(events.length).toBe(before);
    expect((await send(hint('a', 1, ['p1', 'p2']), true)).status).toBe(200);
    expect((await send(auth('a', '1213'), true)).status).toBe(200);
    expect(events.length).toBe(before + 2);
  });
});

describe('ROOM 3 완료 → 초대장 → 엔딩 광장 (기존 흐름 그대로)', () => {
  const toPlaza = [...SOLVE, { type: 'ESCAPE_ADVANCE', toStep: 11 } as GameCommand];
  it('완료 전에는 초대장 없음, 엔딩 광장으로 갈 수 없음', () => {
    const e = engineAt(A_OK);
    expect(pub(e).invitation).toBeNull();
    expect(e.dispatch({ type: 'ESCAPE_ADVANCE', toStep: 11 }).ok).toBe(false);
  });
  it('완료 뒤 초대장 공개, 자동 이동 없음 → 운영자가 다음 단계를 눌러야 엔딩 광장 (초대장 현수막 그대로)', () => {
    const e = engineAt(SOLVE);
    expect(pubView(e).escape!.ending).toBe(false);
    const v = pubView(engineAt(toPlaza));
    expect(v.escape).toMatchObject({ ending: true, finalRoom: null, plaza: { invitation: ROOM.invitation, photo: null } });
  });
  it('엔딩 광장: 참가자 위치·단체 사진·최종 순위 표시는 그대로 동작', () => {
    const e = engineAt(toPlaza);
    expect(participantLocation(pubView(e), 'p1')).toBe('ending');
    expect(e.dispatch({ type: 'ESCAPE_PHOTO', action: 'start' }, 50_000).ok).toBe(true);
    expect(e.dispatch({ type: 'ESCAPE_RANKING', visible: true }).ok).toBe(true);
    expect(pubView(e).escape!.plaza).toMatchObject({ rankingVisible: true, photo: { startedAt: 50_000 } });
    expect(e.dispatch({ type: 'ESCAPE_ADVANCE', toStep: 11 }).ok).toBe(false); // 엔딩 전환 중복 없음
  });
});

// ───────────────────────── 실제 설정 (private) ─────────────────────────

const ROOM3_PATH = 'private/stage3-room3.json';
const BEFORE_PATH = 'private/stage3-room3.before-dual-hacking-20261112.json';
describe.skipIf(!existsSync(ROOM3_PATH))('실제 ROOM 3 설정 (private/stage3-room3.json)', () => {
  const real = () => JSON.parse(readFileSync(ROOM3_PATH, 'utf8')) as FinalRoom;
  it('오류 없음, 회로 A 1213 · 회로 B 1121 (1011₂ · 10101₂), 승인된 B 문제·힌트 문구', () => {
    const r = real();
    expect(validateFinalRoom(r).errors).toEqual([]);
    expect(r.circuits.map((c) => [c.id, c.code])).toEqual([['a', '1213'], ['b', '1121']]);
    expect(r.circuits[0]!.title).toBe('보안 회로 A — 잠긴 제어 장치');
    expect([r.circuits[1]!.title, r.circuits[1]!.subtitle, r.circuits[1]!.encoded]).toEqual(['최종 목적지 설정', 'DESTINATION AUTHENTICATION', ['1011', '10101']]);
    expect(r.circuits[1]!.clues).toEqual(['소망호의 최종 목적지 코드가 암호화되었습니다.', '두 개의 2진수를 10진수로 변환한 뒤, 순서대로 연결하여 네 자리 목적지 코드를 완성하세요.']);
    expect(r.circuits[1]!.hints).toEqual(['2진수는 오른쪽부터 1, 2, 4, 8, 16의 자리값을 가집니다. 숫자 1이 있는 자리의 값만 더해 보세요.', '첫 번째 2진수는 11을 의미합니다. 두 번째 2진수를 해독하여 목적지 코드를 완성하세요.']);
    expect(r.hintCost).toBe(25);
  });
  it.skipIf(!existsSync(BEFORE_PATH))('초대장 문구는 예전 설정과 한 글자도 다르지 않다', () => {
    expect(real().invitation).toEqual((JSON.parse(readFileSync(BEFORE_PATH, 'utf8')) as FinalRoom).invitation);
  });
});
