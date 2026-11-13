/**
 * STAGE 1 도착·시작 전환 연출 단계를 화면에서 따라가는 훅 (공개 상태만 읽음, 명령을 보내지 않음).
 *
 * 기준 시각 정하기:
 *  - 이 화면이 켜져 있는 동안 단계가 바뀌는 것을 직접 봤다면(로비 → 브리핑, 브리핑 → 진행) 그 순간의 이 기기 시각.
 *    → 업데이트가 늦게 와도, 기기 시계가 서버와 달라도 연출을 처음부터 끝까지 보여 준다.
 *  - 새로 연 화면·새로고침·재접속이면 서버가 기록한 시각(view.stageEnteredAt / stageBegunAt).
 *    → 이미 지난 연출은 다시 틀지 않고(끝 상태), 진행 중이면 그 지점부터 이어 간다.
 * 다음 단계로 넘어갈 때만 타이머 하나로 다시 그린다 (매 프레임 갱신 없음, 움직임은 CSS 애니메이션).
 * STAGE 1(십자말)과 STAGE 2(기억의 도서관)가 같은 훅을 쓰고, 스테이지별로 도착 시간(IntroTiming)만 다르다 (2026-11-11).
 * 앞 스테이지 완료와 함께 바로 들어온 경우(2026-11-14)는 revealAt(블랙아웃이 걷히는 시각)부터 도착 연출을 튼다.
 */
import { useEffect, useReducer, useRef } from 'react';
import type { PublicView } from '../game/publicView';
import { type IntroTiming, STAGE1_INTRO, STAGE2_INTRO, stageIntro, type Stage1IntroState } from './stage1Intro';

export interface Stage1IntroView extends Stage1IntroState {
  /** 브리핑(도착) 연출 기준 시각: 이 값이 바뀔 때만 도착 연출을 새로 시작한다 */
  enterAnchor: number | null;
  /** 어느 스테이지의 연출인가 */
  stage: IntroStage;
}

export type IntroStage = 'stage1' | 'stage2';
const TIMING: Record<IntroStage, IntroTiming> = { stage1: STAGE1_INTRO, stage2: STAGE2_INTRO };

/** 도착·시작 연출이 있는 스테이지: STAGE 1 십자말, STAGE 2 기억의 도서관(순서 진행 퀴즈). 그 밖은 null */
export function introStageOf(view: Pick<PublicView, 'phase' | 'stageMode' | 'stage'>): IntroStage | null {
  if (view.phase !== 'playing') return null;
  if (view.stageMode === 'crossword') return 'stage1';
  if (view.stageMode === 'sequence' && view.stage?.id === 2) return 'stage2';
  return null;
}

/** STAGE 1 화면용 (예전 이름 그대로): STAGE 1 연출만 */
export function useStage1Intro(view: PublicView): Stage1IntroView | null {
  const intro = useStageIntro(view);
  return intro?.stage === 'stage1' ? intro : null;
}

/**
 * @param revealAt 스테이지 사이 전환(useStageHandoff) 중이면 다음 스테이지가 드러나는 시각. 이때 도착 연출을 시작한다
 */
export function useStageIntro(view: PublicView, revealAt: number | null = null): Stage1IntroView | null {
  const stage = introStageOf(view);
  const active = stage !== null && (view.stagePhase === 'briefing' || view.stagePhase === 'playing');
  const key = active ? `${view.stage?.id ?? ''}|${view.stagePhase}` : null;
  const seen = useRef<{ key: string | null; enter: number | null; begin: number | null } | null>(null);
  const prev = seen.current;
  if (!prev || prev.key !== key) {
    const live = !!prev; // 처음 그리는 것이 아니면 실시간으로 바뀐 것
    const prevBriefing = !!prev?.key?.endsWith('|briefing');
    const now = Date.now();
    seen.current = {
      key,
      enter: live && view.stagePhase === 'briefing' ? revealAt ?? now : view.stageEnteredAt ?? null,
      begin: live && view.stagePhase === 'playing' && prevBriefing ? now : view.stageBegunAt ?? null,
    };
  }
  const anchors = seen.current!;
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const state = active
    ? stageIntro({ stagePhase: view.stagePhase, enterAnchor: anchors.enter, beginAnchor: anchors.begin }, Date.now(), TIMING[stage!])
    : null;
  const wait = state?.nextChangeMs ?? null;
  useEffect(() => {
    if (wait === null) return undefined;
    const t = window.setTimeout(tick, wait + 16);
    return () => window.clearTimeout(t);
  }, [wait, state?.phase, key]);
  if (!state) return null;
  return { ...state, enterAnchor: anchors.enter, stage: stage! };
}
