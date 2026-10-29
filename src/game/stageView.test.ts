/** 선택형 스테이지·타이머의 공개 상태(PublicView) 테스트 */
import { describe, expect, it } from 'vitest';
import { createGameEngine } from './engine';
import { toPublicView } from './publicView';
import { ctxSelect } from './testFixtures';

function stage1() {
  const e = createGameEngine(ctxSelect);
  e.dispatch({ type: 'BOARD', participantId: 'p1' });
  e.dispatch({ type: 'START_GAME' });
  return e;
}

describe('선택형 스테이지 공개 상태', () => {
  it('선택 전: 스테이지 정보는 있고 문제·정답은 없다', () => {
    const v = toPublicView(stage1().state, ctxSelect);
    expect(v.stage?.id).toBe(1);
    expect(v.stageMode).toBe('select');
    expect(v.question).toBeNull();
    expect(v.answer).toBeNull();
    expect(v.questionIndex).toBe(-1);
    expect(v.stageQuestionCount).toBe(3);
    expect(v.revealedInStage).toBe(0);
  });
  it('선택 후 공개 전에는 정답이 없고, 확인 후에는 공개 수가 늘어난다', () => {
    const e = stage1();
    e.dispatch({ type: 'SELECT_QUESTION', questionId: 'c2' });
    let v = toPublicView(e.state, ctxSelect);
    expect(v.question?.id).toBe('c2');
    expect(JSON.stringify(v)).not.toContain('망원경');
    e.dispatch({ type: 'REVEAL_ANSWER' });
    v = toPublicView(e.state, ctxSelect);
    expect(v.answer).toBe('망원경');
    expect(v.revealedQuestionIds).toEqual(['c2']);
    expect(v.revealedInStage).toBe(1);
    e.dispatch({ type: 'HIDE_ANSWER', questionId: 'c2' });
    expect(toPublicView(e.state, ctxSelect).revealedInStage).toBe(0);
  });
  it('다음 스테이지에서는 그 스테이지의 공개 수만 센다', () => {
    const e = stage1();
    e.dispatch({ type: 'SELECT_QUESTION', questionId: 'c1' });
    e.dispatch({ type: 'REVEAL_ANSWER' });
    e.dispatch({ type: 'START_STAGE', stageId: 2 });
    const v = toPublicView(e.state, ctxSelect);
    expect(v.stageMode).toBe('sequence');
    expect(v.revealedInStage).toBe(0);
    expect(v.numberInStage).toBe(1);
    expect(v.questionIndex).toBe(3);
  });
  it('타이머 원본 상태와 기본 시간을 제공한다', () => {
    const e = stage1();
    e.dispatch({ type: 'SELECT_QUESTION', questionId: 'c1' });
    expect(toPublicView(e.state, ctxSelect)).toMatchObject({ timer: null, timerDefaultMs: 30_000 });
    e.dispatch({ type: 'START_TIMER' }, 500);
    expect(toPublicView(e.state, ctxSelect).timer).toEqual({ durationMs: 30_000, elapsedMs: 0, runningSince: 500 });
  });
});
