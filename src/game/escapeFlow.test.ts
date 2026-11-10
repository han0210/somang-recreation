/**
 * Stage 3 진행 엔진 테스트 (TC-081, TC-084~097)
 * 운영자 명령 → 엔진 검증 → 이벤트 기록. 공개 화면은 toPublicView로만 확인한다.
 */
import { describe, expect, it } from 'vitest';
import { createGameEngine } from './engine';
import { ctxEscape } from './escapeFixtures';
import { toPublicView } from './publicView';
import type { GameCommand } from './types';

function run(cmds: GameCommand[], ctx = ctxEscape) {
  const engine = createGameEngine(ctx);
  for (const c of cmds) {
    const r = engine.dispatch(c);
    if (!r.ok) throw new Error(`${c.type} 실패: ${r.error}`);
  }
  return engine;
}

/** 로비 → Stage1 지급 → Stage2 → Stage3 시작(step 0) */
const toStage3: GameCommand[] = [
  { type: 'BOARD', participantId: 'p1' }, { type: 'BOARD', participantId: 'p2' },
  { type: 'START_GAME' }, { type: 'GRANT_EXP', participantId: 'p1' },
  { type: 'START_STAGE', stageId: 2 }, { type: 'START_STAGE', stageId: 3 },
];
const adv = (toStep: number): GameCommand => ({ type: 'ESCAPE_ADVANCE', toStep });
/** 챕터1 조사 단계(step 2)까지 */
const toCh1: GameCommand[] = [...toStage3, adv(1), adv(2)];
const solveCh1: GameCommand[] = [
  ...toCh1, { type: 'ESCAPE_INVESTIGATE', objectId: 'o-clock' },
  { type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: 'p1', answer: '09-15' },
];

describe('12단계 진행 (TC-084, TC-085)', () => {
  it('Stage 3 시작 시 프롤로그(이동) 단계, 열차는 움직인다', () => {
    const e = run(toStage3);
    expect(e.state.escape?.stepIndex).toBe(0);
    expect(toPublicView(e.state, ctxEscape).escape).toMatchObject({ step: { index: 0, total: 12, kind: 'travel' }, train: 'moving' });
  });
  it('다음 단계만 지정할 수 있다 (건너뛰기·연속 클릭 방지)', () => {
    const e = run(toStage3);
    expect(e.dispatch(adv(2)).ok).toBe(false);
    expect(e.dispatch(adv(1)).ok).toBe(true);
    expect(e.dispatch(adv(1)).ok).toBe(false);
    expect(toPublicView(e.state, ctxEscape).escape).toMatchObject({ train: 'stopped', obstacleActive: true, chapter: { id: 'ch1' } });
  });
  it('필수 퍼즐을 풀기 전에는 조사 단계를 떠날 수 없다', () => {
    const e = run(toCh1);
    expect(e.dispatch(adv(3)).ok).toBe(false);
  });
  it('풀면 장애물이 사라지고 다음 단계로 진행', () => {
    const e = run([...solveCh1, adv(3)]);
    expect(toPublicView(e.state, ctxEscape).escape).toMatchObject({ step: { kind: 'resolution' }, obstacleActive: false, train: 'stopped' });
    e.dispatch(adv(4));
    expect(toPublicView(e.state, ctxEscape).escape?.train).toBe('moving');
  });
  it('엔딩은 챕터3 해결 후에만, 엔딩에서 게임 종료 → 최종 순위 (TC-097)', () => {
    const e = run([
      ...solveCh1, adv(3), adv(4), adv(5), adv(6),
      { type: 'ESCAPE_REVEAL_SOLUTION', puzzleId: 'p2a' }, { type: 'ESCAPE_REVEAL_SOLUTION', puzzleId: 'p2b' },
      adv(7), adv(8), adv(9), adv(10),
    ]);
    expect(e.dispatch(adv(11)).ok).toBe(false);
    e.dispatch({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: 'p3', answer: '소망 역' });
    expect(e.dispatch(adv(11)).ok).toBe(true);
    const v = toPublicView(e.state, ctxEscape);
    expect(v.escape).toMatchObject({ ending: true, train: 'arrived' });
    expect(e.dispatch(adv(12)).ok).toBe(false);
    expect(e.dispatch({ type: 'FINISH_GAME' }).ok).toBe(true);
    expect(toPublicView(e.state, ctxEscape).ranking[0]).toMatchObject({ id: 'p1', points: 50 });
  });
  it('Stage 3 밖에서는 Stage 3 명령 불가', () => {
    const e = run(toStage3.slice(0, 3));
    expect(e.dispatch(adv(1)).ok).toBe(false);
    expect(e.dispatch({ type: 'ESCAPE_INVESTIGATE', objectId: 'o-clock' }).ok).toBe(false);
  });
});

