import { describe, expect, it } from 'vitest';
import { createGameEngine, isAnswerRevealed } from './engine';
import { ctx } from './testFixtures';
import type { GameCommand } from './types';

/** 명령을 순서대로 실행하고, 실패하면 테스트를 실패시키는 헬퍼 */
function run(cmds: GameCommand[]) {
  const engine = createGameEngine(ctx);
  for (const c of cmds) {
    const r = engine.dispatch(c);
    if (!r.ok) throw new Error(`${c.type} 실패: ${r.error}`);
  }
  return engine;
}

const boardAll: GameCommand[] = [
  { type: 'BOARD', participantId: 'p1' },
  { type: 'BOARD', participantId: 'p2' },
  { type: 'BOARD', participantId: 'p3' },
];

describe('탑승과 시작', () => {
  it('초기 상태는 lobby, 스테이지·문제 없음', () => {
    const e = createGameEngine(ctx);
    expect(e.state.phase).toBe('lobby');
    expect(e.state.stageId).toBeNull();
    expect(e.state.currentQuestionId).toBeNull();
  });
  it('등록되지 않은 참가자는 탑승 불가', () => {
    const r = createGameEngine(ctx).dispatch({ type: 'BOARD', participantId: 'nobody' });
    expect(r.ok).toBe(false);
  });
  it('중복 탑승 거부', () => {
    const e = run([{ type: 'BOARD', participantId: 'p1' }]);
    expect(e.dispatch({ type: 'BOARD', participantId: 'p1' }).ok).toBe(false);
  });
  it('일부만 탑승해도 시작 가능, 시작하면 첫 문제', () => {
    const e = run([{ type: 'BOARD', participantId: 'p1' }, { type: 'START_GAME' }]);
    expect(e.state.phase).toBe('playing');
    expect(e.state.stageId).toBe(1);
    expect(e.state.currentQuestionId).toBe('q1');
  });
  it('게임 중 늦게 탑승 가능(0 EXP로 시작)', () => {
    const e = run([{ type: 'START_GAME' }, { type: 'BOARD', participantId: 'p2' }]);
    expect(e.state.boarded.p2).toBe(true);
    expect(e.state.exp.p2 ?? 0).toBe(0);
  });
  it('이미 시작한 게임은 다시 시작 불가', () => {
    const e = run([{ type: 'START_GAME' }]);
    expect(e.dispatch({ type: 'START_GAME' }).ok).toBe(false);
  });
});

describe('EXP 지급과 취소', () => {
  it('난이도에 맞는 EXP 지급 (easy=50)', () => {
    const e = run([...boardAll, { type: 'START_GAME' }, { type: 'GRANT_EXP', participantId: 'p1' }]);
    expect(e.state.exp.p1).toBe(50);
  });
  it('같은 문제에서 같은 참가자 중복 지급 거부', () => {
    const e = run([...boardAll, { type: 'START_GAME' }, { type: 'GRANT_EXP', participantId: 'p1' }]);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'p1' }).ok).toBe(false);
    expect(e.state.exp.p1).toBe(50);
  });
  it('여러 정답자에게 지급 가능', () => {
    const e = run([
      ...boardAll, { type: 'START_GAME' },
      { type: 'GRANT_EXP', participantId: 'p1' }, { type: 'GRANT_EXP', participantId: 'p2' },
    ]);
    expect([e.state.exp.p1, e.state.exp.p2]).toEqual([50, 50]);
  });
  it('미탑승자에게는 지급 불가', () => {
    const e = run([{ type: 'BOARD', participantId: 'p1' }, { type: 'START_GAME' }]);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'p2' }).ok).toBe(false);
  });
  it('로비에서는 지급 불가', () => {
    const e = run(boardAll);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'p1' }).ok).toBe(false);
  });
  it('취소(Undo)하면 EXP가 되돌아가고, 같은 문제에 다시 지급 가능', () => {
    const e = run([...boardAll, { type: 'START_GAME' }, { type: 'GRANT_EXP', participantId: 'p1' }]);
    const grantId = e.state.grants[0]!.id;
    expect(e.dispatch({ type: 'REVOKE_GRANT', grantId }).ok).toBe(true);
    expect(e.state.exp.p1).toBe(0);
    expect(e.dispatch({ type: 'REVOKE_GRANT', grantId }).ok).toBe(false); // 이중 취소 거부
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'p1' }).ok).toBe(true);
    expect(e.state.exp.p1).toBe(50);
  });
  it('다음 문제로 넘어간 뒤에도 이전 지급을 취소할 수 있다', () => {
    const e = run([...boardAll, { type: 'START_GAME' }, { type: 'GRANT_EXP', participantId: 'p1' }, { type: 'START_STAGE', stageId: 2 }]);
    expect(e.dispatch({ type: 'REVOKE_GRANT', grantId: e.state.grants[0]!.id }).ok).toBe(true);
    expect(e.state.exp.p1).toBe(0);
  });
  it('지급 금액은 이벤트에 고정된다(normal=75)', () => {
    const e = run([...boardAll, { type: 'START_GAME' }, { type: 'START_STAGE', stageId: 2 }, { type: 'GRANT_EXP', participantId: 'p3' }]);
    expect(e.events.at(-1)).toMatchObject({ type: 'GRANT_EXP', questionId: 'q2', amount: 75 });
  });
  it('수동 보정: 0 미만이 되는 보정은 거부', () => {
    const e = run([...boardAll, { type: 'START_GAME' }, { type: 'ADJUST_EXP', participantId: 'p1', delta: 30 }]);
    expect(e.state.exp.p1).toBe(30);
    expect(e.dispatch({ type: 'ADJUST_EXP', participantId: 'p1', delta: -31 }).ok).toBe(false);
    expect(e.dispatch({ type: 'ADJUST_EXP', participantId: 'p1', delta: 0 }).ok).toBe(false);
  });
});

