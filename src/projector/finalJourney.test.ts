import { existsSync, readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SOMANG_EXPRESS_SCALE } from '../art/somangExpressV2';
import type { PublicFinalRoom } from '../game/finalRoom';
import { FinalJourneyScene } from './FinalJourneyScene';
import { InvitationCard } from './FinalRoomBoard';
import {
  AFTER_SOLVE, BANNER, FINAL_JOURNEY_ASSETS as A, finalJourneyBeat, JOURNEY_TIMING as T, malfunctionTotalMs, plazaBannerState, RAIL_Y, SIGNAL, STOP_X, TRAIN_H, TRAIN_SCALE, TRAIN_SRC, TRAIN_W, trainBox, trainLayers,
} from './finalJourney';

const pngSize = (url: string) => { const buf = readFileSync(`public${url}`); return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }; };

describe('종착역 도착 초대장', () => {
  const invitation = { title: '광장 제목', message: '광장 본문', call: '광장 안내' };
  const room = { invitation } as PublicFinalRoom;
  const renderBeat = (beat: 'terminal' | 'invitation') => renderToStaticMarkup(createElement(FinalJourneyScene, { beat, t: 0, room }));

  it('초대장 구간에 승인 문안만 한 번 표시한다', () => {
    const html = renderBeat('invitation');
    expect(html.match(/<div class="fr-terminal-copy">(.*?)<\/div>/)?.[1]).toBe([
      '<p class="fr-terminal-brand">PATIENCE OF HOPE</p>',
      '<h2>마지막 종착역</h2>',
      '<p class="fr-terminal-arrival"><strong>소망호가 마지막 종착역에 도착했습니다!</strong></p>',
      '<p>함께 웃고, 함께 기도하며<br/>소중한 추억을 만들어 온 우리.</p>',
      '<p>그동안 함께했던 모든 순간이<br/>하나의 아름다운 여정이 되었습니다.</p>',
      '<p>하지만 우리의 이야기는<br/>여기서 끝나지 않습니다.</p>',
      '<p class="fr-terminal-date"><strong>11월 21일, 우리 모두 함께!</strong></p>',
      '<p>우리의 마지막 추억도 함께 만들어 주세요.</p>',
      '<p class="fr-terminal-date"><strong>11월 21일, 소망부 마지막 교제에서 만나요!</strong></p>',
      '<p class="fr-terminal-signature"><em>With Love, 소망부</em></p>',
    ].join(''));
    expect(html.match(/class="fr-invite-card"/g)).toHaveLength(1);
    expect(html).not.toContain('fj-banner info');
    expect(html).not.toContain(invitation.title);
  });

  it('도착 안내 구간과 광장 카드는 기존 문구 경로를 사용한다', () => {
    expect(renderBeat('terminal')).toContain('소망호가 마지막 종착역에 도착했습니다</span>');
    expect(renderBeat('terminal')).not.toContain('fr-invite-card');
    const plaza = renderToStaticMarkup(createElement(InvitationCard, { invitation, variant: 'plaza', animating: false }));
    expect(plaza).toContain(invitation.title);
    expect(plaza).not.toContain('fr-terminal-copy');
  });
});

describe('최종 여정 배치 (1920 × 1080, ASSET_QA_REPORT)', () => {
  it('그림 파일 크기 = 보고서 표', () => {
    if (!existsSync(`public${A.tunnel}`)) return;
    expect(pngSize(A.tunnel)).toEqual({ w: 1920, h: 1080 });
    expect(pngSize(A.terminal)).toEqual({ w: 1920, h: 1080 });
    expect(pngSize(A.signalStop)).toEqual({ w: 80, h: 80 });
    expect(pngSize(A.signalClear)).toEqual({ w: 80, h: 80 });
    // 열차·열차 효과는 소망호 v2 (2026-11-13)
    expect(pngSize(A.warning)).toEqual({ w: 36, h: 20 });
    expect(pngSize(A.headlightBloom)).toEqual({ w: 212, h: 132 });
    expect(pngSize(A.sparks)).toEqual({ w: 336, h: 60 }); // 84 × 60 4칸
    for (const l of [A.lampMarker, A.lampMain]) { expect(pngSize(l.on)).toEqual({ w: l.rect[2], h: l.rect[3] }); expect(pngSize(l.off)).toEqual({ w: l.rect[2], h: l.rect[3] }); }
    expect(pngSize(A.train)).toEqual({ w: TRAIN_SRC.w, h: TRAIN_SRC.h });
  });
  it('열차(소망호 v2) 공통 배율 0.68(1142.4 × 178.16, 2026-11-14), 바퀴(원본 261행)가 터널 925 · 종착역 966 레일에 닿는다 — 가로 이동 어디서나', () => {
    expect(TRAIN_W).toBeCloseTo(1680 * SOMANG_EXPRESS_SCALE, 9);
    expect(TRAIN_SRC).toEqual({ w: 1680, h: 262, wheelBottom: 261 });
    expect(TRAIN_H).toBeCloseTo(262 * SOMANG_EXPRESS_SCALE, 9);
    for (const scene of ['tunnel', 'terminal'] as const) {
      for (const x of [-TRAIN_W, STOP_X[scene], 1920]) {
        const b = trainBox(scene, x);
        expect(b.y + TRAIN_SRC.wheelBottom * (b.h / TRAIN_SRC.h)).toBeCloseTo(RAIL_Y[scene], 6);
      }
    }
    // 정차: 기관차 앞끝은 승인 시안 자리 그대로 (터널 285 + 1062, 종착역 795 + 1062), 열차 전체가 화면 안
    expect(STOP_X.tunnel + TRAIN_W).toBeCloseTo(1347, 9);
    expect(STOP_X.terminal + TRAIN_W).toBeCloseTo(1857, 9);
    for (const scene of ['tunnel', 'terminal'] as const) { expect(STOP_X[scene]).toBeGreaterThanOrEqual(0); expect(STOP_X[scene] + TRAIN_W).toBeLessThanOrEqual(1920); }
  });
  it('신호 (1774, 358) 80 × 80 — 화면 안, 문구 판과 겹치지 않음', () => {
    expect(SIGNAL).toEqual({ x: 1774, y: 358, w: 80, h: 80 });
    expect(SIGNAL.x + SIGNAL.w).toBeLessThanOrEqual(1920);
    expect(SIGNAL.y).toBeGreaterThan(BANNER.y + BANNER.h3);
  });
  it('열차 층 자리 (소망호 v2 manifest): 등 조각·경고등·전조등 빛·복구 불꽃 — 열차와 같은 원점·배율', () => {
    // 소망호 v2 manifest: 등 조각 = scale × rect, 효과 = scale × (mount − anchor), 크기 scale × size (열차 상자 기준 상대 좌표)
    const k = TRAIN_SCALE;
    const e = trainLayers(k);
    expect(e.marker).toEqual({ x: 1605 * k, y: 30 * k, w: 28 * k, h: 28 * k });
    expect(e.main).toEqual({ x: 1612 * k, y: 138 * k, w: 64 * k, h: 36 * k });
    expect(e.warning).toEqual({ x: (1575 - 18) * k, y: (211 - 10) * k, w: 36 * k, h: 20 * k });
    expect(e.bloom).toEqual({ x: (1643 - 73) * k, y: (155 - 65) * k, w: 212 * k, h: 132 * k });
    expect(e.sparks).toEqual({ x: (1439 - 42) * k, y: (23 - 48) * k, w: 84 * k, h: 60 * k });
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
