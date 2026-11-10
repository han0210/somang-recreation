/**
 * 로비 이동 동기화 부하·지연 모의 시험 (2026-11-06 단계 사이 로비 검토).
 * 실제 네트워크·기기가 아니라 가짜 시계와 지연을 넣은 순수 시뮬레이션이다 (실제 기기 검증은 리허설에서).
 * - 20명이 동시에 움직일 때 휴대폰 → 공개 화면 메시지 수 (Supabase Realtime 무료 플랜: 프로젝트 초당 100건)
 * - 늦게·중복·순서 바뀌어 도착한 메시지가 화면 위치를 되돌리지 않는지
 * - 공개 화면이 끊겼다가 다시 열리면 위치가 얼마 만에 복구되는지
 */
import { describe, expect, it } from 'vitest';
import { clampX } from './geometry';
import { createLobbyHub, createLobbyPlayer, HEARTBEAT_MS, MIN_SEND_MS, type MoveMessage } from './lobbySync';

/** 결정적 난수 (재현 가능) */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

interface Sim {
  sent: Array<{ at: number; m: MoveMessage }>;
  players: Array<ReturnType<typeof createLobbyPlayer>>;
  clock: { t: number };
}

/**
 * 20명이 duration 동안 무작위로 ◀ ▶를 누르고 뗀다. tick은 화면 프레임처럼 16ms마다.
 * @param pressEvery 한 사람이 조작을 바꾸는 평균 간격(ms)
 */
function simulate(durationMs: number, pressEvery: number, seed = 7): Sim {
  const clock = { t: 0 };
  const sent: Sim['sent'] = [];
  const r = rng(seed);
  const players = Array.from({ length: 20 }, (_, i) =>
    createLobbyPlayer({ pid: `p${i}`, startX: 60 + i * 22, send: (m) => sent.push({ at: clock.t, m }), now: () => clock.t, scene: 'transit-2' }));
  players.forEach((p) => p.announce());
  const next = players.map(() => r() * pressEvery);
  const held: Array<-1 | 0 | 1> = players.map(() => 0);
  for (clock.t = 0; clock.t <= durationMs; clock.t += 16) {
    players.forEach((p, i) => {
      if (clock.t >= next[i]!) {
        const roll = r();
        const want: -1 | 0 | 1 = roll < 0.45 ? 1 : roll < 0.65 ? -1 : 0;
        if (held[i] !== 0) p.release(held[i] as -1 | 1);
        if (want !== 0) p.press(want);
        held[i] = want;
        next[i] = clock.t + pressEvery * (0.5 + r());
      }
      p.tick();
    });
  }
  players.forEach((p) => p.stopAll());
  // 화면 프레임이 계속 돌면서 최소 간격 때문에 미뤄 둔 마지막 "멈춤" 메시지를 보낸다 (실제 화면과 같음)
  const stopAt = clock.t;
  for (; clock.t <= stopAt + 200; clock.t += 16) players.forEach((p) => p.tick());
  return { sent, players, clock };
}

describe('20명 동시 이동: 메시지 양 (모의)', () => {
  it('보통 조작(1초에 한 번쯤 방향 변경): 휴대폰 → 화면 합계가 무료 플랜 한도(초당 100)보다 충분히 낮다', () => {
    const { sent } = simulate(60_000, 1000);
    const perSecond = sent.length / 60;
    expect(perSecond).toBeLessThan(40);
  });
  it('연타(0.1초마다 방향 변경)해도 한 사람당 최소 간격(150ms)으로 묶여 초당 약 6.7건 이하', () => {
    const { sent } = simulate(30_000, 100);
    const byPlayer = new Map<string, number>();
    for (const s of sent) byPlayer.set(s.m.p, (byPlayer.get(s.m.p) ?? 0) + 1);
    for (const n of byPlayer.values()) expect(n / 30).toBeLessThanOrEqual(1000 / MIN_SEND_MS + 0.1);
    // 20명이 모두 연타하는 최악의 경우 합계 (보고용 수치): 한도 100을 넘을 수 있다
    const total = sent.length / 30;
    expect(total).toBeGreaterThan(100);
    expect(total).toBeLessThanOrEqual(20 * (1000 / MIN_SEND_MS) + 1);
  });
  it('가만히 있으면 3초마다 한 번(접속 유지 신호)만', () => {
    const { sent } = simulate(30_000, 10_000_000);
    expect(sent.length / 30).toBeLessThanOrEqual(20 / (HEARTBEAT_MS / 1000) + 1);
  });
});

