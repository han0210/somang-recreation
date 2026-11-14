import { describe, expect, it } from 'vitest';
import { BOARDING_DOOR_X as PORTAL_X, endingScene, groundYOf, sceneSpawnX } from '../lobby/geometry';
import { createLobbyHub, STALE_MS } from '../lobby/lobbySync';
import { K } from '../lobby/assets/lobbyArt';
import { ENDING_BACKGROUND_SIZE, BANNER_BOX } from '../lobby/endingArt';
import { backingScale, CHAR_SCALE } from '../lobby/lobbyRenderer';
import { IDLE_SPRITE_SIZE } from '../lobby/assets/idleSprites';
import type { PublicParticipant } from '../game/publicView';
import { detectEntries, endingActors } from './ProjectorLobby';

const avatar = { skin: 0, hairStyle: 'short', hairColor: 0, glasses: 'none', shirt: 0 } as const;
const view = (boarded: string[]) => ({
  participants: ['p1', 'p2', 'p3'].map((id) => ({ id, name: id, avatar, boarded: boarded.includes(id) })),
}) as never;

describe('프로젝터 입장 연출 감지', () => {
  it('새로 입장한 사람만, 로비에 있던 위치에서 시작', () => {
    const r = detectEntries(new Set(['p1']), view(['p1', 'p2']), new Map([['p2', 300]]), 5);
    expect(r.started).toEqual([expect.objectContaining({ id: 'p2', fromX: 300, startedAt: 5 })]);
    expect([...r.boarded]).toEqual(['p1', 'p2']);
  });
  it('여러 명이 동시에 입장해도 각각 연출', () => {
    const r = detectEntries(new Set(), view(['p1', 'p2', 'p3']), new Map(), 1);
    expect(r.started.map((e) => e.id)).toEqual(['p1', 'p2', 'p3']);
    expect(r.started.every((e) => e.fromX === PORTAL_X)).toBe(true);
  });
  it('입장 취소(UNBOARD) 후 재입장도 다시 연출', () => {
    const afterUndo = detectEntries(new Set(['p1']), view([]), new Map(), 1);
    const again = detectEntries(afterUndo.boarded, view(['p1']), new Map(), 2);
    expect(again.started.map((e) => e.id)).toEqual(['p1']);
  });
});

describe('프로젝터 엔딩 광장 캐릭터', () => {
  const scene = endingScene();
  const roster = (count: number): PublicParticipant[] => Array.from({ length: count }, (_, seat) => ({
    id: `fixture-${seat}`, name: `검수${seat}`, seat, boarded: true, group: null,
    avatar: { ...avatar, idleSprite: `/assets/characters/fixture-${seat}.png` },
    points: 0, rank: null, correctThisQuestion: false, enteredNext: false,
  }));

  it.each([0, 1, 10, 20])('위치 메시지 없이도 참가자 %i명의 이름·캐릭터를 기존 시작 위치에 표시', (count) => {
    const participants = roster(count);
    const actors = endingActors(scene, participants, [], new Set());
    expect(actors).toEqual(participants.map(({ id, name, avatar, seat }) => ({
      id, name, avatar, x: sceneSpawnX(scene, seat), dir: 0,
    })));
    expect(new Set(actors.map((a) => a.x)).size).toBe(count);
  });

  it.each([[1920, 1080], [1366, 768], [1280, 720]])('프로젝터 %i×%i에서 시작 위치와 발 기준선이 화면 안에 있다', (width, height) => {
    const base = ENDING_BACKGROUND_SIZE;
    const viewport = backingScale(Math.min(width, height * 16 / 9), height, 1, base.width, base.height);
    const feet = Math.round((groundYOf(scene) * K + 2) * viewport.s);
    const spriteSize = IDLE_SPRITE_SIZE * CHAR_SCALE * viewport.s;
    expect(feet / viewport.h).toBeGreaterThanOrEqual(0.76);
    expect(feet / viewport.h).toBeLessThanOrEqual(0.79);
    expect(feet - spriteSize).toBeGreaterThan((BANNER_BOX.y + BANNER_BOX.h) * viewport.s);
    for (const { x } of endingActors(scene, roster(20), [], new Set())) {
      const center = x * K * viewport.s;
      expect(center - spriteSize / 2).toBeGreaterThan(0);
      expect(center + spriteSize / 2).toBeLessThan(viewport.w);
    }
  });

  it('광장 위치만 적용하고 공개 명단 밖의 위치와 미탑승 참가자를 제외하며 이탈·재접속을 따른다', () => {
    const [p, other] = roster(2) as [PublicParticipant, PublicParticipant];
    const participants = [p, { ...other, boarded: false }];
    const hub = createLobbyHub();
    const seen = new Set<string>();
    const draw = (now: number) => endingActors(scene, participants, hub.players(now), seen);
    hub.receive({ p: p.id, x: 900, d: 0, ts: 1 }, 0);
    hub.receive({ p: other.id, x: 320, d: 0, ts: 1, s: scene.key }, 0);
    hub.receive({ p: 'observer', x: 300, d: 0, ts: 1, s: scene.key }, 0);
    expect(draw(0)).toMatchObject([{ id: p.id, x: sceneSpawnX(scene, p.seat), dir: 0 }]);
    hub.receive({ p: p.id, x: 400, d: 1, ts: 2, s: scene.key }, 1);
    expect(draw(1)).toMatchObject([{ id: p.id, x: 400, dir: 1 }]);
    expect(draw(STALE_MS + 2)).toEqual([]);
    hub.receive({ p: p.id, x: 600, d: 0, ts: 3, s: scene.key }, STALE_MS + 3);
    expect(draw(STALE_MS + 3)).toMatchObject([{ id: p.id, x: 600, dir: 0 }]);
  });
});
