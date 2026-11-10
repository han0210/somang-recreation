/**
 * 로비 이동 동기화 (네트워크와 분리된 순수 로직).
 *
 * 데이터베이스에 저장하지 않는 "잠깐 쓰고 버리는" 정보다. 무료 플랜 Realtime 한도(초당 100건) 안에서
 * 20명을 보여주기 위해 위치를 매 프레임 보내지 않는다 (docs/LOBBY_GAME_FLOW.md 3장):
 * - 휴대폰(createLobbyPlayer): 방향이 바뀔 때·멈출 때, 그리고 HEARTBEAT_MS마다 한 번 "지금 위치·방향"을 보낸다.
 * - 공개 화면 허브(createLobbyHub): 받은 위치에서 방향 × 속도 × 경과 시간으로 현재 위치를 계산(dead reckoning)하고,
 *   1초마다 모든 사람의 위치를 스냅샷으로 다시 보낸다.
 * - 다른 휴대폰(createLobbyMirror): 스냅샷을 받아 같은 방식으로 이어서 움직인다.
 *
 * 이 정보는 화면 연출용이다. 신원과 포털 입장은 서버(participant-join)가 따로 판단한다.
 */
import { clampX, WALK_SPEED } from './geometry';

export type Dir = -1 | 0 | 1;

/** 어느 시점(at, 받은 쪽 시계)의 위치와 방향 */
export interface Motion {
  x: number;
  dir: Dir;
  at: number;
}

/** 휴대폰 → 허브: p 참가자 ID, x 위치, d 방향, ts 보낸 쪽 시계(순서 판별용) */
export interface MoveMessage {
  p: string;
  x: number;
  d: Dir;
  ts: number;
  /** 장면 키 (LobbyScene.key). 없으면 처음 로비('initial') — 예전 휴대폰과 호환 */
  s?: string;
}
export interface LeaveMessage {
  p: string;
}
/** 허브 → 휴대폰: [참가자 ID, 위치, 방향, 장면 키] 목록 */
export interface SnapshotMessage {
  ps: Array<[string, number, Dir] | [string, number, Dir, string]>;
}

export interface LobbyPosition {
  id: string;
  x: number;
  dir: Dir;
  /** 장면 키 (처음 로비 'initial', 단계 사이 로비 'transit-<다음 스테이지>') */
  scene: string;
}

export const DEFAULT_SCENE = 'initial';
const sceneOf = (v: unknown): string | null => (v === undefined ? DEFAULT_SCENE : typeof v === 'string' && v.length > 0 && v.length <= 32 ? v : null);

/** 멈춰 있을 때도 "아직 접속 중"을 알리는 간격 */
export const HEARTBEAT_MS = 3000;
/** 이 시간 동안 소식이 없으면 로비에서 지운다 (화면 꺼짐·이탈) */
export const STALE_MS = 10_000;
/** 연타해도 이 간격보다 자주 보내지 않는다 (마지막 상태는 반드시 보냄) */
export const MIN_SEND_MS = 150;
/** 허브가 스냅샷을 보내는 간격 */
export const SNAPSHOT_MS = 1000;

export function positionAt(m: Motion, now: number): number {
  return clampX(m.x + (m.dir * WALK_SPEED * (now - m.at)) / 1000);
}

const isDir = (v: unknown): v is Dir => v === -1 || v === 0 || v === 1;
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 64;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const round1 = (x: number) => Math.round(x * 10) / 10;

/**
 * 내 캐릭터 (휴대폰). 화면 반응은 즉시(로컬), 전송은 필요할 때만.
 * @param send 허브로 보내는 함수 (실패해도 다음 하트비트가 다시 알린다)
 * @param now 시계 (테스트에서 바꿔 끼움)
 */