describe('조사와 단서 (TC-086, TC-087)', () => {
  it('현재 챕터의 조사 단계에서 물건을 한 번 조사하면 단서가 공개된다', () => {
    const e = run(toCh1);
    expect(e.dispatch({ type: 'ESCAPE_INVESTIGATE', objectId: 'o-photo' }).ok).toBe(false); // 다른 챕터
    expect(e.dispatch({ type: 'ESCAPE_INVESTIGATE', objectId: 'o-note' }).ok).toBe(true);
    expect(e.dispatch({ type: 'ESCAPE_INVESTIGATE', objectId: 'o-note' }).ok).toBe(false); // 이미 조사
    expect(e.state.escape?.evidenceIds).toEqual(['e-note', 'e-sign']);
    const objects = toPublicView(e.state, ctxEscape).escape!.objects;
    expect(objects).toEqual([
      { id: 'o-clock', label: '시계', investigated: false },
      { id: 'o-note', label: '수첩', investigated: true },
    ]);
  });
  it('장애물 단계(조사 전)에서는 조사 불가', () => {
    const e = run([...toStage3, adv(1)]);
    expect(e.dispatch({ type: 'ESCAPE_INVESTIGATE', objectId: 'o-clock' }).ok).toBe(false);
  });
  it('물건 없는 단서는 운영자가 직접 공개, 현재 챕터만', () => {
    const e = run([...solveCh1, adv(3), adv(4), adv(5), adv(6)]);
    expect(e.dispatch({ type: 'ESCAPE_REVEAL_EVIDENCE', evidenceId: 'e-map' }).ok).toBe(false);
    expect(e.dispatch({ type: 'ESCAPE_REVEAL_EVIDENCE', evidenceId: 'e-poster' }).ok).toBe(true);
    expect(e.dispatch({ type: 'ESCAPE_REVEAL_EVIDENCE', evidenceId: 'e-poster' }).ok).toBe(false);
  });
  it('이전 챕터 단서는 이후 챕터와 재생 후에도 유지된다', () => {
    const e = run([...solveCh1, adv(3), adv(4), adv(5), adv(6), { type: 'ESCAPE_INVESTIGATE', objectId: 'o-photo' }]);
    const v = toPublicView(e.state, ctxEscape).escape!;
    expect(v.evidence.map((x) => x.id)).toEqual(['e-clock', 'e-photo']);
    expect(v.evidence[1]).toMatchObject({ origin: 'placeholder' });
    const restored = createGameEngine(ctxEscape, e.events);
    expect(restored.state).toEqual(e.state);
  });
});

describe('퍼즐과 힌트 (TC-081, TC-089~091)', () => {
  it('오답은 실패 응답만, 바로 재시도 가능, 아무것도 잃지 않는다', () => {
    const e = run([...toCh1, { type: 'ESCAPE_INVESTIGATE', objectId: 'o-clock' }]);
    const r = e.dispatch({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: 'p1', answer: '1234' });
    expect(r.ok && r.event.type === 'ESCAPE_SUBMIT_ANSWER' && r.event.correct).toBe(false);
    const v = toPublicView(e.state, ctxEscape).escape!;
    expect(v.lastAttempt).toEqual({ puzzleId: 'p1', answer: '1234', correct: false });
    expect(v.evidence).toHaveLength(1);
    expect(e.state.exp.p1).toBe(50);
    expect(e.dispatch({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: 'p1', answer: '0915' }).ok).toBe(true);
    expect(e.state.escape?.solvedPuzzleIds).toEqual(['p1']);
    expect(e.dispatch({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: 'p1', answer: '0915' }).ok).toBe(false); // 이미 해결
  });
  it('빈 답은 거부', () => {
    const e = run(toCh1);
    expect(e.dispatch({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: 'p1', answer: '   ' }).ok).toBe(false);
  });
  it('선행 퍼즐이 풀려야 다음 퍼즐을 열 수 있다', () => {
    const e = run([...solveCh1, adv(3), adv(4), adv(5), adv(6)]);
    expect(e.dispatch({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: 'p2b', answer: '△○□☆' }).ok).toBe(false);
    expect(e.dispatch({ type: 'ESCAPE_SELECT_PUZZLE', puzzleId: 'p2b' }).ok).toBe(false);
    e.dispatch({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: 'p2a', answer: 'b a c' });
    expect(e.dispatch({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: 'p2b', answer: '△ ○ □ ☆' }).ok).toBe(true);
  });
  it('다른 챕터의 퍼즐은 제출·선택 불가', () => {
    const e = run(toCh1);
    expect(e.dispatch({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: 'p3', answer: '소망역' }).ok).toBe(false);
    expect(e.dispatch({ type: 'ESCAPE_SELECT_PUZZLE', puzzleId: 'p3' }).ok).toBe(false);
  });
  it('힌트는 한 단계씩, 힌트 수를 넘지 않는다', () => {
    const e = run([...toCh1, { type: 'ESCAPE_SELECT_PUZZLE', puzzleId: 'p1' }]);
    expect(e.dispatch({ type: 'ESCAPE_REVEAL_HINT', puzzleId: 'p1', level: 2 }).ok).toBe(false);
    for (const level of [1, 2, 3]) expect(e.dispatch({ type: 'ESCAPE_REVEAL_HINT', puzzleId: 'p1', level }).ok).toBe(true);
    expect(e.dispatch({ type: 'ESCAPE_REVEAL_HINT', puzzleId: 'p1', level: 4 }).ok).toBe(false);
    const p = toPublicView(e.state, ctxEscape).escape!.activePuzzle!;
    expect(p).toMatchObject({ id: 'p1', hintLevel: 3, maxHints: 3, solved: false, solution: null });
    expect(p.hints).toHaveLength(3);
    expect(e.dispatch({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: 'p1', answer: '0915' }).ok).toBe(true); // 힌트를 다 써도 잠기지 않음
  });
  it('운영자 정답 공개(진행 조절): 해결 처리 + 정답 표시', () => {
    const e = run([...toCh1, { type: 'ESCAPE_REVEAL_SOLUTION', puzzleId: 'p1' }]);
    expect(e.state.escape?.solvedPuzzleIds).toEqual(['p1']);
    expect(toPublicView(e.state, ctxEscape).escape!.activePuzzle).toMatchObject({ solved: true, solution: '0915' });
    expect(e.dispatch({ type: 'ESCAPE_REVEAL_SOLUTION', puzzleId: 'p1' }).ok).toBe(false);
  });
  it('조사 이벤트의 단서 목록을 조작하면 재생 시 건너뛴다', () => {
    const e = run([...toCh1, { type: 'ESCAPE_INVESTIGATE', objectId: 'o-clock' }]);
    const tampered = e.events.map((ev) => (ev.type === 'ESCAPE_INVESTIGATE' ? { ...ev, evidenceIds: ['e-clock', 'e-map'] } : ev));
    expect(createGameEngine(ctxEscape, tampered).state.escape?.evidenceIds).toEqual([]);
  });
});

