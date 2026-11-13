import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOARDING_DOOR_X, INITIAL_GROUND_Y, INITIAL_SCENE, PORTAL_RANGE, spawnX, TRANSIT_PORTAL_X, transitScene } from './geometry';
import {
  DOOR_RISE, DOOR_X, HUD, ORANGE_ROOF_FILES, ORANGE_ROOF_SIZES, orangeRoofHudMode, orangeRoofUrl, REF_TO_GAME, STATION_SIGN, STEPS, TRAIN_RAIL_Y, trainBox, WALK_Y, BOARDING_DOOR, DOOR_BOX,
} from './orangeRoof';

const pngSize = (url: string) => { const buf = readFileSync(`public${url}`); return [buf.readUInt32BE(16), buf.readUInt32BE(20)]; };

describe('주황색 지붕 소망역 배치 (1920 × 1080, ASSET_QA_REPORT)', () => {
  it('그림 파일 크기 = 보고서 표', () => {
    if (!existsSync(`public${orangeRoofUrl('background')}`)) return;
    for (const k of Object.keys(ORANGE_ROOF_FILES) as (keyof typeof ORANGE_ROOF_FILES)[]) expect([k, pngSize(orangeRoofUrl(k))]).toEqual([k, ORANGE_ROOF_SIZES[k]]);
  });
  it('열차(소망호 v2): 승인 로비의 표시 폭 862·정차 x 1010 그대로, 높이 262 × 862/1520, 바퀴(261행)가 레일 y 855', () => {
    const t = trainBox();
    expect(t.x).toBe(1010);
    expect(t.w).toBe(862);
    expect(t.h).toBeCloseTo((262 * 862) / 1520, 9);
    expect(t.y + 261 * t.scale).toBeCloseTo(TRAIN_RAIL_Y, 9);
    expect(t.x + t.w).toBeLessThanOrEqual(1920); // 화면 안
  });
  it('탑승 문 = 뒤 객차 문 (예전 탑승 줄 x ≈ 1081 근처), 계단 위 = 문턱, 아래 = 걷는 줄 903, 폭 = 열차 배율', () => {
    const t = trainBox();
    expect(BOARDING_DOOR).toBe('rear');
    expect(Math.abs(DOOR_X - 1081.18)).toBeLessThan(20); // 승인 로비의 탑승 줄과 거의 같은 자리
    expect(DOOR_X).toBeCloseTo(t.x + 102 * t.scale, 9); // 뒤 문 기준점
    expect(STEPS.y).toBeCloseTo(t.y + 187 * t.scale, 9); // 문턱
    expect(STEPS.y + STEPS.h).toBeCloseTo(WALK_Y, 9);
    expect(STEPS.w).toBeCloseTo(88 * t.scale, 9);
    expect(DOOR_RISE).toBeCloseTo(WALK_Y - STEPS.y, 9);
    expect(DOOR_BOX.x).toBeCloseTo(t.x + 68 * t.scale, 9);
    expect(DOOR_BOX.y + DOOR_BOX.h).toBeCloseTo(t.y + 197 * t.scale, 9);
    expect(STEPS.x).toBeGreaterThan(t.x);
  });
  it('UI: QR 가운데 (가로 중심 ≈ 960), 인원 오른쪽 위, 접속 방법 왼쪽 아래, 여정 오른쪽 아래 — 모두 화면 안, 서로 겹치지 않음', () => {
    expect(HUD.qr.x + HUD.qr.w / 2).toBeCloseTo(960, -1);
    expect(HUD.count.x).toBeGreaterThan(1500);
    expect(HUD.count.y).toBeLessThan(100);
    expect(HUD.connection.x).toBeLessThan(100);
    expect(HUD.connection.y).toBeGreaterThan(900);
    expect(HUD.journey.x).toBeGreaterThan(HUD.connection.x + HUD.connection.w);
    for (const box of Object.values(HUD)) {
      expect(box.x).toBeGreaterThanOrEqual(0); expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.w).toBeLessThanOrEqual(1920); expect(box.y + box.h).toBeLessThanOrEqual(1080);
    }
    expect(HUD.qr.w).toBeCloseTo(281 * 0.86, 6);
  });
  it('역명판 글자는 빈 판 안 (255–463 × 566–629)', () => {
    expect(STATION_SIGN.cx).toBeGreaterThan(255); expect(STATION_SIGN.cx).toBeLessThan(463);
    for (const l of [STATION_SIGN.ko, STATION_SIGN.en]) { expect(l.y).toBeGreaterThan(566); expect(l.y).toBeLessThan(629); }
  });
  it('QR을 보이면 대기 화면(QR·인원·안내), 숨기면 탑승 화면(탑승 안내·운영자 출발 대기)', () => {
    expect(orangeRoofHudMode(true)).toEqual({ qr: true, count: true, guides: true, boardingSign: false, operatorWait: false });
    expect(orangeRoofHudMode(false)).toEqual({ qr: false, count: false, guides: false, boardingSign: true, operatorWait: true });
  });
});

describe('처음 로비 탑승 목적지 = 객차 문 (게임 좌표)', () => {
  it('문 x = 계단 가운데 ÷ 2, 처음 장면의 입구가 문, 발 기준선 903 ÷ 2', () => {
    expect(BOARDING_DOOR_X).toBe(Math.round(DOOR_X * REF_TO_GAME));
    expect(INITIAL_SCENE.portalX).toBe(BOARDING_DOOR_X);
    expect(INITIAL_GROUND_Y).toBe(WALK_Y * REF_TO_GAME);
  });
  it('처음 나타나는 자리는 모두 문 범위 밖 (바로 탑승되지 않음)', () => {
    for (let seat = 0; seat < 20; seat++) expect(Math.abs(spawnX(seat) - BOARDING_DOOR_X)).toBeGreaterThan(PORTAL_RANGE);
  });
  it('단계 사이 로비 입구는 그대로 (오른쪽 입구)', () => {
    expect(transitScene(2, 'X').portalX).toBe(TRANSIT_PORTAL_X);
  });
});
