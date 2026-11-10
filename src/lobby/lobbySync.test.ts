/**
 * 로비 이동 동기화 모델 테스트 (네트워크 없이 시간만 흉내).
 * 휴대폰(createLobbyPlayer) → 공개 화면 허브(createLobbyHub) → 스냅샷 → 다른 휴대폰(createLobbyMirror)
 */
import { describe, expect, it } from 'vitest';
import { MAX_X, MIN_X, PORTAL_X, WALK_SPEED } from './geometry';
import { createLobbyHub, createLobbyMirror, createLobbyPlayer, HEARTBEAT_MS, type MoveMessage, positionAt, STALE_MS } from './lobbySync';

function phone(pid = 'p1', startX = 100) {
  const sent: MoveMessage[] = [];
  let clock = 1_000;
  const player = createLobbyPlayer({ pid, startX, send: (m) => sent.push(m), now: () => clock });
  return { player, sent, advance: (ms: number) => { clock += ms; player.tick(); }, at: () => clock };
}

describe('위치 계산 (dead reckoning)', () => {
  it('방향 × 속도 × 시간, 화면 밖으로 나가지 않음', () => {
    expect(positionAt({ x: 100, dir: 1, at: 0 }, 1000)).toBe(100 + WALK_SPEED);
    expect(positionAt({ x: 100, dir: -1, at: 0 }, 60_000)).toBe(MIN_X);
    expect(positionAt({ x: 100, dir: 1, at: 0 }, 60_000)).toBe(MAX_X);
    expect(positionAt({ x: 100, dir: 0, at: 0 }, 5000)).toBe(100);
  });
});

describe('휴대폰 조작 (누르고 있는 동안 이동, 떼면 정지)', () => {
  it('누르고 있으면 계속 이동, 떼면 그 자리에서 멈춤', () => {
    const t = phone();
    t.player.press(1);
    t.advance(500);
    expect(t.player.x()).toBeCloseTo(100 + WALK_SPEED / 2);
    t.player.release(1);
    t.advance(1000);
    expect(t.player.x()).toBeCloseTo(100 + WALK_SPEED / 2);
    expect(t.player.dir()).toBe(0);
  });
  it('양쪽을 겹쳐 누르면 나중에 누른 방향, 하나를 떼면 남은 방향', () => {
    const t = phone();
    t.player.press(1);
    t.player.press(-1);
    expect(t.player.dir()).toBe(-1);
    t.player.release(-1);
    expect(t.player.dir()).toBe(1);
  });
  it('터치 취소·화면 이탈(stopAll)은 즉시 정지', () => {
    const t = phone();
    t.player.press(1);
    t.advance(200);
    t.player.stopAll();
    const x = t.player.x();
    t.advance(1000);
    expect(t.player.x()).toBe(x);
  });
  it('방향이 바뀔 때만 보내고, 가만히 있으면 하트비트만', () => {
    const t = phone();
    t.player.announce();
    expect(t.sent).toHaveLength(1);
    t.advance(HEARTBEAT_MS - 100);
    expect(t.sent).toHaveLength(1);
    t.advance(200);
    expect(t.sent).toHaveLength(2);
    t.player.press(1);
    t.advance(300);
    t.player.release(1);
    t.advance(300);
    expect(t.sent.map((m) => m.d)).toEqual([0, 0, 1, 0]);
  });
  it('연타는 묶어서 보낸다 (최소 간격) — 마지막 상태는 반드시 전송', () => {
    const t = phone();
    for (let i = 0; i < 10; i++) { t.player.press(1); t.player.release(1); }
    t.player.press(-1);
    expect(t.sent.length).toBeLessThanOrEqual(1);
    t.advance(300);
    expect(t.sent.at(-1)!.d).toBe(-1);
  });
  it('보낸 시각(ts)은 계속 커진다 (늦게 도착한 메시지 판별용)', () => {
    const t = phone();
    t.player.press(1); t.advance(200); t.player.release(1); t.advance(200);
    const ts = t.sent.map((m) => m.ts);
    expect([...ts].sort((a, b) => a - b)).toEqual(ts);
  });
});

describe('공개 화면 허브', () => {
  it('여러 명의 이동을 각각 따라가고 스냅샷으로 내보낸다', () => {
    const hub = createLobbyHub();
    hub.receive({ p: 'p1', x: 100, d: 1, ts: 1 }, 0);
    hub.receive({ p: 'p2', x: 500, d: -1, ts: 1 }, 0);
    hub.receive({ p: 'p3', x: 300, d: 0, ts: 1 }, 0);
    const snap = hub.snapshot(1000);
    expect(snap.ps).toEqual([['p1', 100 + WALK_SPEED, 1], ['p2', 500 - WALK_SPEED, -1], ['p3', 300, 0]]);
  });
  it('순서가 뒤바뀐 옛 메시지는 무시', () => {
    const hub = createLobbyHub();
    hub.receive({ p: 'p1', x: 200, d: 0, ts: 20 }, 0);
    hub.receive({ p: 'p1', x: 100, d: 1, ts: 10 }, 0);
    expect(hub.players(1000)).toEqual([{ id: 'p1', x: 200, dir: 0, scene: 'initial' }]);
  });
  it('소식이 끊긴 휴대폰은 잠시 후 사라지고, 다시 보내면 돌아온다 (재접속)', () => {
    const hub = createLobbyHub();
    hub.receive({ p: 'p1', x: 100, d: 0, ts: 1 }, 0);
    expect(hub.players(STALE_MS - 1)).toHaveLength(1);
    expect(hub.players(STALE_MS + 1)).toHaveLength(0);
    hub.receive({ p: 'p1', x: 150, d: 0, ts: 2 }, STALE_MS + 2);
    expect(hub.players(STALE_MS + 3)).toEqual([{ id: 'p1', x: 150, dir: 0, scene: 'initial' }]);
  });
  it('떠남(leave)은 즉시 제거, 잘못된 메시지는 무시', () => {
    const hub = createLobbyHub();
    hub.receive({ p: 'p1', x: 100, d: 0, ts: 1 }, 0);
    hub.leave({ p: 'p1' });
    for (const bad of [{}, { p: 1, x: 1, d: 0, ts: 1 }, { p: 'p2', x: 'a', d: 0, ts: 1 }, { p: 'p2', x: 1, d: 5, ts: 1 }, { p: 'x'.repeat(100), x: 1, d: 0, ts: 1 }]) {
      hub.receive(bad as never, 0);
    }
    expect(hub.players(10)).toEqual([]);
  });
  it('위치는 항상 화면 안으로 보정', () => {
    const hub = createLobbyHub();
    hub.receive({ p: 'p1', x: 99999, d: 0, ts: 1 }, 0);
    expect(hub.players(1)[0]!.x).toBe(MAX_X);
  });
  it('20명이 동시에 움직여도 모두 유지', () => {
    const hub = createLobbyHub();
    for (let i = 0; i < 20; i++) hub.receive({ p: `p${i}`, x: 30 + i * 30, d: i % 2 ? 1 : -1, ts: 1 }, 0);
    expect(hub.snapshot(500).ps).toHaveLength(20);
  });
});

