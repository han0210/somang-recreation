/**
 * FINAL STAGE 최종 여정 연출 (승인 final-journey-concept-v1, 2026-11-12) — 배치·그림 경로·시간표 (순수 계산, 테스트 대상).
 *
 * 연출은 공개 상태(서버가 기록한 시각)만 보고 고른다. 규칙·권한·초대장 공개 조건은 바꾸지 않는다.
 *  A 도착·고장   챕터 3 장애물 단계(ROOM 3 대기)에 들어간 시각부터: 터널, 열차 도착·정차, 빨간 신호, 경고등, 고장 문구(ROOM 3 브리핑) → 잠시 뒤 ROOM 3 미션 안내
 *  S Stage 3 도착 Stage 3 첫 단계 (2026-11-14): 같은 터널·열차 도착·정차, 고장 연출 없이 원래 Stage 3 도착 문구 (첫 단계 이야기 문구)
 *  B 수리·출발   ROOM 3 두 회로 복구 시각부터: 복구 화면 → 터널, 경고등 꺼짐, 초록 신호, 전조등·복구 입자 → 자동 출발 (버튼 없음)
 *  C 종착역 도착 B에 이어서: 눈 덮인 승강장, 열차 도착·정차, 도착 문구 → 기존 초대장 (공개 조건 그대로, 보이는 시점만 도착 뒤로 — 2026-11-12 사용자 결정)
 *  D 광장 진입   운영자 「엔딩 광장으로」(기존 권한)로 엔딩 단계에 들어간 시각부터: 크리스마스 광장 + 안내 문구 잠깐
 *
 * 좌표는 1920 × 1080 기준 (ASSET_QA_REPORT). 화면에서는 px()로 함께 줄어든다.
 */
import { effectBox, LEGACY_TRAIN, patchBox, placeTrain, SOMANG_EXPRESS_W, SX2 } from '../art/somangExpressV2';
import type { FinalRoomPhase } from '../game/finalRoom';

export const FJ_BASE = '/assets/stage3/final-journey/v1/';
const a = (f: string) => `${FJ_BASE}${f}`;
export const FINAL_JOURNEY_ASSETS = {
  tunnel: a('final-stage-tunnel-bg.png'), // 1920×1080 불투명, 레일 포함, 신호 렌즈 꺼짐
  terminal: a('final-terminal-platform-bg.png'), // 1920×1080 불투명, 레일 포함
  signalStop: a('signal-stop.png'), // 80×80
  signalClear: a('signal-clear.png'), // 80×80
  /**
   * 열차와 열차 상태 그림은 소망호 classic v2 (2026-11-13, art/somangExpressV2): 등 켜짐/꺼짐 조각, 경고등, 복구 불꽃 4칸, 전조등 빛.
   * 예전 v1 열차 효과(train-warning-light · train-headlight-* · train-repair-sparks)는 public에 되돌리기용으로 남기고 쓰지 않는다.
   */
  train: SX2.body, // 1680×262, 오른쪽을 향함, SOMANG EXPRESS 글자 포함
  lampMarker: SX2.lights.marker,
  lampMain: SX2.lights.main,
  warning: SX2.effects.warning.url,
  headlightBloom: SX2.effects.bloom.url,
  sparks: SX2.effects.repair.url, // 336×60 = 84×60 4칸 (왼쪽부터)
  /** 기존 승인 그림 재사용 */
  plaza: '/assets/ending/background/christmas-ending-plaza-v1.png',
} as const;

/** 열차 그림 원본 크기와 바퀴 닿는 행 (소망호 v2 = Stage 2 TRAIN_IMAGE와 같음). 예전: LEGACY_TRAIN 2172 × 724, 674행 */
export const TRAIN_SRC = { w: SX2.w, h: SX2.h, wheelBottom: SX2.wheelContactY } as const;
/** 화면 폭: 공통 배율 SOMANG_EXPRESS_SCALE(0.68) → 1142.4 (로비·Stage 1·2와 같은 크기, 2026-11-14). 예전: 승인 시안 폭 1062 */
export const TRAIN_W = SOMANG_EXPRESS_W;
export const TRAIN_SCALE = TRAIN_W / TRAIN_SRC.w;
export const TRAIN_H = TRAIN_SRC.h * TRAIN_SCALE;
/** 예전 그림 기준 표시 높이 (되돌리기·비교용) */
export const LEGACY_TRAIN_H = (LEGACY_TRAIN.h * TRAIN_W) / LEGACY_TRAIN.w;

