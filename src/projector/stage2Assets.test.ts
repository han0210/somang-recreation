import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STAGE2_ASSETS } from './stage2Assets';

/**
 * STAGE 2 단상 그림 연결 검사 (2026-11-14, 뒷줄 단상 정리 v2 적용).
 * - 화면이 쓰는 경로(stage2Assets)와 시안 목록(layout.json)이 같아야 한다.
 * - 뒷줄은 정리본 v2, 앞줄은 원본. 크기는 모두 610 × 150 (기존 배치 그대로 쓰기 위해).
 * - 되돌리기용 원본 뒷줄 PNG가 남아 있어야 한다.
 */
const DIR = 'public/assets/stage2/approved-concept-v1/';
const PODIUMS = ['brothersRear', 'brothersFront', 'sistersRear', 'sistersFront'] as const;

/** PNG 머리(IHDR)에서 가로·세로를 읽는다 */
function pngSize(file: string): [number, number] {
  const b = readFileSync(file);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

describe('STAGE 2 단상 그림', () => {
  const layout = JSON.parse(readFileSync(`${DIR}layout.json`, 'utf8')) as { assets: Record<string, string> };

  it('뒷줄은 정리본 v2, 앞줄은 원본을 쓴다', () => {
    const A = STAGE2_ASSETS.approved;
    expect(A.brothersRear).toBe('/assets/stage2/approved-concept-v1/podium-brothers-rear-clean-v2.png');
    expect(A.sistersRear).toBe('/assets/stage2/approved-concept-v1/podium-sisters-rear-clean-v2.png');
    expect(A.brothersFront).toBe('/assets/stage2/approved-concept-v1/podium-brothers-front.png');
    expect(A.sistersFront).toBe('/assets/stage2/approved-concept-v1/podium-sisters-front.png');
  });

  it('layout.json 목록이 화면 경로와 같다', () => {
    for (const k of PODIUMS) expect(layout.assets[k]).toBe(STAGE2_ASSETS.approved[k]);
  });

  it('네 그림이 모두 있고 610 × 150이다', () => {
    for (const k of PODIUMS) {
      const file = `public${STAGE2_ASSETS.approved[k]}`;
      expect(existsSync(file)).toBe(true);
      expect(pngSize(file)).toEqual([610, 150]);
    }
  });

  it('되돌리기용 원본 뒷줄 그림이 남아 있다', () => {
    expect(existsSync(`${DIR}podium-brothers-rear.png`)).toBe(true);
    expect(existsSync(`${DIR}podium-sisters-rear.png`)).toBe(true);
  });
});
