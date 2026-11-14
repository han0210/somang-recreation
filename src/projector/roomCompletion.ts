/**
 * Stage 3 방 완료 연출 순서 (ROOM 1·ROOM 2 공용, 2026-11-14 사용자 결정) — 보이는 것만, 점수·진행·명령과 무관.
 *
 *   reveal : 완성된 비밀번호(완료 화면)를 먼저 보여 준다 (REVEAL_MS)
 *   door   : 그다음 승인 문짝이 양쪽에서 닫힌다 (StageDoor closing)
 *   null   : 닫힌 문 + 완료 문구로 운영자를 기다림. 새로 연 화면·새로고침은 연출 없이 바로 이 상태
 *
 * 다음 방으로는 운영자 「다음 ▶」 → 다음 방 위에서 문이 열림 (자동 진행 없음, 블랙아웃 없음).
 */
import { useEffect, useReducer, useRef } from 'react';

/** 완성 비밀번호를 보여 주는 시간 */
export const REVEAL_MS = 3000;

export type CompletionPhase = 'reveal' | 'door' | null;

/** 완료를 본 시각(이 기기 시각) → 지금 단계와 다음 단계까지 남은 시간 (순수 함수) */
export function completionPhase(startedAt: number, now: number, doorMs: number, revealMs = REVEAL_MS): { phase: CompletionPhase; nextChangeMs: number | null } {
  const t = now - startedAt;
  if (t < revealMs) return { phase: 'reveal', nextChangeMs: revealMs - t };
  if (t < revealMs + doorMs) return { phase: 'door', nextChangeMs: revealMs + doorMs - t };
  return { phase: null, nextChangeMs: null };
}

/**
 * done이 이 화면에서 false → true로 바뀐 순간부터 reveal → door → null.
 * 처음 그릴 때 이미 true면(새로 연 화면·재접속) 연출 없이 null.
 */
export function useCompletionSequence(done: boolean, doorMs: number): CompletionPhase {
  const prev = useRef<boolean | null>(null);
  const started = useRef<number | null>(null);
  if (prev.current !== done) {
    if (prev.current === false && done) started.current = Date.now();
    if (!done) started.current = null;
    prev.current = done;
  }
  const state = started.current === null ? { phase: null, nextChangeMs: null } : completionPhase(started.current, Date.now(), doorMs);
  if (state.phase === null) started.current = null;
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const wait = state.nextChangeMs;
  useEffect(() => {
    if (wait === null) return undefined;
    const t = window.setTimeout(tick, wait + 16);
    return () => window.clearTimeout(t);
  }, [wait, state.phase]);
  return state.phase;
}
