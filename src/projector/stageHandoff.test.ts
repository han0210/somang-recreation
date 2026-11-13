/**
 * 스테이지 사이 화면 전환 (2026-11-14, 단계 사이 로비 제거): 완료 연출 → 블랙아웃 → 다음 스테이지 도착.
 * 서버는 완료 기록 하나로 바로 다음 스테이지에 들어가므로, 공개 화면이 이 순서를 시간으로 나눠 보여 준다.
 */
import { describe, expect, it } from 'vitest';
import { clearMsFor, detectHandoff, HANDOFF_BLACKOUT, handoffState } from './stageHandoff';
import { stage2DepartureTotalMs } from './stage2Layout';

const v = (stageId: number | null, cleared: number[], stagePhase: 'briefing' | 'playing' | 'transit' | 'cleared' = 'playing') =>
  ({ phase: 'playing' as const, stage: stageId === null ? null : { id: stageId }, stagePhase, clearedStageIds: cleared });

describe('detectHandoff — 화면이 켜져 있는 동안 완료와 함께 다음 스테이지로 바로 넘어갔는가', () => {
  it('Stage 1 완료 → Stage 2 브리핑, Stage 2 완료 → Stage 3', () => {
    expect(detectHandoff(v(1, []), v(2, [1], 'briefing'))).toEqual({ fromStageId: 1 });
    expect(detectHandoff(v(2, [1]), v(3, [1, 2]))).toEqual({ fromStageId: 2 });
  });
  it('처음 연 화면·같은 스테이지·운영자 복구(완료 없이 다음 스테이지)·예전 로비 기록은 전환 연출 없음', () => {
    expect(detectHandoff(null, v(2, [1], 'briefing'))).toBeNull();
    expect(detectHandoff(v(2, [1], 'briefing'), v(2, [1]))).toBeNull();
    expect(detectHandoff(v(1, []), v(2, [], 'briefing'))).toBeNull(); // 복구: START_STAGE
    expect(detectHandoff(v(1, []), v(1, [1], 'transit'))).toBeNull(); // 예전 기록 → 로비
    expect(detectHandoff(v(2, [1]), v(2, [1, 2], 'cleared'))).toBeNull(); // 마지막 스테이지 완료
  });
});

describe('handoffState — 완료 연출 → 블랙아웃 → 도착', () => {
  const B = HANDOFF_BLACKOUT;
  it('완료 연출 시간은 기존 그대로 (Stage 1 숲길 6.5초, Stage 2 기억의 문 = 출발 연출 전체)', () => {
    expect(clearMsFor(1)).toBe(6500);
    expect(clearMsFor(2)).toBe(stage2DepartureTotalMs());
  });
  it('순서: 완료 연출(clear) → 끝나기 직전부터 검게(out) → 검은 화면(hold) → 다음 스테이지가 검은 화면에서 드러남(reveal) → 끝', () => {
    const c = clearMsFor(1);
    const at = (t: number) => handoffState(1000, 1000 + t, 1)!;
    expect(at(0)).toMatchObject({ phase: 'clear', holdNext: true });
    expect(at(c - B.outMs)).toMatchObject({ phase: 'out', holdNext: true });
    expect(at(c)).toMatchObject({ phase: 'black', holdNext: true });
    expect(at(c + B.holdMs)).toMatchObject({ phase: 'reveal', holdNext: false });
    expect(handoffState(1000, 1000 + c + B.holdMs + B.inMs, 1)).toBeNull();
    expect(at(0).revealAt).toBe(1000 + c + B.holdMs); // 다음 스테이지 도착 연출의 기준 시각
    expect(at(0).nextChangeMs).toBe(c - B.outMs);
    expect(at(c).nextChangeMs).toBe(B.holdMs);
  });
});
