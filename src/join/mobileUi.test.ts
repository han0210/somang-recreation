import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DOOR_BOX, DOOR_X, REF_TO_ART, REF_TO_GAME } from '../lobby/orangeRoof';
import { PHONE_VIEW_H } from '../lobby/lobbyRenderer';
import { INITIAL_SCENE, transitScene, endingScene } from '../lobby/geometry';
import {
  BOARDING_MARKER_TIP, boardingMarkerBox, lobbyEnterLabel, MOBILE_UI_FILES, MOBILE_UI_FRAME_PAD, MOBILE_UI_SIZES, mobileUiUrl,
} from './mobileUi';

/** PNG 머리(IHDR)에서 가로·세로 */
function pngSize(file: string): [number, number] {
  const b = readFileSync(file);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

describe('휴대폰 UI 승인 그림 (mobile-approved-v1)', () => {
  it('15장 모두 있고 크기가 QA 표와 같다', () => {
    const keys = Object.keys(MOBILE_UI_FILES) as (keyof typeof MOBILE_UI_FILES)[];
    expect(keys).toHaveLength(15);
    for (const k of keys) {
      const file = `public${mobileUiUrl(k)}`;
      expect(existsSync(file), file).toBe(true);
      expect(pngSize(file), k).toEqual(MOBILE_UI_SIZES[k]);
    }
  });
  it('보이는 틀은 (3, 3)에서 시작: 네 변 바깥 3px은 완전 투명', () => {
    expect(MOBILE_UI_FRAME_PAD).toBe(3);
  });
});

describe('탑승 문 표시 (휴대폰 처음 로비)', () => {
  it('화살표 끝이 탑승 문 가운데 바로 위를 가리킨다', () => {
    const m = boardingMarkerBox();
    const tipX = m.x + BOARDING_MARKER_TIP[0] * m.k;
    const tipY = m.y + BOARDING_MARKER_TIP[1] * m.k;
    expect(Math.abs(tipX - DOOR_X * REF_TO_ART)).toBeLessThan(1);
    expect(tipY).toBeLessThanOrEqual(DOOR_BOX.y * REF_TO_ART);
    expect(DOOR_BOX.y * REF_TO_ART - tipY).toBeLessThan(12);
  });
  it('844 × 390 휴대폰에서 원본 크기(그림 1픽셀 ≈ 화면 1px)로 보인다', () => {
    const m = boardingMarkerBox();
    const cssPerArt = (REF_TO_GAME / REF_TO_ART) * (390 / PHONE_VIEW_H);
    expect(m.k * cssPerArt).toBeCloseTo(1, 5);
  });
});

describe('탑승 버튼 글자', () => {
  it('처음 로비: 문 앞이면 「소망호 탑승하기」, 아니면 「탑승하기」, 요청 중이면 「탑승 중…」', () => {
    expect(lobbyEnterLabel(INITIAL_SCENE, false, false)).toBe('탑승하기');
    expect(lobbyEnterLabel(INITIAL_SCENE, true, false)).toBe('소망호 탑승하기');
    expect(lobbyEnterLabel(INITIAL_SCENE, true, true)).toBe('탑승 중…');
  });
  it('예전 단계 사이 로비는 그대로 「입장하기」 / 「입장 중…」', () => {
    const t = transitScene(2, 'SPEED QUIZ');
    expect(lobbyEnterLabel(t, true, false)).toBe('입장하기');
    expect(lobbyEnterLabel(t, false, true)).toBe('입장 중…');
  });
  it('엔딩 광장에는 버튼이 없다 (null)', () => {
    expect(lobbyEnterLabel(endingScene(null), true, false)).toBeNull();
  });
});

describe('탑승 문 표시 글자', () => {
  it('글자는 틀 몸통 가운데, 글자 크기는 13px 상당', async () => {
    const { boardingMarker, BOARDING_MARKER_TEXT_AT } = await import('./mobileUi');
    const m = boardingMarker({} as CanvasImageSource);
    const b = boardingMarkerBox();
    expect(m.text).toBe('소망호 탑승');
    expect(m.textX).toBeCloseTo(b.x + BOARDING_MARKER_TEXT_AT[0] * b.k, 5);
    expect(m.textY).toBeCloseTo(b.y + BOARDING_MARKER_TEXT_AT[1] * b.k, 5);
    expect(m.textSize).toBe(Math.round(13 * b.k));
  });
});
