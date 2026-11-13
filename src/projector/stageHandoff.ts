/**
 * 스테이지 사이 화면 전환 (2026-11-14, 단계 사이 로비 제거) — 순수 함수, 테스트 대상.
 *
 * 서버는 스테이지 완료 기록 하나로 바로 다음 스테이지에 들어간다 (Stage 1 「Stage 1 완료」 → Stage 2 브리핑, Stage 2 마지막 「다음」 → Stage 3).
 * 공개 화면은 그 순간부터 시간을 나눠 보여 준다:
 *   clear  : 기존 완료 연출 (Stage 1 숲길 열림 6.5초 / Stage 2 기억의 문·소망호 통과)
 *   out    : 완료 연출이 끝나기 직전부터 검게
 *   black  : 검은 화면 유지
 *   reveal : 검은 화면이 걷히며 다음 스테이지 도착 연출이 처음부터 시작 (revealAt = 도착 연출 기준 시각)
 * 화면이 켜져 있는 동안 직접 본 경우만 이 순서를 보여 준다. 새로 연 화면·새로고침은 바로 지금 스테이지를 보여 준다.
 * 보이는 것만 바뀐다: 점수·진행·명령에는 영향이 없다.
 */
import { stage2DepartureTotalMs } from './stage2Layout';

/** 블랙아웃 시간 (검게 → 유지 → 걷힘) */
export const HANDOFF_BLACKOUT = { outMs: 500, holdMs: 400, inMs: 600 } as const;
/** Stage 1 완료 연출 시간 (useStageClear 기본값과 같음) */
export const STAGE1_CLEAR_MS = 6500;

/** 완료한 스테이지의 완료 연출 시간 */
export function clearMsFor(fromStageId: number): number {
  return fromStageId === 2 ? stage2DepartureTotalMs() : STAGE1_CLEAR_MS;
}

interface HandoffView {
  phase: string;
  stage: { id: number } | null;
  stagePhase: string | null;
  clearedStageIds: readonly number[];
}

/**
 * 이전 공개 상태 → 지금 공개 상태: 완료와 함께 다음 스테이지로 바로 넘어갔으면 어느 스테이지에서 왔는지.
 * 처음 그리는 화면(prev 없음), 운영자 복구(완료 없이 다음 스테이지), 예전 기록의 단계 사이 로비, 마지막 스테이지 완료는 null.
 */
export function detectHandoff(prev: HandoffView | null, view: HandoffView): { fromStageId: number } | null {
  if (!prev || prev.phase !== 'playing' || view.phase !== 'playing') return null;
  const from = prev.stage?.id;
  const to = view.stage?.id;
  if (from === undefined || to === undefined || from === to) return null;
  if (view.stagePhase !== 'briefing' && view.stagePhase !== 'playing') return null;
  if (view.clearedStageIds.length <= prev.clearedStageIds.length || !view.clearedStageIds.includes(from)) return null;
  return { fromStageId: from };
}

export type HandoffPhase = 'clear' | 'out' | 'black' | 'reveal';

export interface HandoffState {
  phase: HandoffPhase;
  /** 다음 스테이지 화면을 아직 그리지 않는다 (reveal부터 그린다) */
  holdNext: boolean;
  /** 다음 스테이지 도착 연출 기준 시각 (이 기기 시각) */
  revealAt: number;
  /** 다음 단계까지 남은 시간 (다시 그리기 타이머) */
  nextChangeMs: number;
}

/**
 * 전환 시작 시각(startedAt, 이 기기 시각)과 지금 시각 → 단계. 끝났으면 null.
 * @param fromStageId 완료한 스테이지 (완료 연출 시간이 다르다)
 */
export function handoffState(startedAt: number, now: number, fromStageId: number): HandoffState | null {
  const B = HANDOFF_BLACKOUT;
  const clear = clearMsFor(fromStageId);
  const revealAt = startedAt + clear + B.holdMs;
  const t = now - startedAt;
  const marks: Array<[number, HandoffPhase]> = [[clear - B.outMs, 'clear'], [clear, 'out'], [clear + B.holdMs, 'black'], [clear + B.holdMs + B.inMs, 'reveal']];
  for (const [end, phase] of marks) {
    if (t < end) return { phase, holdNext: phase !== 'reveal', revealAt, nextChangeMs: end - t };
  }
  return null;
}
