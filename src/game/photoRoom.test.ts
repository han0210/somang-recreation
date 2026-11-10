/**
 * Stage 3 Room 1 「가려진 하계수양회 단체사진」 규칙·진행·보안 테스트.
 * 가상 설정(photoRoomFixtures)으로 규칙을 검사하고, 실제 설정(private/stage3-room1.json)은 있을 때만 검사한다.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createGameEngine, replayEvents } from './engine';
import { createEscapeState, isScriptFinal, validateEscapeScript, withPhotoRoom } from './escape';
import { TEST_SCRIPT } from './escapeFixtures';
import {
  isPhotoRoomFinal, maskPuzzleId, passwordPuzzleId, type PhotoRoom, solvePhotoRoom, toPublicPhotoRoom, validatePhotoRoom,
} from './photoRoom';
import { ctxPhotoRoom, TEST_ROOM } from './photoRoomFixtures';
import { toPublicView } from './publicView';
import type { GameCommand } from './types';

const clone = (r: PhotoRoom): PhotoRoom => JSON.parse(JSON.stringify(r));

describe('방 설정 검사', () => {
  it('가상 설정: 오류 없음, 해답 유일, 최종', () => {
    const r = validatePhotoRoom(TEST_ROOM);
    expect(r.errors).toEqual([]);
    expect(r.pending).toEqual([]);
    expect(r.solve.candidates).toEqual([{ 1: '테스트가', 2: '테스트나', 3: '테스트다', 4: '테스트라', 5: '테스트마' }]);
    expect(r.solve.unique).toBe(true);
    expect(isPhotoRoomFinal(TEST_ROOM)).toBe(true);
  });
  it('단서 하나가 빠져 해답이 2개가 되면 오류', () => {
    const room = clone(TEST_ROOM);
    room.clues = room.clues.filter((c) => c.id !== 'c3');
    const r = validatePhotoRoom(room);
    expect(r.solve.candidates).toHaveLength(2);
    expect(r.errors.join()).toContain('해답이 하나로 정해지지 않습니다');
  });
  it('단서끼리 모순되면 오류', () => {
    const room = clone(TEST_ROOM);
    room.clues.push({ id: 'c6', text: 'x', rules: [{ kind: 'row', name: '테스트가', row: 3 }], status: 'verified', sourceRef: 't' });
    expect(validatePhotoRoom(room).errors.join()).toContain('모순');
  });
  it('정답 배정이 단서와 맞지 않으면 오류', () => {
    const room = clone(TEST_ROOM);
    room.masks[0]!.answer = '테스트나';
    room.masks[1]!.answer = '테스트가';
    expect(validatePhotoRoom(room).errors.join()).toContain('정답 배정이 확인된 단서와 맞지 않습니다');
  });
  it('숫자 묶음이 비밀번호와 다르면 오류 (중복 6 포함)', () => {
    const room = clone(TEST_ROOM);
    room.masks[3]!.digit = 7; // 6이 하나만 남음
    expect(validatePhotoRoom(room).errors.join()).toContain('비밀번호 숫자 묶음');
  });
  it('가면 번호 순(또는 거꾸로)으로 읽으면 비밀번호가 되는 배치는 거부', () => {
    for (const order of [[2, 6, 8, 1, 6], [6, 1, 8, 6, 2]]) {
      const room = clone(TEST_ROOM);
      room.masks.forEach((m, i) => { m.digit = order[i]!; });
      expect(validatePhotoRoom(room).errors.join()).toContain('가면 번호 순서');
    }
  });
  it('보기 이름 순서로 읽으면 비밀번호가 되는 배치는 거부', () => {
    const room = clone(TEST_ROOM);
    room.names = ['테스트다', '테스트가', '테스트마', '테스트나', '테스트라']; // 2,6,8,1,6
    expect(validatePhotoRoom(room).errors.join()).toContain('보기 이름 순서');
  });
  it('보기 이름 중복·5개 아님·비밀번호 형식·힌트 부족은 오류', () => {
    const room = clone(TEST_ROOM);
    room.names[1] = room.names[0]!;
    room.password.answer = '2681';
    room.password.hints = ['하나'];
    const e = validatePhotoRoom(room).errors.join('\n');
    expect(e).toContain('보기 이름이 중복');
    expect(e).toContain('숫자 5자리');
    expect(e).toContain('힌트는 3개');
  });
  it('미확인(pending) 사실·단서가 있으면 최종이 아니고 유일해로 인정하지 않는다', () => {
    const room = clone(TEST_ROOM);
    room.masks[4]!.status = 'pending';
    room.masks[4]!.facts = { row: null, holds: null, neighbors: null };
    const r = validatePhotoRoom(room);
    expect(r.pending.length).toBeGreaterThan(0);
    expect(r.solve.unique).toBe(false);
    expect(isPhotoRoomFinal(room)).toBe(false);
  });
  it('미확인 사실은 "판정 불가"로 남고 해답 후보에서 지워지지 않는다 (추측하지 않음)', () => {
    const room = clone(TEST_ROOM);
    for (const m of room.masks) { m.facts = { row: null, holds: null, neighbors: null }; m.rect = null; m.status = 'pending'; }
    const s = solvePhotoRoom(room);
    expect(s.candidates).toHaveLength(120);
    expect(s.undecidedClueIds.sort()).toEqual(['c1', 'c2', 'c3', 'c4', 'c5']);
  });
  it('대본 검사: withPhotoRoom으로 만든 대본은 통과, 방 퍼즐을 손으로 바꾸면 오류', () => {
    const script = withPhotoRoom(TEST_SCRIPT, TEST_ROOM);
    expect(validateEscapeScript(script).errors).toEqual([]);
    const broken = { ...script, puzzles: script.puzzles.map((p) => (p.id === passwordPuzzleId(TEST_ROOM) ? { ...p, acceptedAnswers: ['11111'] } : p)) };
    expect(validateEscapeScript(broken).errors.join()).toContain('방 설정과 다릅니다');
  });
});

// ───────────────────────── 진행 ─────────────────────────

const toRoom: GameCommand[] = [
  { type: 'BOARD', participantId: 'p1' }, { type: 'BOARD', participantId: 'p2' },
  { type: 'START_GAME' }, { type: 'GRANT_EXP', participantId: 'p1' },
  { type: 'START_STAGE', stageId: 2 }, { type: 'START_STAGE', stageId: 3 },
  { type: 'ESCAPE_ADVANCE', toStep: 1 }, { type: 'ESCAPE_ADVANCE', toStep: 2 },
];
const mask = (no: number) => maskPuzzleId(TEST_ROOM, no);
const PW = passwordPuzzleId(TEST_ROOM);
const submit = (puzzleId: string, answer: string): GameCommand => ({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId, answer });
const ANSWERS: Array<[number, string]> = [[1, '테스트가'], [2, '테스트나'], [3, '테스트다'], [4, '테스트라'], [5, '테스트마']];

function engineAt(extra: GameCommand[] = []) {
  const e = createGameEngine(ctxPhotoRoom);
  for (const c of [...toRoom, ...extra]) {
    const r = e.dispatch(c);
    if (!r.ok) throw new Error(`${c.type} 실패: ${r.error}`);
  }
  return e;
}
const room = (e: ReturnType<typeof engineAt>) => toPublicView(e.state, ctxPhotoRoom).escape!.photoRoom!;

describe('가면 확인 → 숫자 공개', () => {
  it('챕터 1 조사 단계에서 방이 보이고, 처음에는 이름·숫자·비밀번호·마지막 단서가 없다', () => {
    const r = room(engineAt());
    expect(r.masks.map((m) => [m.no, m.solved, m.name, m.digit])).toEqual([1, 2, 3, 4, 5].map((n) => [n, false, null, null]));
    expect(r.digits).toEqual([null, null, null, null, null]);
    expect(r).toMatchObject({ passwordUnlocked: false, finalClue: null, doorOpen: false, password: null, photoUrl: '/test/masked.png' });
    expect(r).not.toHaveProperty('names');
  });
  it('맞히면 그 가면의 이름·숫자만 공개되고 후보 이름 목록은 공개되지 않는다', () => {
    const e = engineAt([submit(mask(3), '테스트 다')]); // 띄어쓰기 무시
    const r = room(e);
    expect(r.masks[2]).toMatchObject({ solved: true, name: '테스트다', digit: 2 });
    expect(r.digits).toEqual([null, null, 2, null, null]);
    expect(r).not.toHaveProperty('names');
  });
  it('틀린 이름은 오답으로 기록될 뿐 정답·숫자를 드러내지 않는다', () => {
    const e = engineAt([submit(mask(1), '테스트나')]);
    const r = room(e);
    expect(r.masks[0]).toMatchObject({ solved: false, name: null, digit: null });
    expect(toPublicView(e.state, ctxPhotoRoom).escape!.lastAttempt).toEqual({ puzzleId: mask(1), answer: '테스트나', correct: false });
  });
  it('이미 다른 가면에 확정된 이름은 다시 제출할 수 없다 (이름은 한 번만)', () => {
    const e = engineAt([submit(mask(1), '테스트가')]);
    const r = e.dispatch(submit(mask(2), '테스트가'));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('이미 다른 가면');
  });
  it('보기에 없는 이름은 거부 (오답 기록도 남기지 않음)', () => {
    const e = engineAt();
    const n = e.events.length;
    expect(e.dispatch(submit(mask(1), '없는사람')).ok).toBe(false);
    expect(e.events.length).toBe(n);
  });
  it('어떤 순서로 풀어도 숫자는 가면 번호 자리에 표시된다 (풀이 순서가 비밀번호를 만들지 않음)', () => {
    const order = [5, 2, 4, 1, 3];
    const e = engineAt(order.map((no) => submit(mask(no), ANSWERS[no - 1]![1])));
    expect(room(e).digits).toEqual([6, 1, 2, 6, 8]); // 가면 1~5 숫자 (중복 6 두 칸)
  });
  it('가면 추가 힌트는 운영자가 공개하기 전에는 보이지 않는다', () => {
    const e = engineAt([{ type: 'ESCAPE_SELECT_PUZZLE', puzzleId: mask(2) }]);
    expect(toPublicView(e.state, ctxPhotoRoom).escape!.activePuzzle!.hints).toEqual([]);
    e.dispatch({ type: 'ESCAPE_REVEAL_HINT', puzzleId: mask(2), level: 1 });
    expect(toPublicView(e.state, ctxPhotoRoom).escape!.activePuzzle!.hints).toHaveLength(1);
  });
});

describe('비밀번호', () => {
  const allMasks = ANSWERS.map(([no, n]) => submit(mask(no), n));
  it('가면 5개를 모두 확인하기 전에는 비밀번호 선택·힌트·제출 불가', () => {
    const e = engineAt(allMasks.slice(0, 4));
    expect(e.dispatch({ type: 'ESCAPE_SELECT_PUZZLE', puzzleId: PW }).ok).toBe(false);
    expect(e.dispatch({ type: 'ESCAPE_REVEAL_HINT', puzzleId: PW, level: 1 }).ok).toBe(false);
    expect(e.dispatch(submit(PW, '26816')).ok).toBe(false);
    expect(room(e)).toMatchObject({ passwordUnlocked: false, finalClue: null });
  });
  it('5개 확인 후: 마지막 단서 공개(정확한 문구), 숫자는 자동 정렬하지 않음', () => {
    const r = room(engineAt(allMasks));
    expect(r.passwordUnlocked).toBe(true);
    expect(r.finalClue).toBe('흩어진 다섯 개의 숫자 속에 우리가 함께했던 하루가 남아 있다. 그날의 기억을 되찾아 문을 열어라.');
    expect(r.digits).toEqual([6, 1, 2, 6, 8]);
    expect(r.password).toBeNull();
    expect(JSON.stringify(r)).not.toContain('26816');
  });
  it('힌트는 순서대로 1단계씩만', () => {
    const e = engineAt(allMasks);
    expect(e.dispatch({ type: 'ESCAPE_REVEAL_HINT', puzzleId: PW, level: 2 }).ok).toBe(false);
    e.dispatch({ type: 'ESCAPE_REVEAL_HINT', puzzleId: PW, level: 1 });
    expect(room(e).passwordHints).toEqual(['숫자는 어떤 특별한 날짜를 나타냅니다.']);
    e.dispatch({ type: 'ESCAPE_REVEAL_HINT', puzzleId: PW, level: 2 });
    e.dispatch({ type: 'ESCAPE_REVEAL_HINT', puzzleId: PW, level: 3 });
    expect(room(e).passwordHints).toHaveLength(3);
    expect(e.dispatch({ type: 'ESCAPE_REVEAL_HINT', puzzleId: PW, level: 4 }).ok).toBe(false);
  });
  it('틀린 비밀번호: 문이 열리지 않고 정답을 드러내지 않는다. 숫자 5자리가 아니면 거부', () => {
    const e = engineAt(allMasks);
    expect(e.dispatch(submit(PW, '61268')).ok).toBe(true);
    const r = room(e);
    expect(r).toMatchObject({ doorOpen: false, password: null, lastPasswordAttempt: { answer: '61268', correct: false } });
    expect(JSON.stringify(toPublicView(e.state, ctxPhotoRoom))).not.toContain('26816');
    expect(e.dispatch(submit(PW, '2681')).ok).toBe(false);
    expect(e.dispatch(submit(PW, '이육팔일육')).ok).toBe(false);
  });
  it('운영자 "정답 공개"로는 비밀번호를 열 수 없다 (설정 기본값)', () => {
    const e = engineAt(allMasks);
    const r = e.dispatch({ type: 'ESCAPE_REVEAL_SOLUTION', puzzleId: PW });
    expect(r.ok).toBe(false);
  });
  it('정답(구분 기호 허용) → 문이 열리고 Room 1 완료 → 운영자가 다음 단계(해결)로 진행', () => {
    const e = engineAt([...allMasks, submit(PW, '26-8-16')]);
    const v = toPublicView(e.state, ctxPhotoRoom).escape!;
    expect(v.photoRoom).toMatchObject({ doorOpen: true, password: '26816', photoUrl: '/test/original-secret.png' });
    expect(v.obstacleActive).toBe(false);
    expect(e.dispatch({ type: 'ESCAPE_ADVANCE', toStep: 3 }).ok).toBe(true);
    expect(toPublicView(e.state, ctxPhotoRoom).escape!.step.kind).toBe('resolution');
  });
  it('문을 열기 전에는 다음 단계로 진행할 수 없다', () => {
    const e = engineAt(allMasks);
    expect(e.dispatch({ type: 'ESCAPE_ADVANCE', toStep: 3 }).ok).toBe(false);
  });
});

describe('보안·재접속', () => {
  it('공개 상태 어디에도 풀리지 않은 가면의 인물 대응·원본 사진 주소·비밀번호가 없다', () => {
    const e = engineAt([submit(mask(1), '테스트가')]);
    const json = JSON.stringify(toPublicView(e.state, ctxPhotoRoom));
    expect(json).not.toContain('original-secret');
    expect(json).not.toContain('26816');
    expect(json).not.toContain('"names"');
    const masks = room(e).masks;
    expect(masks.filter((m) => m.name !== null).map((m) => m.name)).toEqual(['테스트가']);
    // 단서 규칙·가면 사실(facts)·정답 필드가 새지 않음
    expect(json).not.toContain('"facts"');
    for (const n of ['테스트나', '테스트다', '테스트라', '테스트마']) expect(json).not.toContain(`"answer":"${n}"`);
    expect(json).not.toContain('"rules"');
  });
  it('챕터 1 조사·해결 단계가 아니면 방 정보 자체를 보내지 않는다 (이후 챕터·이전 단계)', () => {
    const e = createGameEngine(ctxPhotoRoom);
    for (const c of toRoom.slice(0, -1)) e.dispatch(c); // 장애물 단계
    expect(toPublicView(e.state, ctxPhotoRoom).escape!.photoRoom).toBeNull();
  });
  it('이벤트 재생(재접속·새로고침) 결과가 같다', () => {
    const e = engineAt([submit(mask(4), '테스트라'), submit(mask(1), '테스트나'), submit(mask(1), '테스트가')]);
    const replayed = replayEvents(e.events, ctxPhotoRoom);
    expect(replayed.events).toHaveLength(e.events.length);
    expect(toPublicView(replayed.state, ctxPhotoRoom)).toEqual(toPublicView(e.state, ctxPhotoRoom));
  });
  it('Stage 3에서는 개인 EXP를 지급하지 않는다', () => {
    const e = engineAt([submit(mask(1), '테스트가')]);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'p1' }).ok).toBe(false);
  });
});

// ───────────────────────── 실제 설정 (private) ─────────────────────────

const ROOM1_PATH = 'private/stage3-room1.json';
const HAS_ROOM1 = existsSync(ROOM1_PATH);

describe.skipIf(!HAS_ROOM1)('실제 Room 1 설정 (private/stage3-room1.json)', () => {
  const real = (): PhotoRoom => JSON.parse(readFileSync(ROOM1_PATH, 'utf8'));
  it('구조 오류 없음, 승인된 비밀번호·문구·힌트, 숫자 묶음 {2,6,8,1,6}', () => {
    const r = real();
    expect(validatePhotoRoom(r).errors).toEqual([]);
    expect(r.password.answer).toBe('26816');
    expect(r.password.finalClue).toBe('흩어진 다섯 개의 숫자 속에 우리가 함께했던 하루가 남아 있다. 그날의 기억을 되찾아 문을 열어라.');
    expect(r.password.hints).toEqual(['숫자는 어떤 특별한 날짜를 나타냅니다.', '이 사진이 촬영된 날을 떠올려 보세요.', '연도는 두 자리, 월은 한 자리, 일은 두 자리입니다.']);
    expect(r.masks.map((m) => m.digit).sort()).toEqual([1, 2, 6, 6, 8]);
    expect([...r.names].sort()).toEqual(['김의종', '박예은', '안우리', '이차영', '임동호']);
  });
  it('확인된 단서 5개로 해답이 정확히 하나이고, 그것이 설정된 정답 배정이다', () => {
    const r = real();
    const report = validatePhotoRoom(r);
    for (const m of r.masks) if (m.status === 'pending') expect(m.rect).toBeNull(); // 위치를 추측해 넣지 않음
    expect(report.solve.undecidedClueIds).toEqual([]);
    expect(report.solve.candidates).toEqual([Object.fromEntries(r.masks.map((m) => [m.no, m.answer]))]);
  });
  it('공개 화면용 사진 주소가 정해지기 전까지는 최종 아님', () => {
    const r = real();
    expect(isPhotoRoomFinal(r)).toBe(r.maskedPhotoUrl !== null && validatePhotoRoom(r).pending.length === 0);
    if (!r.maskedPhotoUrl) expect(isScriptFinal(withPhotoRoom(TEST_SCRIPT, r))).toBe(false);
  });
});

it('toPublicPhotoRoom: 해결된 가면만 이름을 보여 준다 (단위)', () => {
  const es = createEscapeState();
  const v = toPublicPhotoRoom(TEST_ROOM, { ...es, solvedPuzzleIds: [mask(2)] });
  expect(v.masks.map((m) => m.name)).toEqual([null, '테스트나', null, null, null]);
});
