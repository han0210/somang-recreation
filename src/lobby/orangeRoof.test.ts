import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOARDING_DOOR_X, INITIAL_GROUND_Y, INITIAL_SCENE, PORTAL_RANGE, spawnX, TRANSIT_PORTAL_X, transitScene } from './geometry';
import {
  DOOR_RISE, DOOR_X, HUD, ORANGE_ROOF_FILES, ORANGE_ROOF_SIZES, orangeRoofHudMode, orangeRoofUrl, REF_TO_GAME, STATION_SIGN, STEPS, TRAIN_RAIL_Y, TRAIN_SRC, trainBox, WALK_Y,
} from './orangeRoof';

const pngSize = (url: string) => { const buf = readFileSync(`public${url}`); return [buf.readUInt32BE(16), buf.readUInt32BE(20)]; };

describe('주황색 지붕 소망역 배치 (1920 × 1080, ASSET_QA_REPORT)', () => {
  it('그림 파일 크기 = 보고서 표', () => {
    if (!existsSync(`public${orangeRoofUrl('background')}`)) return;
    for (const k of Object.keys(ORANGE_ROOF_FILES) as (keyof typeof ORANGE_ROOF_FILES)[]) expect([k, pngSize(orangeRoofUrl(k))]).toEqual([k, ORANGE_ROOF_SIZES[k]]);
  });
  it('열차: (1010, 587.51) 862 × 287.33, 바퀴 아래끝(원본 674행)이 레일 y 855', () => {
    const t = trainBox();
    expect(t.x).toBe(1010);
    expect(t.y).toBeCloseTo(587.51, 1);
    expect(t.w).toBe(862);
    expect(t.h).toBeCloseTo(287.33, 1);
    expect(t.y + TRAIN_SRC.wheelBottom * (t.h / TRAIN_SRC.h)).toBeCloseTo(TRAIN_RAIL_Y, 6);
  });
  it('계단 (1040.68, 796.14) 81 × 108: 열차 왼쪽 끝 객차 문 아래, 아래끝 ≈ 발 기준선 903', () => {
    const t = trainBox();
    expect(STEPS.x).toBeGreaterThan(t.x);
    expect(STEPS.x + STEPS.w).toBeLessThan(t.x + 150); // 왼쪽 끝 문
    expect(STEPS.y).toBeLessThan(TRAIN_RAIL_Y); // 객차 바닥 높이에서 시작
    expect(Math.abs(STEPS.y + STEPS.h - WALK_Y)).toBeLessThan(2);
    expect(DOOR_RISE).toBeGreaterThan(100);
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
