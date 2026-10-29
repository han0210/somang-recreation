/**
 * 스테이지 진행(선택형/순차형), 정답 공개 되돌리기(D5), 스테이지 출발(D1),
 * 명령 멱등성(commandId) 테스트. DEVELOPMENT_PLAN.md 18.2 / TEST_PLAN.md TC-050·051·053·062·064~066
 */
import { describe, expect, it } from 'vitest';
import { createGameEngine, isAnswerRevealed } from './engine';
import { ctxSelect } from './testFixtures';
import type { GameCommand } from './types';

function run(cmds: GameCommand[]) {
  const engine = createGameEngine(ctxSelect);
  for (const c of cmds) {
    const r = engine.dispatch(c);
    if (!r.ok) throw new Error(`${c.type} 실패: ${r.error}`);
  }
  return engine;
}

const start: GameCommand[] = [
  { type: 'BOARD', participantId: 'p1' },
  { type: 'BOARD', participantId: 'p2' },
  { type: 'START_GAME' },
];

describe('선택형 스테이지 (Stage 1 크로스워드)', () => {
  it('선택형 스테이지로 시작하면 선택된 문제가 없다', () => {
    const e = run(start);
    expect(e.state.stageId).toBe(1);
    expect(e.state.currentQuestionId).toBeNull();
  });
  it('문제를 선택하기 전에는 EXP를 줄 수 없다', () => {
    const e = run(start);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'p1' }).ok).toBe(false);
  });
  it('선택한 문제 기준으로 EXP 금액과 문제 ID가 고정된다', () => {
    const e = run([...start, { type: 'SELECT_QUESTION', questionId: 'c2' }, { type: 'GRANT_EXP', participantId: 'p1' }]);
    expect(e.state.currentQuestionId).toBe('c2');
    expect(e.events.at(-1)).toMatchObject({ type: 'GRANT_EXP', questionId: 'c2', amount: 75 });
  });
  it('다른 스테이지·없는 문제·이미 선택된 문제는 선택 불가', () => {
    const e = run([...start, { type: 'SELECT_QUESTION', questionId: 'c1' }]);
    expect(e.dispatch({ type: 'SELECT_QUESTION', questionId: 's2a' }).ok).toBe(false);
    expect(e.dispatch({ type: 'SELECT_QUESTION', questionId: 'nope' }).ok).toBe(false);
    expect(e.dispatch({ type: 'SELECT_QUESTION', questionId: 'c1' }).ok).toBe(false);
  });
  it('순차형 스테이지에서는 선택 명령을 쓸 수 없다', () => {
    const e = run([...start, { type: 'START_STAGE', stageId: 2 }]);
    expect(e.dispatch({ type: 'SELECT_QUESTION', questionId: 's2b' }).ok).toBe(false);
  });
  it('로비에서는 선택 불가', () => {
    const e = createGameEngine(ctxSelect);
    expect(e.dispatch({ type: 'SELECT_QUESTION', questionId: 'c1' }).ok).toBe(false);
  });
  it('정답 확인은 공개 목록에 남고, 다음 문제는 보드로 돌아간다', () => {
    const e = run([...start, { type: 'SELECT_QUESTION', questionId: 'c1' }, { type: 'REVEAL_ANSWER' }]);
    expect(e.state.revealedQuestionIds).toEqual(['c1']);
    expect(isAnswerRevealed(e.state)).toBe(true);
    expect(e.dispatch({ type: 'NEXT_QUESTION' }).ok).toBe(true);
    expect(e.state.currentQuestionId).toBeNull();
    expect(e.state.stageId).toBe(1);
    expect(e.state.revealedQuestionIds).toEqual(['c1']);
    expect(e.dispatch({ type: 'NEXT_QUESTION' }).ok).toBe(false); // 이미 보드 상태
  });
  it('정답 확인은 EXP를 지급하지 않는다', () => {
    const e = run([...start, { type: 'SELECT_QUESTION', questionId: 'c1' }, { type: 'REVEAL_ANSWER' }]);
    expect(e.state.grants).toHaveLength(0);
  });
  it('공개된 문제를 다시 선택해 늦게 EXP를 줄 수 있고, 중복 지급은 막힌다', () => {
    const e = run([
      ...start, { type: 'SELECT_QUESTION', questionId: 'c1' }, { type: 'REVEAL_ANSWER' },
      { type: 'GRANT_EXP', participantId: 'p1' }, { type: 'NEXT_QUESTION' },
      { type: 'SELECT_QUESTION', questionId: 'c1' },
    ]);
    expect(isAnswerRevealed(e.state)).toBe(true);
    expect(e.dispatch({ type: 'REVEAL_ANSWER' }).ok).toBe(false);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'p1' }).ok).toBe(false);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'p2' }).ok).toBe(true);
  });
});

