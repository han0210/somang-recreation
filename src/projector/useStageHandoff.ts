/**
 * 스테이지 사이 화면 전환을 따라가는 훅 (공개 상태만 읽음, 명령을 보내지 않음, 2026-11-14).
 * 이 화면이 켜져 있는 동안 완료와 함께 다음 스테이지로 넘어간 것을 보면, 그 순간(이 기기 시각)부터
 * 완료 연출 → 블랙아웃 → 다음 스테이지 도착 순서를 handoffState로 나눈다. 새로 연 화면·새로고침은 전환 없음.
 * 단계가 바뀔 때만 타이머 하나로 다시 그린다.
 */
import { useEffect, useReducer, useRef } from 'react';
import type { PublicView } from '../game/publicView';
import { detectHandoff, type HandoffState, handoffState } from './stageHandoff';

type Snapshot = Parameters<typeof detectHandoff>[0] & { key: string };

const snapshot = (view: PublicView): Snapshot => ({
  phase: view.phase,
  stage: view.stage ? { id: view.stage.id } : null,
  stagePhase: view.stagePhase ?? null,
  clearedStageIds: [...view.clearedStageIds],
  key: `${view.phase}|${view.stage?.id ?? ''}|${view.stagePhase ?? ''}|${view.clearedStageIds.join(',')}`,
});

export function useStageHandoff(view: PublicView): HandoffState | null {
  const prev = useRef<Snapshot | null>(null);
  const started = useRef<{ at: number; from: number } | null>(null);
  const now = Date.now();
  const snap = snapshot(view);
  if (prev.current?.key !== snap.key) {
    const h = detectHandoff(prev.current, snap);
    if (h) started.current = { at: now, from: h.fromStageId };
    prev.current = snap;
  }
  const state = started.current ? handoffState(started.current.at, now, started.current.from) : null;
  if (!state) started.current = null;
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const wait = state?.nextChangeMs ?? null;
  useEffect(() => {
    if (wait === null) return undefined;
    const t = window.setTimeout(tick, wait + 16);
    return () => window.clearTimeout(t);
  }, [wait, state?.phase]);
  return state;
}