describe('지연·중복·순서 바뀜 (모의)', () => {
  it('메시지가 50–400ms 늦게, 일부는 두 번, 순서가 섞여 도착해도: 멈춘 뒤 화면 위치 = 휴대폰 위치, 이동 중 오차는 지연 × 걷는 속도 정도', () => {
    const { sent, players, clock } = simulate(20_000, 700, 11);
    const r = rng(3);
    const deliveries = sent.flatMap((s) => {
      const once = { at: s.at + 50 + r() * 350, m: s.m };
      return r() < 0.2 ? [once, { at: s.at + 50 + r() * 350, m: s.m }] : [once];
    }).sort((a, b) => a.at - b.at);
    const hub = createLobbyHub();
    let worst = 0;
    const byId = new Map(players.map((p) => [p.pid, p]));
    for (const d of deliveries) {
      hub.receive(d.m, d.at);
    }
    const end = clock.t + 1000;
    for (const pos of hub.players(end, 'transit-2')) {
      worst = Math.max(worst, Math.abs(pos.x - byId.get(pos.id)!.x()));
    }
    expect(hub.players(end, 'transit-2')).toHaveLength(20);
    expect(worst).toBeLessThanOrEqual(0.1); // 모두 멈춘 뒤: 정확히 같은 자리 (반올림 0.1)
    // 순서가 바뀐 옛 메시지가 늦게 와도 무시 (같은 ts 중복 포함)
    const last = sent.filter((s) => s.m.p === 'p0').at(-1)!.m;
    hub.receive({ ...last, x: 0, d: 1, ts: last.ts - 1 }, end);
    hub.receive({ ...last, x: 0, d: 1 }, end);
    expect(hub.players(end, 'transit-2').find((p) => p.id === 'p0')!.x).toBeCloseTo(byId.get('p0')!.x(), 0);
  });
  it('위치는 항상 월드 안 (잘못된 값·월드 밖 값은 잘라 냄)', () => {
    const hub = createLobbyHub();
    hub.receive({ p: 'a', x: 99999, d: 1, ts: 1, s: 'transit-2' }, 0);
    hub.receive({ p: 'b', x: Number.NaN, d: 0, ts: 1, s: 'transit-2' }, 0);
    expect(hub.players(0, 'transit-2').map((x) => [x.id, x.x])).toEqual([['a', clampX(99999)]]);
  });
});

describe('공개 화면 재접속 (모의)', () => {
  it('화면을 새로 열면 비어 있다가, 휴대폰의 다음 신호(최대 3초) 안에 모두 복구된다', () => {
    const clock = { t: 0 };
    const hub = createLobbyHub(); // 새로 연 화면의 허브 (이전 위치 없음)
    const players = Array.from({ length: 20 }, (_, i) =>
      createLobbyPlayer({ pid: `p${i}`, startX: 100 + i * 20, send: (m) => hub.receive(m, clock.t), now: () => clock.t, scene: 'transit-2' }));
    clock.t = 10_000; // 각자 이미 한 번 보낸 뒤 화면이 새로 열렸다고 가정: 아직 아무도 안 보임
    expect(hub.players(clock.t, 'transit-2')).toHaveLength(0);
    for (; clock.t <= 10_000 + HEARTBEAT_MS; clock.t += 16) players.forEach((p) => p.tick());
    expect(hub.players(clock.t, 'transit-2')).toHaveLength(20);
  });
});
