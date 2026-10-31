/** 승인 로비 에셋 배치·처리 규칙 테스트 (그림 파일 자체는 브라우저 렌더링 검증에서 확인) */
import { describe, expect, it } from 'vitest';
import { GROUND_Y, PORTAL_X, WORLD_H, WORLD_W } from '../geometry';
import { ART_H, ART_W, EXPECTED_SIZE, K, PLACE, portalPlacement, portalPoints, QR_PANEL, SHEET, snapAlpha } from './lobbyArt';

describe('로비 에셋 좌표', () => {
  it('캔버스는 배경 원본 해상도, 게임 좌표와 같은 비율', () => {
    expect([ART_W, ART_H]).toEqual(EXPECTED_SIZE.background);
    expect(ART_H / WORLD_H).toBeCloseTo(K, 2);
    expect(WORLD_W * K).toBe(ART_W);
  });
  it('걷는 줄은 지형 윗면(y 623) 바로 아래, 게임 좌표 GROUND_Y와 일치', () => {
    expect(PLACE.walkY).toBeGreaterThan(623);
    expect(Math.round(PLACE.walkY / K)).toBe(GROUND_Y);
  });
  it('포털 그림 중심 = 서버가 판정하는 포털 위치 (PORTAL_X)', () => {
    expect(PLACE.portal.cx / K).toBeCloseTo(PORTAL_X, 0);
    const p = portalPlacement();
    const [x0, , x1, y1] = SHEET.portalBody;
    expect(p.x + ((x0 + x1) / 2) * p.scale).toBeCloseTo(PLACE.portal.cx, 0);
    expect(p.y + y1 * p.scale).toBeCloseTo(PLACE.portal.bottom, 0);
    const { sign, swirl } = portalPoints();
    expect(sign.y).toBeLessThan(swirl.y);
  });
  it('시트에서 잘라낼 경계는 모두 시트 안', () => {
    const sheets: Record<string, [number, number]> = {
      lamp: EXPECTED_SIZE.decor, stationSign: EXPECTED_SIZE.decor, vineLong: EXPECTED_SIZE.decor, vineShort: EXPECTED_SIZE.decor, vineCorner: EXPECTED_SIZE.decor,
      planter: EXPECTED_SIZE.decor, window: EXPECTED_SIZE.decor, frameTitle: EXPECTED_SIZE.ui, frameSmall: EXPECTED_SIZE.ui, frameDark: EXPECTED_SIZE.ui,
      frameParchment: EXPECTED_SIZE.ui, bubble: EXPECTED_SIZE.ui, trainBody: EXPECTED_SIZE.train, portalBody: EXPECTED_SIZE.portal,
    };
    for (const [k, [x0, y0, x1, y1]] of Object.entries(SHEET)) {
      const [w, h] = sheets[k]!;
      expect(x0 >= 0 && y0 >= 0 && x1 <= w && y1 <= h && x1 > x0 && y1 > y0, k).toBe(true);
    }
  });
});

describe('QR 패널 배치 (승인 12시 방향)', () => {
  it('가로 중앙, 화면 위쪽, 승인 크기 320 × 360', () => {
    expect(QR_PANEL.x + QR_PANEL.w / 2).toBe(ART_W / 2);
    expect([QR_PANEL.w, QR_PANEL.h, QR_PANEL.y]).toEqual([320, 360, 12]);
  });
  it('캐릭터 줄과 포털 소용돌이 중심보다 위에서 끝난다', () => {
    expect(QR_PANEL.y + QR_PANEL.h).toBeLessThan(portalPoints().swirl.y);
    expect(QR_PANEL.y + QR_PANEL.h).toBeLessThan(PLACE.walkY - 200);
  });
});

describe('알파 정리 (메모리 사본만)', () => {
  it('거의 불투명(≥230)은 255, 거의 투명(≤20)은 0, 그 사이는 그대로', () => {
    const d = new Uint8ClampedArray([1, 2, 3, 254, 1, 2, 3, 240, 1, 2, 3, 12, 1, 2, 3, 128]);
    snapAlpha(d);
    expect([d[3], d[7], d[11], d[15]]).toEqual([255, 255, 0, 128]);
    expect([d[0], d[1], d[2]]).toEqual([1, 2, 3]); // 색은 바꾸지 않음
  });
});
