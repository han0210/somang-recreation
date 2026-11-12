/**
 * FINAL STAGE 최종 여정 연출 (승인 final-journey-concept-v1, 2026-11-12) — 배치·그림 경로·시간표 (순수 계산, 테스트 대상).
 *
 * 연출은 공개 상태(서버가 기록한 시각)만 보고 고른다. 규칙·권한·초대장 공개 조건은 바꾸지 않는다.
 *  A 도착·고장   챕터 3 장애물 단계(ROOM 3 대기)에 들어간 시각부터: 터널, 열차 도착·정차, 빨간 신호, 경고등 → 잠시 뒤 ROOM 3 미션 안내
 *  B 수리·출발   ROOM 3 두 회로 복구 시각부터: 복구 화면 → 터널, 경고등 꺼짐, 초록 신호, 전조등·복구 입자 → 자동 출발 (버튼 없음)
 *  C 종착역 도착 B에 이어서: 눈 덮인 승강장, 열차 도착·정차, 도착 문구 → 기존 초대장 (공개 조건 그대로, 보이는 시점만 도착 뒤로 — 2026-11-12 사용자 결정)
 *  D 광장 진입   운영자 「엔딩 광장으로」(기존 권한)로 엔딩 단계에 들어간 시각부터: 크리스마스 광장 + 안내 문구 잠깐
 *
 * 좌표는 1920 × 1080 기준 (ASSET_QA_REPORT). 화면에서는 px()로 함께 줄어든다.
 */
import type { FinalRoomPhase } from '../game/finalRoom';

export const FJ_BASE = '/assets/stage3/final-journey/v1/';
const a = (f: string) => `${FJ_BASE}${f}`;
export const FINAL_JOURNEY_ASSETS = {
  tunnel: a('final-stage-tunnel-bg.png'), // 1920×1080 불투명, 레일 포함, 신호 렌즈 꺼짐
  terminal: a('final-terminal-platform-bg.png'), // 1920×1080 불투명, 레일 포함
  signalStop: a('signal-stop.png'), // 80×80
  signalClear: a('signal-clear.png'), // 80×80
  warning: a('train-warning-light.png'), // 104×104
  headlightBloom: a('train-headlight-bloom.png'), // 260×260 (열차 뒤)
  headlightCore: a('train-headlight-core.png'), // 72×72 (열차 앞)
  sparks: a('train-repair-sparks.png'), // 68×54
  /** 기존 승인 그림 재사용 */
  train: '/assets/lobby/train/salvation-train.png', // 2172×724, 오른쪽을 향함
  plaza: '/assets/ending/background/christmas-ending-plaza-v1.png',
} as const;

/** 열차 그림 원본 크기와 바퀴 닿는 행 (Stage 2 TRAIN_IMAGE와 같음) */
export const TRAIN_SRC = { w: 2172, h: 724, wheelBottom: 674 } as const;
/** 화면 크기: 시안의 스프라이트 캔버스 1062 × 354 */
export const TRAIN_W = 1062;
export const TRAIN_SCALE = TRAIN_W / TRAIN_SRC.w;
export const TRAIN_H = TRAIN_SRC.h * TRAIN_SCALE;

export type JourneyScene = 'tunnel' | 'terminal';
/** 레일 위 바퀴 닿는 y (1920 좌표) */
export const RAIL_Y: Record<JourneyScene, number> = { tunnel: 925, terminal: 966 };
/** 정차 x (시안 A 285, C 795). 출발 중 시안 B 535는 이동 중간 모습 */
export const STOP_X: Record<JourneyScene, number> = { tunnel: 285, terminal: 795 };
/** 신호 그림 왼쪽 위 (두 상태 같은 자리) */
export const SIGNAL = { x: 1774, y: 358, w: 80, h: 80 } as const;

export interface Box { x: number; y: number; w: number; h: number }
/** 정차한 열차 상자: 바퀴 아래끝(원본 674행)이 레일 y에 닿는다. 이동은 가로 translate뿐이라 이동 중에도 같다 */
export function trainBox(scene: JourneyScene, x = STOP_X[scene]): Box {
  return { x, y: RAIL_Y[scene] - TRAIN_SRC.wheelBottom * TRAIN_SCALE, w: TRAIN_W, h: TRAIN_H };
}

/** 열차에 붙는 효과의 자리 (열차 상자 기준, ASSET_QA_REPORT 비율). 반환값은 열차 상자 왼쪽 위에서의 상대 좌표 */
export function trainEffects(w = TRAIN_W, h = TRAIN_H) {
  const centered = (cx: number, cy: number, size: number): Box => ({ x: cx - size / 2, y: cy - size / 2, w: size, h: size });
  return {
    warning: centered(0.925 * w, 0.42 * h, 104),
    bloom: centered(0.958 * w, 0.72 * h, 260),
    core: centered(0.935 * w, 0.64 * h, 72),
    sparks: { x: 0.8 * w - 4, y: 14, w: 68, h: 54 },
  };
}

