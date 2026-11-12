import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { testHeadSpriteFor } from '../../data/lobbyTestCast';
import { officialParticipants } from '../../data/officialRoster';
import { decodePng } from './pngDecode.testutil';
import { headPlacement, headSheetInfo, headSpriteFor, isSafeHeadSpritePath } from './headSprites';

const PATH = '/assets/characters/test/kim-ha-seon-head-v01-80x59x2.png';
const PROJECT = 'design-references/characters/animations/kim-ha-seon/heads/kim-ha-seon-head-v01-80x59x2.png';

describe('머리만 교체 테스트 (기존 몸 + 승인 머리)', () => {
  it('안전한 경로만, 브라우저가 아니면 null(기존 머리 유지)', () => {
    expect(isSafeHeadSpritePath(PATH)).toBe(true);
    expect(isSafeHeadSpritePath('https://x.example/h.png')).toBe(false);
    expect(headSpriteFor(PATH)).toBeNull();
  });
  it('시트는 2프레임 (눈 뜸·깜빡임)', () => {
    expect(headSheetInfo(160, 59)).toEqual({ frameWidth: 80, frameHeight: 59 });
    expect(() => headSheetInfo(161, 59)).toThrow();
  });
  it('턱을 몸통 윗줄에 맞추고, 몸이 들썩이면 같이 올라가며, 깜빡임 프레임은 둘째 칸', () => {
    const head = { frameWidth: 80, frameHeight: 59 };
    const still = headPlacement(head, 0, 2, 27, 0);
    expect(still).toEqual({ sx: 0, dx: -40, dy: 56 - 59, dw: 80, dh: 59 });
    expect(headPlacement(head, 2, 2, 27, 1).dy).toBe(still.dy - 2);
    expect(headPlacement(head, 1, 2, 27, 0).sx).toBe(80);
    const small = headPlacement(head, 0, 1, 27, 0); // 입장 연출로 반 크기
    expect([small.dw, small.dh]).toEqual([40, 29.5]);
  });
  it('파일: 160×59 투명 PNG, 프로젝트 파생본과 같은 바이트, 가장자리에 잘린 곳 없음', () => {
    const file = `public${PATH}`;
    if (existsSync(PROJECT)) expect(readFileSync(file).equals(readFileSync(PROJECT))).toBe(true);
    const png = decodePng(file);
    expect([png.width, png.height]).toEqual([160, 59]);
    for (const f of [0, 1]) for (let y = 0; y < 59; y++) {
      expect(png.rgba[(y * 160 + f * 80) * 4 + 3]).toBe(0);
      expect(png.rgba[(y * 160 + f * 80 + 79) * 4 + 3]).toBe(0);
    }
  });
  it('공식 명단에는 머리 PNG가 붙지 않는다 (테스트 미리보기 전용)', () => {
    expect(testHeadSpriteFor('김하선')).toBe(PATH);
    expect(officialParticipants().some((p) => 'headSprite' in p.avatar)).toBe(false);
  });
});
