/**
 * 정보 표시용 타이머 계산 (D4).
 * 타이머는 화면 표시만 담당한다. 0초가 되어도 게임 상태를 바꾸지 않으며
 * 패널티·보너스·자동 진행이 없다. 남은 시간은 저장된 시각과 현재 시각으로 매번 계산하므로
 * 새로고침하거나 다른 화면에서 봐도 같은 값이 나온다.
 */
import type { TimerState } from './types';

export interface TimerView {
  durationMs: number;
  remainingMs: number;
  running: boolean;
  timeUp: boolean; // 0초 도달 → 화면에 "시간 종료"만 표시
}

/**
 * @param timer 게임 상태의 타이머 (null = 기본 시간으로 멈춤)
 * @param defaultMs 기본 시간 (config.timerDefaultMs)
 * @param now 현재 시각(ms)
 */
export function timerView(timer: TimerState | null, defaultMs: number, now: number): TimerView {
  if (!timer) return { durationMs: defaultMs, remainingMs: defaultMs, running: false, timeUp: false };
  const runningFor = timer.runningSince === null ? 0 : Math.max(0, now - timer.runningSince);
  const remainingMs = Math.max(0, timer.durationMs - timer.elapsedMs - runningFor);
  return { durationMs: timer.durationMs, remainingMs, running: timer.runningSince !== null, timeUp: remainingMs === 0 };
}

/** 리셋 시 허용하는 시간 범위: 1ms 단위 정수, 10분 이하 */
export const MAX_TIMER_MS = 600_000;
export function isValidTimerDuration(ms: number): boolean {
  return Number.isInteger(ms) && ms > 0 && ms <= MAX_TIMER_MS;
}