/** 안내 문구 (시안 문구 그대로, Galmuri11) */
export const JOURNEY_TEXT = {
  malfunction: { tag: 'FINAL STAGE / 도착', main: '소망호의 제어 시스템에 문제가 발생했습니다', sub: '보안 회로를 복구해야 다시 출발할 수 있습니다.' },
  repair: { tag: 'FINAL STAGE / 복구', main: '소망호 수리 완료!', sub: '목적지 인증 성공 · 소망호가 다시 출발합니다.' },
  terminal: { tag: 'SOMANG EXPRESS / 종착', main: '소망호가 마지막 종착역에 도착했습니다', sub: null },
  plaza: { tag: 'SOMANG EXPRESS / 마지막 여정', main: '종착역에서 크리스마스 광장으로', sub: null },
} as const;
/** 문구 판 자리 (시안: 3줄 판 320–1600 × 42–212, 2줄 판 42–165) */
export const BANNER = { x: 320, y: 42, w: 1280, h3: 170, h2: 123 } as const;

// ───────────────────────── 시간표 ─────────────────────────

export const JOURNEY_TIMING = {
  /** 열차가 화면 왼쪽 밖에서 들어와 멈추기까지 (Stage 1·2 도착과 같은 3.2초, 같은 감속 곡선) */
  arriveMs: 3200,
  /** 정차 뒤 문구·경고등이 켜지기까지 */
  bannerAfterStopMs: 400,
  /** A: 고장 문구를 보여 준 뒤 ROOM 3 미션 안내로 넘어가기까지 */
  malfunctionHoldMs: 7000,
  /** B: ROOM 3 복구 화면(노드가 켜지는 연출 포함)을 보여 주는 시간 */
  restoredHoldMs: 4000,
  /** B: 터널에서 수리 완료(초록 신호·전조등·입자)를 보여 주는 시간 */
  repairMs: 4000,
  /** B 복구 입자: 수리 장면 시작 기준 켜짐·꺼짐 */
  sparksFromMs: 300,
  sparksToMs: 1700,
  /** B: 정차 위치에서 화면 오른쪽 밖까지 출발 (점점 빨라짐) */
  departMs: 4000,
  /** C: 장면이 바뀌는 어둠 */
  sceneFadeMs: 600,
  /** C: 도착 문구 뒤 초대장이 나오기까지 */
  terminalHoldMs: 2800,
  /** D: 광장 안내 문구 */
  plazaBannerMs: 6000,
} as const;
const T = JOURNEY_TIMING;

export const malfunctionTotalMs = () => T.arriveMs + T.bannerAfterStopMs + T.malfunctionHoldMs;
/** 해결 시각 기준 각 구간 시작 */
export const AFTER_SOLVE = {
  repairAt: T.restoredHoldMs,
  departAt: T.restoredHoldMs + T.repairMs,
  terminalAt: T.restoredHoldMs + T.repairMs + T.departMs,
  invitationAt: T.restoredHoldMs + T.repairMs + T.departMs + T.sceneFadeMs + T.arriveMs + T.bannerAfterStopMs + T.terminalHoldMs,
} as const;

export type JourneyBeat = 'malfunction' | 'board' | 'restored' | 'repair' | 'departure' | 'terminal' | 'invitation';
export interface JourneyState {
  beat: JourneyBeat;
  /** 지금 구간이 시작된 뒤 지난 시간 (ms) — 화면 애니메이션을 이 지점부터 이어 그린다 */
  t: number;
  /** 다음 구간까지 남은 시간, 끝 구간이면 null */
  nextChangeMs: number | null;
}

/**
 * ROOM 3 공개 단계 + 기준 시각 → 지금 보일 연출 구간.
 * - 기준 시각이 없으면(예전 상태) 연출 없이 마지막 모습: 대기 → 미션 안내, 해결 → 초대장.
 * - 시계 차이로 기준 시각이 미래여도 0부터.
 * - 새로고침·재접속: 같은 기준 시각이므로 지난 연출은 건너뛰고 지금 구간부터.
 */
export function finalJourneyBeat(input: { phase: FinalRoomPhase; stepEnteredAt: number | null; solvedAt: number | null }, now: number): JourneyState {
  const since = (at: number) => Math.max(0, now - at);
  const pick = (e: number, marks: [number, JourneyBeat][], last: JourneyBeat): JourneyState => {
    let start = 0;
    for (const [end, beat] of marks) {
      if (e < end) return { beat, t: e - start, nextChangeMs: end - e };
      start = end;
    }
    return { beat: last, t: e - start, nextChangeMs: null };
  };
  if (input.phase === 'waiting') {
    if (input.stepEnteredAt === null) return { beat: 'board', t: 0, nextChangeMs: null };
    return pick(since(input.stepEnteredAt), [[malfunctionTotalMs(), 'malfunction']], 'board');
  }
  if (input.phase === 'active') return { beat: 'board', t: 0, nextChangeMs: null };
  if (input.solvedAt === null) return { beat: 'invitation', t: 0, nextChangeMs: null };
  return pick(since(input.solvedAt), [
    [AFTER_SOLVE.repairAt, 'restored'], [AFTER_SOLVE.departAt, 'repair'], [AFTER_SOLVE.terminalAt, 'departure'], [AFTER_SOLVE.invitationAt, 'terminal'],
  ], 'invitation');
}

/** D: 광장에 들어간 뒤 안내 문구를 보일지 (남은 시간 포함). 기준 시각이 없거나 지났으면 null */
export function plazaBannerState(enteredAt: number | null, now: number): { t: number; leftMs: number } | null {
  if (enteredAt === null) return null;
  const t = Math.max(0, now - enteredAt);
  return t < T.plazaBannerMs ? { t, leftMs: T.plazaBannerMs - t } : null;
}
