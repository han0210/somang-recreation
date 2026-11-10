/**
 * ROOM 1 승인 콘셉트 배치 (2026-11-10): 설계 캔버스 → 화면 비율, 사진 맞춤, 바퀴 위치.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { conceptBox, fitPhotoBox, R1C, R1C_CARD, R1C_WHEEL_FACE, R1C_WHEELS, ROOM1_CONCEPT_ASSETS } from './stage3Room1Assets';

describe('fitPhotoBox (사진을 자르지 않고 사진 자리 가운데)', () => {
  const area = R1C.photoArea[2] / R1C.photoArea[3];
  it('사진 자리보다 좁은 사진(3:2 · 1.6 · 세로 사진)은 높이를 채우고 좌우 여백', () => {
    for (const r of [1356 / 904, 1.6, 3 / 4]) {
      const b = fitPhotoBox(r, area);
      expect(b.height).toBe(1);
      expect(b.top).toBe(0);
      expect(b.left).toBeCloseTo((1 - b.width) / 2, 10);
      expect((b.width * area) / b.height).toBeCloseTo(r, 10); // 화면에서 사진 비율 유지 → 가면 % 좌표가 사진과 맞음
    }
  });
  it('사진 자리보다 넓은 사진(3:1)은 가로를 채우고 위아래 여백', () => {
    const b = fitPhotoBox(3, area);
    expect(b.width).toBe(1);
    expect(b.left).toBe(0);
    expect((b.width * area) / b.height).toBeCloseTo(3, 10);
  });
  it('비율 정보가 이상하면 사진 자리 전체', () => {
    expect(fitPhotoBox(0, area)).toEqual({ left: 0, top: 0, width: 1, height: 1 });
  });
});

describe('설계 캔버스 배치 (layout.json · HANDOFF.md)', () => {
  it('액자 안쪽 투명 창 = 사진 자리 (액자 그림 측정 140–1275 × 250–739)', () => {
    const [fx, fy] = R1C.photographFrame;
    const [px, py, pw, ph] = R1C.photoArea;
    expect([px - fx, py - fy, px - fx + pw - 1, py - fy + ph - 1]).toEqual([92, 86, 1227, 575]);
  });
  it('가면 카드 5장은 320 간격, 화면 안', () => {
    expect(R1C_CARD.xs.map((x, i) => x - R1C_CARD.xs[0]! - i * 320)).toEqual([0, 0, 0, 0, 0]);
    expect(R1C_CARD.y + R1C_CARD.h).toBeLessThanOrEqual(1080);
  });
  it('비밀번호 바퀴 중심은 x 733·845·957·1069·1181, y 572 (HANDOFF)이고 팝업 안', () => {
    expect(R1C_WHEELS.xs.map((x) => x + R1C_WHEELS.w / 2)).toEqual([733, 845, 957, 1069, 1181]);
    expect(R1C_WHEELS.y + R1C_WHEELS.h / 2).toBe(572);
    const [x, y, , h] = R1C.passwordPopup;
    for (const wx of R1C_WHEELS.xs) {
      const b = conceptBox([wx, R1C_WHEELS.y, R1C_WHEELS.w, R1C_WHEELS.h], R1C.passwordPopup);
      expect(b.left).toBeGreaterThan(0);
      expect(b.left + b.width).toBeLessThan(1);
    }
    expect(y + h).toBeLessThan(R1C_CARD.y); // 팝업이 가면 카드를 가리지 않음
    expect(x).toBeGreaterThan(0);
  });
  it('바퀴 숫자 덮개는 바퀴 가운데 (가로 중심 = 바퀴 중심, 새겨진 0의 줄무늬 x 34–64 · y 47–92를 덮음)', () => {
    const f = R1C_WHEEL_FACE;
    expect(f.x + f.w / 2).toBe(R1C_WHEELS.w / 2);
    expect(f.x).toBeLessThanOrEqual(34);
    expect(f.x + f.w).toBeGreaterThanOrEqual(65);
    expect(f.y).toBeLessThanOrEqual(47);
    expect(f.y + f.h).toBeGreaterThanOrEqual(93);
  });
  it('쓰는 그림 21장이 모두 있고 layout.json 크기와 같다', () => {
    const files = [
      ROOM1_CONCEPT_ASSETS.roomBackground, ROOM1_CONCEPT_ASSETS.lantern, ROOM1_CONCEPT_ASSETS.titlePlate, ROOM1_CONCEPT_ASSETS.progressPlate,
      ROOM1_CONCEPT_ASSETS.photographFrame, ROOM1_CONCEPT_ASSETS.photoPlaceholder, ROOM1_CONCEPT_ASSETS.rankingPanel, ROOM1_CONCEPT_ASSETS.hintPanel,
      ROOM1_CONCEPT_ASSETS.maskCard, ROOM1_CONCEPT_ASSETS.maskIcon, ROOM1_CONCEPT_ASSETS.confirmedIcon, ROOM1_CONCEPT_ASSETS.hintLocked,
      ...ROOM1_CONCEPT_ASSETS.crowns, ROOM1_CONCEPT_ASSETS.passwordPopup, ...ROOM1_CONCEPT_ASSETS.passwordWheels,
    ];
    expect(new Set(files).size).toBe(21);
    const layout = JSON.parse(readFileSync('public/assets/stage3/room1/approved-concept-v1/layout.json', 'utf8')) as { assets: Record<string, { size: [number, number] }> };
    for (const f of files) {
      expect(existsSync(`public${f}`), f).toBe(true);
      const png = readFileSync(`public${f}`);
      const size = [png.readUInt32BE(16), png.readUInt32BE(20)];
      const key = f.split('/').pop()!.replace('.png', '');
      expect(size, key).toEqual(layout.assets[key]!.size);
    }
  });
});