export function createLobbyPlayer(opts: { pid: string; startX: number; send: (m: MoveMessage) => void; now?: () => number; scene?: string }) {
  const now = opts.now ?? (() => Date.now());
  let motion: Motion = { x: clampX(opts.startX), dir: 0, at: now() };
  const held: Dir[] = []; // 누르고 있는 방향 (나중에 누른 것이 우선)
  let lastSent = Number.NEGATIVE_INFINITY;
  let lastTs = 0;
  let pending = false;

  const currentDir = (): Dir => held.at(-1) ?? 0;

  function flush(): void {
    const t = now();
    lastSent = t;
    pending = false;
    lastTs = Math.max(lastTs + 1, t); // 같은 밀리초에 두 번 보내도 순서가 유지되도록
    opts.send({ p: opts.pid, x: round1(positionAt(motion, t)), d: motion.dir, ts: lastTs, ...(opts.scene && opts.scene !== DEFAULT_SCENE ? { s: opts.scene } : {}) });
  }
  /** 상태가 바뀌었음: 최소 간격이 지났으면 바로, 아니면 tick에서 보낸다 */
  function changed(): void {
    if (now() - lastSent >= MIN_SEND_MS) flush();
    else pending = true;
  }
  function steer(): void {
    const dir = currentDir();
    if (dir === motion.dir) return;
    const t = now();
    motion = { x: positionAt(motion, t), dir, at: t };
    changed();
  }

  return {
    pid: opts.pid,
    scene: opts.scene ?? DEFAULT_SCENE,
    x: () => positionAt(motion, now()),
    dir: () => motion.dir,
    press(dir: -1 | 1) {
      const i = held.indexOf(dir);
      if (i >= 0) held.splice(i, 1);
      held.push(dir);
      steer();
    },
    release(dir: -1 | 1) {
      const i = held.indexOf(dir);
      if (i >= 0) held.splice(i, 1);
      steer();
    },
    /** 터치 취소·화면 이탈·세로 전환: 즉시 정지 */
    stopAll() {
      held.length = 0;
      steer();
    },
    /** 로비에 들어온 직후·재연결 직후 현재 위치를 알림 */
    announce: flush,
    /** 화면 프레임마다 호출: 미뤄 둔 전송과 하트비트 */
    tick() {
      const t = now();
      if (pending && t - lastSent >= MIN_SEND_MS) flush();
      else if (t - lastSent >= HEARTBEAT_MS) flush();
    },
  };
}
export type LobbyPlayer = ReturnType<typeof createLobbyPlayer>;

/** 공개 화면 허브: 휴대폰 메시지를 모아 현재 위치를 계산하고 스냅샷을 만든다 */
export function createLobbyHub() {
  const players = new Map<string, Motion & { ts: number; seen: number; scene: string }>();
  const alive = (now: number) => {
    for (const [id, p] of players) if (now - p.seen > STALE_MS) players.delete(id);
    return [...players.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  };
  return {
    receive(m: MoveMessage, now: number) {
      const scene = m ? sceneOf(m.s) : null;
      if (!m || !isId(m.p) || !isNum(m.x) || !isDir(m.d) || !isNum(m.ts) || scene === null) return;
      const prev = players.get(m.p);
      if (prev && m.ts <= prev.ts) return; // 늦게 도착한 옛 메시지
      players.set(m.p, { x: clampX(m.x), dir: m.d, at: now, ts: m.ts, seen: now, scene });
    },
    leave(m: LeaveMessage) {
      if (m && isId(m.p)) players.delete(m.p);
    },
    /** @param scene 주면 그 장면의 사람만 (화면은 지금 보여 주는 장면만 그린다) */
    players(now: number, scene?: string): LobbyPosition[] {
      return alive(now).filter(([, p]) => scene === undefined || p.scene === scene)
        .map(([id, p]) => ({ id, x: positionAt(p, now), dir: p.dir, scene: p.scene }));
    },
    snapshot(now: number): SnapshotMessage {
      return { ps: alive(now).map(([id, p]) => (p.scene === DEFAULT_SCENE ? [id, round1(positionAt(p, now)), p.dir] : [id, round1(positionAt(p, now)), p.dir, p.scene])) };
    },
  };
}
export type LobbyHub = ReturnType<typeof createLobbyHub>;

/** 휴대폰에서 다른 참가자 보기: 허브 스냅샷을 이어서 움직인다 (내 캐릭터는 로컬로 그리므로 제외) */
export function createLobbyMirror(selfId: string) {
  let motions = new Map<string, Motion & { scene: string }>();
  return {
    apply(snap: SnapshotMessage, now: number) {
      if (!snap || !Array.isArray(snap.ps)) return;
      const next = new Map<string, Motion & { scene: string }>();
      for (const row of snap.ps) {
        if (!Array.isArray(row)) return;
        const [id, x, d, s] = row;
        const scene = sceneOf(s);
        if (!isId(id) || !isNum(x) || !isDir(d) || scene === null) return;
        if (id !== selfId) next.set(id, { x: clampX(x), dir: d, at: now, scene });
      }
      motions = next;
    },
    /** @param scene 주면 그 장면의 사람만 (내가 있는 장면) */
    players(now: number, scene?: string): LobbyPosition[] {
      return [...motions.entries()].filter(([, m]) => scene === undefined || m.scene === scene)
        .map(([id, m]) => ({ id, x: positionAt(m, now), dir: m.dir, scene: m.scene }));
    },
  };
}
export type LobbyMirror = ReturnType<typeof createLobbyMirror>;