describe('정답 공개 되돌리기 (D5)', () => {
  const revealed: GameCommand[] = [
    ...start,
    { type: 'SELECT_QUESTION', questionId: 'c1' }, { type: 'REVEAL_ANSWER' }, { type: 'GRANT_EXP', participantId: 'p1' },
    { type: 'SELECT_QUESTION', questionId: 'c2' }, { type: 'REVEAL_ANSWER' },
  ];
  it('잘못 공개한 항목을 숨기면 공개 목록에서만 빠지고 EXP는 그대로', () => {
    const e = run([...revealed, { type: 'HIDE_ANSWER', questionId: 'c1' }]);
    expect(e.state.revealedQuestionIds).toEqual(['c2']);
    expect(e.state.exp.p1).toBe(50);
    expect(e.state.grants.filter((g) => !g.revoked)).toHaveLength(1);
  });
  it('현재 선택된 문제를 숨기면 공개 상태가 해제되고 다시 공개할 수 있다', () => {
    const e = run([...revealed, { type: 'HIDE_ANSWER', questionId: 'c2' }]);
    expect(isAnswerRevealed(e.state)).toBe(false);
    expect(e.dispatch({ type: 'REVEAL_ANSWER' }).ok).toBe(true);
    expect(e.state.revealedQuestionIds).toEqual(['c1', 'c2']);
  });
  it('공개되지 않은 문제·다른 스테이지 문제는 숨길 수 없다', () => {
    const e = run(revealed);
    expect(e.dispatch({ type: 'HIDE_ANSWER', questionId: 'c3' }).ok).toBe(false);
    e.dispatch({ type: 'START_STAGE', stageId: 2 });
    expect(e.dispatch({ type: 'HIDE_ANSWER', questionId: 'c1' }).ok).toBe(false);
  });
  it('되돌리기는 재생 후에도 같은 결과', () => {
    const e = run([...revealed, { type: 'HIDE_ANSWER', questionId: 'c1' }]);
    expect(createGameEngine(ctxSelect, e.events).state).toEqual(e.state);
  });
});

describe('스테이지 출발 (D1)', () => {
  it('다음 스테이지만 시작할 수 있다', () => {
    const e = run(start);
    expect(e.dispatch({ type: 'START_STAGE', stageId: 3 }).ok).toBe(false);
    expect(e.dispatch({ type: 'START_STAGE', stageId: 1 }).ok).toBe(false);
    expect(e.dispatch({ type: 'START_STAGE', stageId: 2 }).ok).toBe(true);
    expect(e.state.stageId).toBe(2);
    expect(e.state.currentQuestionId).toBe('s2a');
    expect(e.dispatch({ type: 'START_STAGE', stageId: 2 }).ok).toBe(false); // 연속 클릭 방지
  });
  it('NEXT_QUESTION은 스테이지를 바꾸지 않는다', () => {
    const e = run([...start, { type: 'START_STAGE', stageId: 2 }, { type: 'NEXT_QUESTION' }]);
    expect(e.state.currentQuestionId).toBe('s2b');
    expect(e.dispatch({ type: 'NEXT_QUESTION' }).ok).toBe(false);
    expect(e.state.stageId).toBe(2);
  });
  it('이전 스테이지의 공개 기록과 EXP는 유지된다', () => {
    const e = run([
      ...start, { type: 'SELECT_QUESTION', questionId: 'c1' }, { type: 'REVEAL_ANSWER' },
      { type: 'GRANT_EXP', participantId: 'p2' }, { type: 'START_STAGE', stageId: 2 },
    ]);
    expect(e.state.revealedQuestionIds).toEqual(['c1']);
    expect(e.state.exp.p2).toBe(50);
    expect(isAnswerRevealed(e.state)).toBe(false);
  });
  it('로비·종료 후에는 스테이지를 시작할 수 없다', () => {
    expect(createGameEngine(ctxSelect).dispatch({ type: 'START_STAGE', stageId: 2 }).ok).toBe(false);
    const e = run([...start, { type: 'FINISH_GAME' }]);
    expect(e.dispatch({ type: 'START_STAGE', stageId: 2 }).ok).toBe(false);
  });
  it('기록된 목적지가 다시 계산한 값과 다른 이벤트는 재생 시 건너뛴다', () => {
    const e = run([...start, { type: 'START_STAGE', stageId: 2 }]);
    const tampered = e.events.map((ev) => (ev.type === 'START_STAGE' ? { ...ev, toQuestionId: 's2b' } : ev));
    expect(createGameEngine(ctxSelect, tampered).state.stageId).toBe(1);
  });
});

