/**
 * 엔딩 광장 장면 (2026-11-09): 기존 로비 이동·동기화를 그대로 쓰고 장면 키만 'ending'.
 * 실제 기기·네트워크가 아니라 순수 함수·모의 시계로 검사한다.
 */
import { describe, expect, it } from 'vitest';
import { enteredIn } from '../projector/ProjectorLobby';
import { stillInScene } from '../join/PhoneLobby';
import { photoPhase } from '../shared/photoPhase';
import { endingScene, MAX_X, MIN_X, sceneSpawnX } from './geometry';
import { createLobbyHub, createLobbyMirror, createLobbyPlayer, type MoveMessage } from './lobbySync';

describe('엔딩 광장 장면', () => {
  const scene = endingScene({ title: 't', message: 'm', call: 'c' });
  it('입구 없음, 20명 시작 위치가 모두 화면 안이고 서로 다름', () => {
    expect(scene.kind).toBe('ending');
    const xs = Array.from({ length: 20 }, (_, seat) => sceneSpawnX(scene, seat));
    for (const x of xs) expect(x >= MIN_X && x <= MAX_X).toBe(true);
    expect(new Set(xs).size).toBe(20);
  });
  it('참가자는 모두 광장에 남는다 (입장으로 사라지지 않음), 참가 전 사람은 그리지 않음', () => {
    expect(enteredIn(scene)({ boarded: true, enteredNext: true } as never)).toBe(false);
    expect(stillInScene(scene, { boarded: true })).toBe(true);
    expect(stillInScene(scene, { boarded: false })).toBe(false);
  });
  it('20명 이동 동기화: 장면 키 ending으로 다른 장면 위치와 섞이지 않고, 화면 밖으로 나가지 않음', () => {
    const clock = { t: 0 };
    const hub = createLobbyHub();
    const players = Array.from({ length: 20 }, (_, i) => createLobbyPlayer({
      pid: `p${i}`, startX: sceneSpawnX(scene, i), now: () => clock.t, scene: scene.key, send: (m: MoveMessage) => hub.receive(m, clock.t),
    }));
    players.forEach((p) => p.announce());
    players.forEach((p, i) => p.press(i % 2 ? 1 : -1));
    for (; clock.t <= 20_000; clock.t += 16) players.forEach((p) => p.tick()); // 20초 동안 끝까지 걸어도
    players.forEach((p) => p.stopAll());
    for (let k = 0; k < 20; k++, clock.t += 16) players.forEach((p) => p.tick());
    hub.receive({ p: 'old', x: 100, d: 0, ts: 1, s: 'transit-3' }, clock.t); // 다른 장면
    const pos = hub.players(clock.t, scene.key);
    expect(pos).toHaveLength(20);
    for (const p of pos) expect(p.x >= MIN_X && p.x <= MAX_X).toBe(true);
    // 휴대폰 미러도 같은 위치 (스냅샷)
    const mirror = createLobbyMirror('p0');
    mirror.apply(hub.snapshot(clock.t), clock.t);
    expect(mirror.players(clock.t, scene.key)).toHaveLength(19);
    expect(mirror.players(clock.t, 'transit-3')).toHaveLength(1);
  });
});

describe('단체 사진 단계', () => {
  it('없음 → 자유, 카운트다운 남은 초(올림), 끝나면 멈춤 (재개 전까지)', () => {
    expect(photoPhase(null, 0)).toEqual({ kind: 'free' });
    const photo = { startedAt: 10_000, countdownMs: 5000 };
    expect(photoPhase(photo, 10_000)).toEqual({ kind: 'countdown', secondsLeft: 5 });
    expect(photoPhase(photo, 14_100)).toEqual({ kind: 'countdown', secondsLeft: 1 });
    expect(photoPhase(photo, 15_000)).toEqual({ kind: 'frozen' });
    expect(photoPhase(photo, 99_000)).toEqual({ kind: 'frozen' });
  });
});
