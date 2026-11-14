import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOARDING_DOOR_X, INITIAL_GROUND_Y, INITIAL_SCENE, PORTAL_RANGE, spawnX, TRANSIT_PORTAL_X, transitScene } from './geometry';
import {
  DOOR_RISE, DOOR_X, FRAME_PAD, JOURNEY_ROUTE, lobbyQrMode, ORANGE_ROOF_FILES, ORANGE_ROOF_SIZES, orangeRoofUrl, QR_DIM_ALPHA, QR2_FILES, QR2_SIZES, QR2_VISIBLE, type Qr2Frame, qr2Box, qr2Url, REF_TO_GAME, STATION_SIGN, STEPS, TRAIN_RAIL_Y, trainBox, WALK_Y, BOARDING_DOOR, DOOR_BOX,
} from './orangeRoof';
import { SOMANG_EXPRESS_SCALE } from '../art/somangExpressV2';

const pngSize = (url: string) => { const buf = readFileSync(`public${url}`); return [buf.readUInt32BE(16), buf.readUInt32BE(20)]; };

describe('주황색 지붕 소망역 배치 (1920 × 1080, ASSET_QA_REPORT)', () => {
  it('그림 파일 크기 = 보고서 표', () => {
    if (!existsSync(`public${orangeRoofUrl('background')}`)) return;
    for (const k of Object.keys(ORANGE_ROOF_FILES) as (keyof typeof ORANGE_ROOF_FILES)[]) expect([k, pngSize(orangeRoofUrl(k))]).toEqual([k, ORANGE_ROOF_SIZES[k]]);
  });
  it('열차(소망호 v2, 2026-11-13 배율 승인): 공통 배율 0.68, 바퀴(261행)가 앞쪽 레일 윗면 y 851, 앞부분까지 화면 안, 역명판을 가리지 않음', () => {
    const t = trainBox();
    expect(t.scale).toBe(SOMANG_EXPRESS_SCALE);
    expect(SOMANG_EXPRESS_SCALE).toBe(0.68);
    expect(t.w).toBeCloseTo(1680 * 0.68, 9);
    expect(t.h).toBeCloseTo(262 * 0.68, 9);
    expect(TRAIN_RAIL_Y).toBe(851); // station-background.png 실측: 앞쪽 레일 윗면 850–851 (뒤쪽 레일 823)
    expect(t.y + 261 * t.scale).toBeCloseTo(TRAIN_RAIL_Y, 9);
    expect(t.x + t.w).toBeLessThanOrEqual(1910); // 기관차 앞부분까지 화면 안
    expect(t.y).toBeGreaterThan(629); // 역명판(y 566–629) 아래
  });
  it('탑승 문 = 뒤 객차 문 (가운데 x 830), 계단 위 = 문턱, 아래 = 걷는 줄 903, 폭 = 열차 배율', () => {
    const t = trainBox();
    expect(BOARDING_DOOR).toBe('rear');
    expect(DOOR_X).toBeCloseTo(830, 9); // 2026-11-13 배율 승인: 문 가운데 x 830 (게임 415, 처음 나타나는 자리 밖)
    expect(DOOR_X).toBeCloseTo(t.x + 102 * t.scale, 9); // 뒤 문 기준점
    expect(STEPS.y).toBeCloseTo(t.y + 187 * t.scale, 9); // 문턱
    expect(STEPS.y + STEPS.h).toBeCloseTo(WALK_Y, 9);
    expect(STEPS.w).toBeCloseTo(88 * t.scale, 9);
    expect(DOOR_RISE).toBeCloseTo(WALK_Y - STEPS.y, 9);
    expect(DOOR_BOX.x).toBeCloseTo(t.x + 68 * t.scale, 9);
    expect(DOOR_BOX.y + DOOR_BOX.h).toBeCloseTo(t.y + 197 * t.scale, 9);
    expect(STEPS.x).toBeGreaterThan(t.x);
  });
  it('「소망호 탑승하기」 판은 탑승 문을 따라간다 (문 가운데·문 윗변과의 간격은 승인 QR 시안 그대로)', () => {
    const [bx, by] = QR2_VISIBLE.boarding;
    expect(bx - DOOR_X).toBeCloseTo(950.68 - 1062.3418367346939, 6);
    expect(by - DOOR_BOX.y).toBeCloseTo(530.51 - 751.8935714285714, 6);
    expect(by).toBeGreaterThan(0);
  });
  it('QR 화면 Spring Frame v2: PNG 크기 = QA 표, 캔버스 = 보이는 틀 − (4, 4), 보이는 틀 900 × 630 · 980 × 117 근처', () => {
    if (existsSync(`public${qr2Url('info')}`)) for (const k of Object.keys(QR2_FILES) as Qr2Frame[]) expect([k, pngSize(qr2Url(k))]).toEqual([k, QR2_SIZES[k]]);
    for (const k of Object.keys(QR2_FILES) as Qr2Frame[]) {
      const bx = qr2Box(k);
      expect([k, bx.x + FRAME_PAD, bx.y + FRAME_PAD]).toEqual([k, ...QR2_VISIBLE[k]]);
      expect(bx.x + bx.w).toBeLessThanOrEqual(1920); expect(bx.y + bx.h).toBeLessThanOrEqual(1080);
    }
    const vis = (k: Qr2Frame) => ({ w: QR2_SIZES[k][0] - 2 * FRAME_PAD - 8, h: QR2_SIZES[k][1] - 2 * FRAME_PAD - 8 }); // 그림자 4px 제외 본체
    expect(Math.abs(vis('info').w - 900)).toBeLessThanOrEqual(5); expect(Math.abs(vis('info').h - 630)).toBeLessThanOrEqual(5);
    expect(Math.abs(vis('journey').w - 980)).toBeLessThanOrEqual(5); expect(Math.abs(vis('journey').h - 117)).toBeLessThanOrEqual(5);
  });
  it('배치: 안내 틀·여정 틀·제목은 가로 가운데, 인원은 오른쪽 위, 여정 틀 아래 글자 여유(화면 아래까지 30px 이상), 안내 틀과 여정 틀 겹치지 않음', () => {
    const cx = (k: Qr2Frame) => qr2Box(k).x + qr2Box(k).w / 2;
    for (const k of ['info', 'journey', 'title'] as const) expect(Math.abs(cx(k) - 960)).toBeLessThanOrEqual(10);
    expect(qr2Box('count').x).toBeGreaterThan(1500); expect(qr2Box('count').y).toBeLessThan(100);
    expect(qr2Box('title').y).toBeLessThan(100);
    expect(1080 - (qr2Box('journey').y + qr2Box('journey').h)).toBeGreaterThanOrEqual(30);
    expect(qr2Box('info').y + qr2Box('info').h).toBeLessThanOrEqual(qr2Box('journey').y);
    // 여정 노선 (2026-11-14): 승인 스테이지 이름 표(stageNames)를 따른다 — 정류장마다 번호 + 이름 2줄
    expect(JOURNEY_ROUTE.origin).toBe('소망역');
    expect(JOURNEY_ROUTE.stops).toEqual([
      { label: 'STAGE 1', title: 'CROSSWORD' },
      { label: 'STAGE 2', title: 'SPEED QUIZ' },
      { label: 'FINAL STAGE', title: 'ESCAPE ROOM' },
    ]);
    // 예전 이야기 이름은 노선에 나오지 않는다
    const shown = JSON.stringify(JOURNEY_ROUTE);
    for (const old of ['기도의 숲', '기억의 도서관', '사라진 종착역']) expect(shown).not.toContain(old);
    expect(QR_DIM_ALPHA).toBeGreaterThan(0); expect(QR_DIM_ALPHA).toBeLessThan(0.6);
  });
  it('역명판 글자는 빈 판 안 (255–463 × 566–629)', () => {
    expect(STATION_SIGN.cx).toBeGreaterThan(255); expect(STATION_SIGN.cx).toBeLessThan(463);
    for (const l of [STATION_SIGN.ko, STATION_SIGN.en]) { expect(l.y).toBeGreaterThan(566); expect(l.y).toBeLessThan(629); }
  });
  it('QR ON = 어둡게 + 안내 틀 + 여정 틀 + 인원 / QR OFF = 위 가운데 제목 + 탑승 안내 + 인원 (인원은 두 화면 같은 자리)', () => {
    expect(lobbyQrMode(true)).toEqual({ dim: true, info: true, journey: true, title: false, count: true, boardingSign: false });
    expect(lobbyQrMode(false)).toEqual({ dim: false, info: false, journey: false, title: true, count: true, boardingSign: true });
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