export type JourneyScene = 'tunnel' | 'terminal';
/** 레일 위 바퀴 닿는 y (1920 좌표) */
export const RAIL_Y: Record<JourneyScene, number> = { tunnel: 925, terminal: 966 };
/**
 * 정차 x. 2026-11-14 공통 배율로 열차가 커져도 기관차 앞끝은 승인 시안 자리 그대로 (터널 1347, 종착역 1857 — 전조등·불꽃 자리 유지).
 * 예전 시안: A 285, C 795 (폭 1062). 출발 중 시안 B 535는 이동 중간 모습
 */
const FRONT_END_X: Record<JourneyScene, number> = { tunnel: 285 + 1062, terminal: 795 + 1062 };
export const STOP_X: Record<JourneyScene, number> = { tunnel: FRONT_END_X.tunnel - TRAIN_W, terminal: FRONT_END_X.terminal - TRAIN_W };
/** 신호 그림 왼쪽 위 (두 상태 같은 자리) */
export const SIGNAL = { x: 1774, y: 358, w: 80, h: 80 } as const;

export interface Box { x: number; y: number; w: number; h: number }
/** 정차한 열차 상자: 바퀴 아래끝(원본 674행)이 레일 y에 닿는다. 이동은 가로 translate뿐이라 이동 중에도 같다 */
export function trainBox(scene: JourneyScene, x = STOP_X[scene]): Box {
  const t = placeTrain(TRAIN_W, x, RAIL_Y[scene]);
  return { x: t.x, y: t.y, w: t.w, h: t.h };
}

/**
 * 열차에 붙는 층의 자리 (열차 상자 왼쪽 위 기준 상대 좌표 — 열차와 같이 움직인다). 소망호 v2 manifest:
 *  - 등 조각: scale × rect (켜짐/꺼짐이 같은 자리), 경고등·전조등 빛·불꽃: scale × (mount − anchor), 크기 scale × size.
 */
export function trainLayers(scale = TRAIN_SCALE) {
  const o = { x: 0, y: 0, scale };
  return {
    marker: patchBox(o, SX2.lights.marker.rect),
    main: patchBox(o, SX2.lights.main.rect),
    warning: effectBox(o, 'warning'),
    bloom: effectBox(o, 'bloom'),
    sparks: effectBox(o, 'repair'), // 한 칸(84 × 60) 자리
  };
}

/** 안내 문구 (시안 문구 그대로, Galmuri11) */
export const JOURNEY_TEXT = {
  malfunction: { tag: 'FINAL STAGE / 도착', main: '소망호의 제어 시스템에 문제가 발생했습니다', sub: '보안 회로를 복구해야 다시 출발할 수 있습니다.' },
  /** Stage 3 도착 브리핑 (2026-11-14 사용자 승인 문구) */
  arrival: { tag: 'FINAL STAGE / 도착', main: '사라진 종착역', sub: '세 개의 방을 모두 풀어야 소망호가 종착역에 닿을 수 있습니다.' },
  /** ROOM 3 완료 뒤 수리 → 출발 (한 문구로 이어짐). 2026-11-14: 예전 Stage 3 도착 문구(사라진 종착역을 향해 출발)를 합침 */
  repair: { tag: 'FINAL STAGE / 복구 · 출발', main: '소망호 수리 완료!', sub: '목적지 인증 성공 · 이제 마지막 목적지, 사라진 종착역을 향해 출발합니다.' },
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

export type JourneyBeat = 'arrival' | 'malfunction' | 'board' | 'restored' | 'repair' | 'departure' | 'terminal' | 'invitation';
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
  // ROOM 3 대기(장애물 단계): ROOM 2 완료 → 블랙아웃 → 도착·고장(ROOM 3 브리핑 문구) → 미션 안내판 (2026-11-14 사용자 결정으로 원래대로)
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