describe('문제 진행', () => {
  it('정답 공개는 한 번만, 다음 문제로 가면 초기화', () => {
    const e = run([{ type: 'START_GAME' }, { type: 'REVEAL_ANSWER' }]);
    expect(isAnswerRevealed(e.state)).toBe(true);
    expect(e.dispatch({ type: 'REVEAL_ANSWER' }).ok).toBe(false);
    e.dispatch({ type: 'START_STAGE', stageId: 2 });
    expect(isAnswerRevealed(e.state)).toBe(false);
    expect(e.state.hintsRevealed).toBe(0);
  });
  it('힌트는 최대 개수까지만 공개 (이름 문제 3글자 → 2개)', () => {
    const e = run([{ type: 'START_GAME' }, { type: 'REVEAL_HINT' }, { type: 'REVEAL_HINT' }]);
    expect(e.state.hintsRevealed).toBe(2);
    expect(e.dispatch({ type: 'REVEAL_HINT' }).ok).toBe(false);
  });
  it('텍스트 문제 힌트 수는 hints 배열 길이', () => {
    const e = run([{ type: 'START_GAME' }, { type: 'START_STAGE', stageId: 2 }, { type: 'REVEAL_HINT' }, { type: 'REVEAL_HINT' }]);
    expect(e.dispatch({ type: 'REVEAL_HINT' }).ok).toBe(false);
  });
  it('정답자 없이도 다음 문제로 진행 가능, 스테이지 마지막 문제 다음은 거부', () => {
    const e = run([
      { type: 'START_GAME' }, { type: 'START_STAGE', stageId: 2 }, { type: 'START_STAGE', stageId: 3 }, { type: 'NEXT_QUESTION' },
    ]);
    expect(e.state.currentQuestionId).toBe('q4');
    expect(e.dispatch({ type: 'NEXT_QUESTION' }).ok).toBe(false);
  });
  it('게임 종료 후에는 지급·진행 불가', () => {
    const e = run([...boardAll, { type: 'START_GAME' }, { type: 'FINISH_GAME' }]);
    expect(e.state.phase).toBe('finished');
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'p1' }).ok).toBe(false);
    expect(e.dispatch({ type: 'NEXT_QUESTION' }).ok).toBe(false);
  });
});

describe('복구(이벤트 재생)', () => {
  it('이벤트 로그로 새 엔진을 만들면 같은 상태가 된다', () => {
    const e = run([
      ...boardAll, { type: 'START_GAME' }, { type: 'GRANT_EXP', participantId: 'p1' },
      { type: 'START_STAGE', stageId: 2 }, { type: 'GRANT_EXP', participantId: 'p2' },
    ]);
    const restored = createGameEngine(ctx, e.events);
    expect(restored.state).toEqual(e.state);
  });
  it('seq는 1부터 단조 증가', () => {
    const e = run([...boardAll, { type: 'START_GAME' }]);
    expect(e.events.map((x) => x.seq)).toEqual([1, 2, 3, 4]);
  });
  it('유효하지 않은 이벤트가 섞인 로그는 해당 이벤트만 건너뛴다', () => {
    const e = run([...boardAll]);
    const broken = [...e.events, { type: 'BOARD', participantId: 'p1', seq: 99, at: 0 } as const];
    expect(createGameEngine(ctx, broken).state.boarded.p1).toBe(true);
  });
});
