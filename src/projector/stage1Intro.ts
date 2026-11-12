/**
 * STAGE 1 도착·시작 전환 연출의 단계 계산 (순수 함수, 화면 표시 전용).
 *
 * 흐름: 열차 이동 → 정차 → 봉인 → 미션 브리핑(운영자 「게임 시작」까지 유지) → 검은 화면 전환 → 십자말.
 *
 * - 권위 있는 상태는 서버의 stagePhase 하나뿐이다 ('briefing' → BEGIN_STAGE → 'playing').
 *   이 파일의 단계(trainApproaching … crosswordActive)는 그 위에 얹는 "보이는 모습"일 뿐이라,
 *   연출이 끝나도 아무 명령도 보내지 않고 게임 진행 권한도 주지 않는다.
 * - 기준 시각(anchor): 화면이 실시간으로 단계 변화를 본 경우 그 순간의 이 기기 시각, 새로 연 화면·재접속이면
 *   서버가 기록한 시각(stageEnteredAt / stageBegunAt, 이벤트 at). 그래서 새로고침해도 처음부터 다시 틀지 않고
 *   지난 만큼 건너뛰거나(오래 전이면 끝 상태) 이어서 보여 준다.
 */
import type { StagePhase } from '../game/types';

/**
 * 스테이지별 도착 연출 시간 (ms, 브리핑 시작 기준). 단계 계산은 같고 시간·세 번째 단계 이름만 스테이지마다 다르다.
 * - sealAtMs·sealMs: 정차 뒤 장면 연출 (STAGE 1 = 봉인 sealActivating, STAGE 2 = 도서관 입구 entrance)
 */
export interface IntroTiming {
  trainMs: number;
  sealAtMs: number;
  sealMs: number;
  briefingAtMs: number;
  briefingFadeMs: number;
  presentPhase: 'sealActivating' | 'entrance';
}

/** STAGE 1 숲 입구 */
export const STAGE1_INTRO = {
  trainMs: 3200, // 화면 왼쪽 밖에서 열차가 들어와 숲 입구 앞에 멈춘다
  sealAtMs: 3600, // 잠깐 멈춘 뒤 봉인 시작
  sealMs: 1200, // 덩굴 두 쪽이 열차를 감싸고 「봉인」 판이 붙는다
  briefingAtMs: 4900, // 기존 미션 브리핑 판이 나타난다
  briefingFadeMs: 500,
  presentPhase: 'sealActivating',
} as const satisfies IntroTiming;

/** STAGE 2 기억의 도서관 (2026-11-11): 열차가 열린 도서관 입구 앞에 멈춘 뒤, 통로 빛이 한 번 밝아지고 브리핑 */
export const STAGE2_INTRO = {
  trainMs: 3200,
  sealAtMs: 3600,
  sealMs: 800,
  briefingAtMs: 4500,
  briefingFadeMs: 500,
  presentPhase: 'entrance',
} as const satisfies IntroTiming;

/** 「게임 시작」 뒤 검은 화면 전환 (ms): 닫힘 → 검은 화면(이때 십자말로 바뀜) → 밝아짐 */
export const STAGE1_BLACKOUT = { outMs: 300, holdMs: 100, inMs: 300 } as const;

export const introTotalMs = (t: IntroTiming) => t.briefingAtMs + t.briefingFadeMs;
export const stage1IntroTotalMs = () => introTotalMs(STAGE1_INTRO);
export const stage1BlackoutTotalMs = () => STAGE1_BLACKOUT.outMs + STAGE1_BLACKOUT.holdMs + STAGE1_BLACKOUT.inMs;

export type Stage1IntroPhase =
  | 'trainApproaching' | 'trainStopped' | 'sealActivating' | 'entrance' | 'briefing' // stagePhase 'briefing'
  | 'blackoutOut' | 'blackoutIn' | 'crosswordActive'; // stagePhase 'playing'

export interface Stage1IntroInput {
  stagePhase: StagePhase | null;
  /** 브리핑 시작 기준 시각 (없으면 이미 지난 일로 본다) */
  enterAnchor: number | null;
  /** 「게임 시작」 기준 시각 (없으면 이미 지난 일로 본다) */
  beginAnchor: number | null;
}

export interface Stage1IntroState {
  phase: Stage1IntroPhase;
  /** 기준 시각부터 지난 시간 (0 이상). CSS 애니메이션을 이 지점부터 이어 틀 때 쓴다 */
  elapsedMs: number;
  /** 다음 단계까지 남은 시간. 더 바뀌지 않으면 null */
  nextChangeMs: number | null;
}

/**
 * 지금 보여 줄 연출 단계.
 * @returns 브리핑·진행이 아니면 null (완료 연출·단계 사이 로비는 기존 화면이 맡는다)
 */
export function stage1Intro(input: Stage1IntroInput, now: number): Stage1IntroState | null {
  return stageIntro(input, now, STAGE1_INTRO);
}

/**
 * 스테이지 공통 단계 계산 (STAGE 1·2). 검은 화면 전환(STAGE1_BLACKOUT)은 모든 스테이지가 같다.
 * @param t 스테이지별 도착 시간 (STAGE1_INTRO / STAGE2_INTRO)
 */
export function stageIntro(input: Stage1IntroInput, now: number, t: IntroTiming = STAGE1_INTRO): Stage1IntroState | null {
  const since = (anchor: number | null) => (anchor === null ? Number.POSITIVE_INFINITY : Math.max(0, now - anchor));
  const step = (elapsed: number, marks: Array<[number, Stage1IntroPhase]>, last: Stage1IntroPhase): Stage1IntroState => {
    for (const [end, phase] of marks) if (elapsed < end) return { phase, elapsedMs: elapsed, nextChangeMs: end - elapsed };
    return { phase: last, elapsedMs: Number.isFinite(elapsed) ? elapsed : 0, nextChangeMs: null };
  };
  if (input.stagePhase === 'briefing') {
    return step(since(input.enterAnchor), [[t.trainMs, 'trainApproaching'], [t.sealAtMs, 'trainStopped'], [t.briefingAtMs, t.presentPhase]], 'briefing');
  }
  if (input.stagePhase === 'playing') {
    const B = STAGE1_BLACKOUT;
    return step(since(input.beginAnchor), [[B.outMs, 'blackoutOut'], [stage1BlackoutTotalMs(), 'blackoutIn']], 'crosswordActive');
  }
  return null;
}