describe('휴대폰 미러 (다른 참가자 보기)', () => {
  it('스냅샷을 받은 뒤 시간에 따라 이어서 움직이고, 내 캐릭터는 제외', () => {
    const mirror = createLobbyMirror('p1');
    mirror.apply({ ps: [['p1', 50, 0], ['p2', 300, 1]] }, 0);
    expect(mirror.players(500)).toEqual([{ id: 'p2', x: 300 + WALK_SPEED / 2, dir: 1, scene: 'initial' }]);
  });
  it('형식이 틀린 스냅샷은 무시', () => {
    const mirror = createLobbyMirror('p1');
    mirror.apply({ ps: [['p2', 300, 0]] }, 0);
    mirror.apply({ ps: 'x' } as never, 1);
    mirror.apply({ ps: [['p3', 'a', 0]] } as never, 2);
    expect(mirror.players(3).map((p) => p.id)).toEqual(['p2']);
  });
});

describe('끝에서 끝까지 (휴대폰 → 허브 → 다른 휴대폰)', () => {
  it('움직임이 다른 휴대폰에 스냅샷 주기 안에 반영된다', () => {
    const hub = createLobbyHub();
    const a = phone('p1', PORTAL_X - 100);
    const deliver = () => { a.sent.splice(0).forEach((m) => hub.receive(m, a.at())); };
    a.player.announce();
    deliver();
    a.player.press(1); // 방금 보냈으므로 최소 간격 뒤에 전송
    a.advance(200);
    deliver();
    const b = createLobbyMirror('p2');
    b.apply(hub.snapshot(a.at() + 1000), a.at() + 1000);
    const seen = b.players(a.at() + 1000)[0]!;
    expect(seen.id).toBe('p1');
    expect(seen.x).toBeCloseTo(PORTAL_X - 100 + WALK_SPEED * 1.2, 0);
  });
});

describe('장면 구분 (단계 사이 로비, 2026-11-06)', () => {
  it('휴대폰이 장면 키를 붙여 보내고, 허브·미러는 장면별로 나눠 보여 준다 (처음 로비 위치가 섞이지 않음)', () => {
    const sent: MoveMessage[] = [];
    const p = createLobbyPlayer({ pid: 'p1', startX: 100, send: (m) => sent.push(m), now: () => 0, scene: 'transit-2' });
    p.announce();
    expect(sent[0]).toMatchObject({ p: 'p1', s: 'transit-2' });
    const old = createLobbyPlayer({ pid: 'p2', startX: 300, send: (m) => sent.push(m), now: () => 0 });
    old.announce();
    expect(sent[1]!.s).toBeUndefined(); // 처음 로비: 예전 형식 그대로
    const hub = createLobbyHub();
    for (const m of sent) hub.receive(m, 0);
    expect(hub.players(0, 'transit-2').map((x) => x.id)).toEqual(['p1']);
    expect(hub.players(0, 'initial').map((x) => x.id)).toEqual(['p2']);
    const mirror = createLobbyMirror('p9');
    mirror.apply(hub.snapshot(0), 0);
    expect(mirror.players(0, 'transit-2')).toEqual([{ id: 'p1', x: 100, dir: 0, scene: 'transit-2' }]);
    expect(mirror.players(0, 'initial').map((x) => x.id)).toEqual(['p2']);
  });
  it('같은 사람이 장면을 바꾸면 새 장면으로 옮겨 가고, 잘못된 장면 키는 무시', () => {
    const hub = createLobbyHub();
    hub.receive({ p: 'p1', x: 480, d: 0, ts: 1 }, 0);
    hub.receive({ p: 'p1', x: 60, d: 0, ts: 2, s: 'transit-2' }, 10);
    expect(hub.players(10, 'initial')).toEqual([]);
    expect(hub.players(10, 'transit-2')[0]).toMatchObject({ id: 'p1', x: 60 });
    hub.receive({ p: 'p2', x: 60, d: 0, ts: 1, s: 'x'.repeat(40) }, 10);
    hub.receive({ p: 'p3', x: 60, d: 0, ts: 1, s: 5 as never }, 10);
    expect(hub.players(10).map((x) => x.id)).toEqual(['p1']);
  });
});