describe('명령 멱등성 (commandId)', () => {
  it('같은 commandId는 한 번만 기록되고 원래 결과를 돌려준다', () => {
    const e = run([...start, { type: 'SELECT_QUESTION', questionId: 'c1' }]);
    const first = e.dispatch({ type: 'GRANT_EXP', participantId: 'p1', commandId: 'cmd-1' });
    const second = e.dispatch({ type: 'GRANT_EXP', participantId: 'p1', commandId: 'cmd-1' });
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(second.event.seq).toBe(first.event.seq);
    expect(second.duplicate).toBe(true);
    expect(e.state.exp.p1).toBe(50);
    expect(e.events.filter((x) => x.type === 'GRANT_EXP')).toHaveLength(1);
  });
  it('재전송된 NEXT_QUESTION·START_STAGE·REVOKE_GRANT도 한 번만 적용', () => {
    const e = run([...start, { type: 'SELECT_QUESTION', questionId: 'c1' }, { type: 'GRANT_EXP', participantId: 'p1' }]);
    const grantId = e.state.grants[0]!.id;
    e.dispatch({ type: 'REVOKE_GRANT', grantId, commandId: 'r' });
    expect(e.dispatch({ type: 'REVOKE_GRANT', grantId, commandId: 'r' }).ok).toBe(true);
    e.dispatch({ type: 'START_STAGE', stageId: 2, commandId: 's' });
    e.dispatch({ type: 'NEXT_QUESTION', commandId: 'n' });
    e.dispatch({ type: 'NEXT_QUESTION', commandId: 'n' });
    e.dispatch({ type: 'START_STAGE', stageId: 2, commandId: 's' });
    expect(e.state.currentQuestionId).toBe('s2b');
    expect(e.state.exp.p1).toBe(0);
  });
  it('같은 commandId를 다른 종류의 명령에 쓰면 거부', () => {
    const e = run([...start, { type: 'SELECT_QUESTION', questionId: 'c1', commandId: 'x' }]);
    expect(e.dispatch({ type: 'REVEAL_ANSWER', commandId: 'x' }).ok).toBe(false);
  });
  it('빈 commandId는 거부', () => {
    const e = run(start);
    expect(e.dispatch({ type: 'SELECT_QUESTION', questionId: 'c1', commandId: '' }).ok).toBe(false);
  });
  it('재생 후에도 처리한 commandId를 기억한다', () => {
    const e = run([...start, { type: 'SELECT_QUESTION', questionId: 'c1' }]);
    e.dispatch({ type: 'GRANT_EXP', participantId: 'p1', commandId: 'g' });
    const restored = createGameEngine(ctxSelect, e.events);
    const again = restored.dispatch({ type: 'GRANT_EXP', participantId: 'p1', commandId: 'g' });
    expect(again.ok && again.duplicate).toBe(true);
    expect(restored.events).toHaveLength(e.events.length);
  });
  it('로그에 같은 commandId가 두 번 있으면 재생 시 두 번째를 건너뛴다', () => {
    const e = run([...start, { type: 'SELECT_QUESTION', questionId: 'c1' }]);
    e.dispatch({ type: 'ADJUST_EXP', participantId: 'p1', delta: 10, commandId: 'a' });
    const dup = { ...e.events.at(-1)!, seq: e.state.lastSeq + 1 };
    expect(createGameEngine(ctxSelect, [...e.events, dup]).state.exp.p1).toBe(10);
  });
});
