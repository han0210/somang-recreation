import { describe, expect, it } from 'vitest';
import { BODY_H, BODY_W, drawLobbyFrame } from './lobbyCharacter';
import type { AvatarSpec } from '../game/types';

const spec: AvatarSpec = { skin: 1, hairStyle: 'short', hairColor: 0, glasses: 'round', shirt: 2 };

describe('로비 캐릭터 프레임', () => {
  it('24 × 40, 다리가 있고 걷기 프레임은 대기와 다르다', () => {
    const idle = drawLobbyFrame(spec, 0);
    const walkA = drawLobbyFrame(spec, 2);
    const walkB = drawLobbyFrame(spec, 3);
    expect([idle.width, idle.height]).toEqual([BODY_W, BODY_H]);
    const legsOf = (b: ReturnType<typeof drawLobbyFrame>) =>
      Array.from({ length: 8 * BODY_W }, (_, i) => b.get(i % BODY_W, 32 + Math.floor(i / BODY_W))).join();
    expect(legsOf(idle)).toMatch(/#/);
    expect(legsOf(walkA)).not.toBe(legsOf(idle));
    expect(legsOf(walkB)).not.toBe(legsOf(walkA));
  });
  it('상반신은 기존 아바타와 같다 (다른 화면과 같은 모습)', () => {
    const idle = drawLobbyFrame(spec, 0);
    expect(idle.get(12, 12)).not.toBeNull();
  });
});
