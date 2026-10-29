/**
 * 정보 표시용 타이머(D4) 테스트. TEST_PLAN.md TC-061
 * 시간 기준은 이벤트에 기록된 시각(at)과 화면의 현재 시각(now)이다.
 */
import { describe, expect, it } from 'vitest';
import { createGameEngine } from './engine';
import { ctxSelect } from './testFixtures';
import { timerView } from './timer';
import type { GameCommand } from './types';

const DEFAULT = 30_000;

function playing() {
  const e = createGameEngine(ctxSelect);
  const cmds: GameCommand[] = [
    { type: 'BOARD', participantId: 'p1' }, { type: 'START_GAME' }, { type: 'SELECT_QUESTION', questionId: 'c1' },
  ];
  cmds.forEach((c) => e.dispatch(c, 0));
  return e;
}

describe('타이머 (D4)', () => {
  it('기본 30초, 운영자가 시작하기 전에는 멈춰 있다', () => {
    const e = playing();
    expect(e.state.timer).toBeNull();
    expect(timerView(e.state.timer, DEFAULT, 99_999)).toEqual({ durationMs: DEFAULT, remainingMs: DEFAULT, running: false, timeUp: false });
  });
  it('시작·일시정지·재개', () => {
    const e = playing();
    expect(e.dispatch({ type: 'START_TIMER' }, 1_000).ok).toBe(true);
    expect(timerView(e.state.timer, DEFAULT, 11_000)).toMatchObject({ remainingMs: 20_000, running: true });
    expect(e.dispatch({ type: 'START_TIMER' }, 12_000).ok).toBe(false); // 이미 진행 중
    expect(e.dispatch({ type: 'PAUSE_TIMER' }, 11_000).ok).toBe(true);
    expect(timerView(e.state.timer, DEFAULT, 50_000)).toMatchObject({ remainingMs: 20_000, running: false });
    expect(e.dispatch({ type: 'PAUSE_TIMER' }, 51_000).ok).toBe(false); // 이미 멈춤
    e.dispatch({ type: 'START_TIMER' }, 60_000);
    expect(timerView(e.state.timer, DEFAULT, 70_000)).toMatchObject({ remainingMs: 10_000, running: true });
  });
  it('0초가 되면 "시간 종료" 표시만 하고 게임 상태는 바뀌지 않는다', () => {
    const e = playing();
    e.dispatch({ type: 'START_TIMER' }, 0);
    const before = e.state;
    expect(timerView(e.state.timer, DEFAULT, 45_000)).toMatchObject({ remainingMs: 0, timeUp: true });
    expect(e.state).toBe(before); // 시간이 지나도 상태 객체는 그대로
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'p1' }, 45_000).ok).toBe(true); // 지급 막지 않음
    expect(e.state.currentQuestionId).toBe('c1'); // 자동 진행 없음
  });
  it('시간 종료 후에는 리셋해야 다시 시작할 수 있고, 일시정지는 가능', () => {
    const e = playing();
    e.dispatch({ type: 'START_TIMER' }, 0);
    expect(e.dispatch({ type: 'START_TIMER' }, 40_000).ok).toBe(false);
    expect(e.dispatch({ type: 'PAUSE_TIMER' }, 40_000).ok).toBe(true);
    expect(timerView(e.state.timer, DEFAULT, 40_000)).toMatchObject({ remainingMs: 0, timeUp: true, running: false });
    expect(e.dispatch({ type: 'RESET_TIMER' }, 41_000).ok).toBe(true);
    expect(timerView(e.state.timer, DEFAULT, 41_000)).toMatchObject({ remainingMs: DEFAULT, running: false, timeUp: false });
  });
  it('리셋 시 시간을 바꿀 수 있고, 잘못된 값은 거부', () => {
    const e = playing();
    expect(e.dispatch({ type: 'RESET_TIMER', durationMs: 45_000 }, 0).ok).toBe(true);
    expect(timerView(e.state.timer, DEFAULT, 0).remainingMs).toBe(45_000);
    for (const d of [0, -1, 1.5, 600_001]) expect(e.dispatch({ type: 'RESET_TIMER', durationMs: d }, 0).ok).toBe(false);
  });
  it('리셋 이벤트에 실제 적용 시간이 고정된다', () => {
    const e = playing();
    e.dispatch({ type: 'RESET_TIMER' }, 0);
    expect(e.events.at(-1)).toMatchObject({ type: 'RESET_TIMER', durationMs: DEFAULT });
  });
  it('문제가 바뀌면 타이머는 멈춘 기본 상태로 돌아간다 (자동 시작 없음)', () => {
    const e = playing();
    e.dispatch({ type: 'START_TIMER' }, 0);
    e.dispatch({ type: 'SELECT_QUESTION', questionId: 'c2' }, 5_000);
    expect(e.state.timer).toBeNull();
    e.dispatch({ type: 'START_TIMER' }, 6_000);
    e.dispatch({ type: 'NEXT_QUESTION' }, 7_000);
    expect(e.state.timer).toBeNull();
  });
  it('로비에서는 타이머 명령 불가', () => {
    const e = createGameEngine(ctxSelect);
    expect(e.dispatch({ type: 'START_TIMER' }, 0).ok).toBe(false);
  });
  it('재생하면 같은 타이머 상태가 복원된다', () => {
    const e = playing();
    e.dispatch({ type: 'START_TIMER' }, 1_000);
    e.dispatch({ type: 'PAUSE_TIMER' }, 8_000);
    e.dispatch({ type: 'START_TIMER' }, 20_000);
    const restored = createGameEngine(ctxSelect, e.events);
    expect(restored.state.timer).toEqual(e.state.timer);
    expect(timerView(restored.state.timer, DEFAULT, 25_000).remainingMs).toBe(18_000);
  });
});