describe('공개 정보 보호 (TC-093)', () => {
  it('정답·풀이 경로·미공개 힌트·이후 챕터 정보는 공개 상태에 없다', () => {
    const e = run([...toCh1, { type: 'ESCAPE_SELECT_PUZZLE', puzzleId: 'p1' }, { type: 'ESCAPE_REVEAL_HINT', puzzleId: 'p1', level: 1 }]);
    const json = JSON.stringify(toPublicView(e.state, ctxEscape));
    for (const secret of ['0915', '수첩→시계', '수첩이 시계를 가리킵니다', '노선도', '터널이 막혔다', '△○□☆', '소망역', 'o-photo', 'p2a']) {
      expect(json).not.toContain(secret);
    }
    expect(json).toContain('시계를 보세요'); // 공개된 힌트 1단계만
  });
});

describe('협동·EXP 분리 (TC-096)', () => {
  it('Stage 3에서는 개인 EXP 지급이 거부되고, 이전 EXP·순위는 그대로', () => {
    const e = run(toCh1);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'p2' }).ok).toBe(false);
    expect(e.dispatch({ type: 'NEXT_QUESTION' }).ok).toBe(false);
    expect(e.state.exp).toEqual({ p1: 50 });
    // 이전 스테이지의 잘못된 지급은 여전히 Undo 가능 (운영자 정정)
    const grantId = e.state.grants[0]!.id;
    expect(e.dispatch({ type: 'REVOKE_GRANT', grantId }).ok).toBe(true);
  });
});

describe('중복 명령·복구 (TC-094, TC-095)', () => {
  it('같은 commandId의 Stage 3 명령은 한 번만 적용', () => {
    const e = run(toCh1);
    e.dispatch({ type: 'ESCAPE_REVEAL_HINT', puzzleId: 'p1', level: 1, commandId: 'h1' });
    const again = e.dispatch({ type: 'ESCAPE_REVEAL_HINT', puzzleId: 'p1', level: 1, commandId: 'h1' });
    expect(again.ok && again.duplicate).toBe(true);
    e.dispatch({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: 'p1', answer: '1111', commandId: 'a1' });
    e.dispatch({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: 'p1', answer: '1111', commandId: 'a1' });
    expect(e.state.escape?.attempts).toHaveLength(1);
  });
  it('재생하면 단계·단서·힌트·해결 상태가 그대로 복원된다', () => {
    const e = run([
      ...toCh1, { type: 'ESCAPE_INVESTIGATE', objectId: 'o-clock' }, { type: 'ESCAPE_REVEAL_HINT', puzzleId: 'p1', level: 1 },
      { type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: 'p1', answer: '0000' }, { type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: 'p1', answer: '0915' },
      adv(3), adv(4),
    ]);
    const restored = createGameEngine(ctxEscape, e.events);
    expect(restored.state.escape).toEqual(e.state.escape);
    expect(toPublicView(restored.state, ctxEscape)).toEqual(toPublicView(e.state, ctxEscape));
  });
});
