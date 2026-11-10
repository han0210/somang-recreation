import { describe, expect, it } from 'vitest';
import { createGameEngine } from './engine';
import { toPublicView } from './publicView';
import { ctx } from './testFixtures';

function playing() {
  const e = createGameEngine(ctx);
  ['p1', 'p2', 'p3'].forEach((id) => e.dispatch({ type: 'BOARD', participantId: id }));
  e.dispatch({ type: 'START_GAME' });
  return e;
}

describe('toPublicView', () => {
  it('정답 공개 전에는 정답이 어디에도 포함되지 않는다', () => {
    const v = toPublicView(playing().state, ctx);
    expect(v.answer).toBeNull();
    expect(JSON.stringify(v)).not.toContain('최은혜');
  });
  it('정답 공개 후에는 정답 포함', () => {
    const e = playing();
    e.dispatch({ type: 'REVEAL_ANSWER' });
    expect(toPublicView(e.state, ctx).answer).toBe('최은혜');
  });
  it('이름 문제는 마스킹된 이름을 제공', () => {
    const v = toPublicView(playing().state, ctx);
    expect(v.question?.maskedName).toMatch(/^[가-힣○]{3}$/);
    expect(v.question?.maskedName?.split('○').length).toBe(3); // ○ 2개
  });
  it('텍스트 문제는 공개된 힌트만 제공', () => {
    const e = playing();
    e.dispatch({ type: 'START_STAGE', stageId: 2 });
    e.dispatch({ type: 'REVEAL_HINT' });
    expect(toPublicView(e.state, ctx).question?.hints).toEqual(['여름']);
  });
  it('참가자별 점수·순위·이번 문제 정답 여부 계산', () => {
    const e = playing();
    e.dispatch({ type: 'GRANT_EXP', participantId: 'p2' });
    const v = toPublicView(e.state, ctx);
    const p2 = v.participants.find((p) => p.id === 'p2')!;
    expect(p2).toMatchObject({ points: 50, rank: 1, correctThisQuestion: true });
    expect(p2).not.toHaveProperty('level'); // 레벨 폐지 (2026-11-03)
    expect(v.participants.find((p) => p.id === 'p1')!.rank).toBe(2);
  });
  it('스테이지 정보와 스테이지 내 문제 번호', () => {
    const e = playing();
    e.dispatch({ type: 'START_STAGE', stageId: 2 });
    e.dispatch({ type: 'START_STAGE', stageId: 3 });
    const v = toPublicView(e.state, ctx);
    expect(v.stage?.id).toBe(3);
    expect(v.numberInStage).toBe(1);
    expect(v.stageQuestionCount).toBe(2);
  });
  it('보스 HP: 스테이지3 문제 수만큼, 정답자가 나온 문제마다 1 감소', () => {
    const e = playing();
    e.dispatch({ type: 'START_STAGE', stageId: 2 });
    e.dispatch({ type: 'START_STAGE', stageId: 3 });
    expect(toPublicView(e.state, ctx).boss).toEqual({ hp: 2, maxHp: 2 });
    e.dispatch({ type: 'GRANT_EXP', participantId: 'p1' });
    e.dispatch({ type: 'GRANT_EXP', participantId: 'p2' }); // 같은 문제 추가 정답자는 추가 피해 없음
    expect(toPublicView(e.state, ctx).boss).toEqual({ hp: 1, maxHp: 2 });
  });
  it('보스는 스테이지3에서만 표시, 게임 종료 시 HP 0', () => {
    const e = playing();
    expect(toPublicView(e.state, ctx).boss).toBeNull();
    e.dispatch({ type: 'START_STAGE', stageId: 2 });
    e.dispatch({ type: 'START_STAGE', stageId: 3 });
    e.dispatch({ type: 'FINISH_GAME' });
    expect(toPublicView(e.state, ctx).boss?.hp).toBe(0);
  });
});
