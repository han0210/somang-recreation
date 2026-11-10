import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PORTAL_ENTER_RANGE, PORTAL_X } from '../lobby/geometry';
import { isSafeIdleSpritePath } from '../lobby/assets/idleSprites';
import { lobbyTestCast, testIdleSpriteFor } from './lobbyTestCast';
import { officialParticipants } from './officialRoster';

describe('로비 테스트 출연자 (유영훈·반예선)', () => {
  it('정확히 두 명, 공식 ID·이름 그대로', () => {
    const cast = lobbyTestCast();
    expect(cast.map((p) => [p.id, p.name])).toEqual([['b01', '유영훈'], ['s03', '반예선']]);
  });
  it('유영훈은 포털 왼쪽, 반예선은 오른쪽, 포털 입구·가운데 길은 비운다', () => {
    const [yoo, ban] = lobbyTestCast();
    expect(yoo!.lobbyX).toBeLessThan(PORTAL_X - PORTAL_ENTER_RANGE);
    expect(ban!.lobbyX).toBeGreaterThan(PORTAL_X + PORTAL_ENTER_RANGE);
  });
  it('승인된 Idle PNG 복사본을 쓰고, 파일이 원본과 같은 바이트다', () => {
    const originals: Record<string, string> = { 유영훈: '유영훈-idle-v1-64x64.png', 반예선: '반예선-idle-v1-64x64.png' };
    for (const p of lobbyTestCast()) {
      const path = p.avatar.idleSprite!;
      expect(isSafeIdleSpritePath(path)).toBe(true);
      const copy = `public${path}`;
      expect(existsSync(copy)).toBe(true);
      const original = `design-references/characters/revisions/${originals[p.name]}`;
      if (existsSync(original)) expect(readFileSync(copy).equals(readFileSync(original))).toBe(true);
    }
  });
  it('이름은 NFC로 맞춘다 (NFD로 들어와도 같은 사람)', () => {
    const nfd = '유영훈'.normalize('NFD');
    expect(nfd).not.toBe('유영훈');
    expect(testIdleSpriteFor(nfd)).toBe(testIdleSpriteFor('유영훈'));
    expect(testIdleSpriteFor('김민준')).toBeNull();
  });
  it('운영(공식) 명단 데이터에는 Idle PNG가 붙지 않는다 (기존 캐릭터 유지)', () => {
    expect(officialParticipants().some((p) => p.avatar.idleSprite)).toBe(false);
  });
});
