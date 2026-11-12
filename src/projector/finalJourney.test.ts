import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  AFTER_SOLVE, BANNER, FINAL_JOURNEY_ASSETS as A, finalJourneyBeat, JOURNEY_TIMING as T, malfunctionTotalMs, plazaBannerState, RAIL_Y, SIGNAL, STOP_X, TRAIN_H, TRAIN_SRC, TRAIN_W, trainBox, trainEffects,
} from './finalJourney';

const pngSize = (url: string) => { const buf = readFileSync(`public${url}`); return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }; };

describe('최종 여정 배치 (1920 × 1080, ASSET_QA_REPORT)', () => {
  it('그림 파일 크기 = 보고서 표', () => {
    if (!existsSync(`public${A.tunnel}`)) return;
    expect(pngSize(A.tunnel)).toEqual({ w: 1920, h: 1080 });
    expect(pngSize(A.terminal)).toEqual({ w: 1920, h: 1080 });
    expect(pngSize(A.signalStop)).toEqual({ w: 80, h: 80 });
    expect(pngSize(A.signalClear)).toEqual({ w: 80, h: 80 });
    expect(pngSize(A.warning)).toEqual({ w: 104, h: 104 });
    expect(pngSize(A.headlightBloom)).toEqual({ w: 260, h: 260 });
    expect(pngSize(A.headlightCore)).toEqual({ w: 72, h: 72 });
    expect(pngSize(A.sparks)).toEqual({ w: 68, h: 54 });
    expect(pngSize(A.train)).toEqual({ w: TRAIN_SRC.w, h: TRAIN_SRC.h });
  });
  it('열차 1062 × 354, 바퀴(원본 674행)가 터널 925 · 종착역 966 레일에 닿는다 — 가로 이동 어디서나', () => {
    expect(TRAIN_W).toBe(1062);
    expect(Math.round(TRAIN_H)).toBe(354);
    for (const scene of ['tunnel', 'terminal'] as const) {
      for (const x of [-TRAIN_W, STOP_X[scene], 1920]) {
        const b = trainBox(scene, x);
        expect(b.y + TRAIN_SRC.wheelBottom * (b.h / TRAIN_SRC.h)).toBeCloseTo(RAIL_Y[scene], 6);
      }
    }
    expect(STOP_X).toEqual({ tunnel: 285, terminal: 795 });
  });
  it('신호 (1774, 358) 80 × 80 — 화면 안, 문구 판과 겹치지 않음', () => {
    expect(SIGNAL).toEqual({ x: 1774, y: 358, w: 80, h: 80 });
    expect(SIGNAL.x + SIGNAL.w).toBeLessThanOrEqual(1920);
    expect(SIGNAL.y).toBeGreaterThan(BANNER.y + BANNER.h3);
  });
  it('효과 자리: 경고등 (0.925w, 0.42h) · 전조등 빛 (0.958w, 0.72h) · 전조등 중심 (0.935w, 0.64h) 가운데, 입자 왼쪽 위 (0.8w − 4, 14)', () => {
    const e = trainEffects(1000, 400);
    expect([e.warning.x + 52, e.warning.y + 52]).toEqual([925, 168]);
    expect([e.bloom.x + 130, e.bloom.y + 130]).toEqual([958, 288]);
    expect([e.core.x + 36, e.core.y + 36]).toEqual([935, 256]);
    expect([e.sparks.x, e.sparks.y, e.sparks.w, e.sparks.h]).toEqual([796, 14, 68, 54]);
  });
});

describe('최종 여정 시간표 (공개 상태의 서버 기록 시각 기준)', () => {
  const at = (phase: 'waiting' | 'active' | 'restored', ms: number, anchors: { step?: number | null; solved?: number | null } = {}) =>
    finalJourneyBeat({ phase, stepEnteredAt: anchors.step === undefined ? 1000 : anchors.step, solvedAt: anchors.solved === undefined ? 1000 : anchors.solved }, 1000 + ms);

  it('A: 대기 단계에 들어가면 도착·고장 → 시간이 지나면 ROOM 3 미션 안내', () => {
    expect(at('waiting', 0)).toEqual({ beat: 'malfunction', t: 0, nextChangeMs: malfunctionTotalMs() });
    expect(at('waiting', malfunctionTotalMs() - 1).beat).toBe('malfunction');
    expect(at('waiting', malfunctionTotalMs())).toMatchObject({ beat: 'board', nextChangeMs: null });
    expect(malfunctionTotalMs()).toBe(T.arriveMs + T.bannerAfterStopMs + T.malfunctionHoldMs);
  });
  it('진행 중은 언제나 ROOM 3 화면 (연출 없음)', () => {
    expect(at('active', 0)).toEqual({ beat: 'board', t: 0, nextChangeMs: null });
  });
  it('B·C: 해결 → 복구 화면 → 수리 완료 → 자동 출발 → 종착역 도착 → 초대장 (버튼 없이 시간으로만)', () => {
    const seq = [0, AFTER_SOLVE.repairAt, AFTER_SOLVE.departAt, AFTER_SOLVE.terminalAt, AFTER_SOLVE.invitationAt].map((ms) => at('restored', ms).beat);
    expect(seq).toEqual(['restored', 'repair', 'departure', 'terminal', 'invitation']);
    expect(at('restored', AFTER_SOLVE.departAt + 1500)).toEqual({ beat: 'departure', t: 1500, nextChangeMs: T.departMs - 1500 });
    expect(at('restored', AFTER_SOLVE.invitationAt + 60_000)).toMatchObject({ beat: 'invitation', nextChangeMs: null });
    // 초대장은 종착역 도착 문구가 나온 뒤에만
    expect(AFTER_SOLVE.invitationAt).toBeGreaterThan(AFTER_SOLVE.terminalAt + T.sceneFadeMs + T.arriveMs + T.bannerAfterStopMs);
  });
  it('새로고침·재접속: 같은 기준 시각 → 지난 연출을 건너뛰고 같은 지점에서 이어 감', () => {
    const live = at('restored', AFTER_SOLVE.departAt + 2000);
    const reload = finalJourneyBeat({ phase: 'restored', stepEnteredAt: 1000, solvedAt: 1000 }, 1000 + AFTER_SOLVE.departAt + 2000);
    expect(reload).toEqual(live);
  });
  it('기준 시각이 없으면(예전 상태) 마지막 모습, 시계가 앞서면 0부터', () => {
    expect(at('waiting', 0, { step: null })).toMatchObject({ beat: 'board' });
    expect(at('restored', 0, { solved: null })).toMatchObject({ beat: 'invitation' });
    expect(finalJourneyBeat({ phase: 'restored', stepEnteredAt: null, solvedAt: 9000 }, 1000)).toMatchObject({ beat: 'restored', t: 0 });
  });
  it('D: 광장 안내 문구는 들어간 뒤 잠깐만, 기준 시각 없으면 없음', () => {
    expect(plazaBannerState(1000, 1000)).toEqual({ t: 0, leftMs: T.plazaBannerMs });
    expect(plazaBannerState(1000, 1000 + T.plazaBannerMs)).toBeNull();
    expect(plazaBannerState(null, 5)).toBeNull();
  });
});
