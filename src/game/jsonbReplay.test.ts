/**
 * 실서버 재현 (2026-11-10, FINAL STAGE ROOM 2-A): 사진 맞바꾸기·문양 바꾸기가 첫 클릭 뒤로 모두
 * 「다른 명령과 동시에 처리되어 저장하지 못했습니다」(409 CONFLICT)로 실패.
 *
 * 원인: 이벤트는 Postgres jsonb(game_events.body)로 저장된다. jsonb는 객체 키 순서를 바꿔 저장한다
 * (키 길이 → 바이트 순). ESCAPE_MECH 이벤트의 계산 필드 `next`(장치 상태 객체)를 재생 때 JSON 문자열로
 * 비교하면 키 순서만 달라도 "다른 값"이 되어 그 이벤트를 버린다 → 서버 상태가 그 이벤트 앞에 머물러
 * 다음 명령이 이미 쓰인 순번(seq)을 다시 쓰려다 매번 유일성 위반 → CONFLICT.
 * 메모리 저장소 테스트는 키 순서를 바꾸지 않아 이 문제를 드러내지 못했다. 여기서는 jsonb처럼 키를 재배열한다.
 */
import { describe, expect, it } from 'vitest';
import { createRemoteHostStore, type RemoteApi } from '../operator/remoteHostStore';
import { type AppendInput, type GameRepository, handleGameCommand } from '../server/commandService';
import { createGameEngine, replayEvents } from './engine';
import { maskPuzzleId, passwordPuzzleId } from './photoRoom';
import { TEST_ROOM } from './photoRoomFixtures';
import { toPublicView } from './publicView';
import type { SeasonsAction } from './seasonsRoom';
import { ctxRooms, TEST_SEASONS_ROOM as ROOM } from './seasonsRoomFixtures';
import type { GameCommand, GameEvent } from './types';

/** Postgres jsonb 저장·조회 흉내: 모든 객체 키를 (UTF-8 길이, 바이트) 순으로 재배열 */
export function jsonbRoundTrip<T>(value: T): T {
  const enc = new TextEncoder();
  const order = (a: string, b: string) => {
    const ea = enc.encode(a), eb = enc.encode(b);
    if (ea.length !== eb.length) return ea.length - eb.length;
    for (let i = 0; i < ea.length; i++) if (ea[i] !== eb[i]) return ea[i]! - eb[i]!;
    return 0;
  };
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      return Object.fromEntries(Object.keys(o).filter((k) => o[k] !== undefined).sort(order).map((k) => [k, walk(o[k])]));
    }
    return v;
  };
  return walk(JSON.parse(JSON.stringify(value))) as T;
}

const SESSION = '11111111-1111-4111-8111-111111111111';
const mech = (action: SeasonsAction): GameCommand => ({ type: 'ESCAPE_MECH', roomId: ROOM.id, action });
const photo = (slot: number) => mech({ kind: 'photo', slot });
const symbol = (slot: number) => mech({ kind: 'symbol', slot });
const toRoom2: GameCommand[] = [
  { type: 'BOARD', participantId: 'p1' }, { type: 'BOARD', participantId: 'p2' },
  { type: 'START_GAME' }, { type: 'GRANT_EXP', participantId: 'p1' },
  { type: 'START_STAGE', stageId: 2 }, { type: 'START_STAGE', stageId: 3 },
  { type: 'ESCAPE_ADVANCE', toStep: 1 }, { type: 'ESCAPE_ADVANCE', toStep: 2 },
  ...TEST_ROOM.masks.map((m) => ({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: maskPuzzleId(TEST_ROOM, m.no), answer: m.answer! }) as GameCommand),
  { type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: passwordPuzzleId(TEST_ROOM), answer: '26816' },
  ...[3, 4, 5, 6].map((toStep) => ({ type: 'ESCAPE_ADVANCE', toStep }) as GameCommand),
];
/** 처음 [p3,p1,p4,p2] → [p1,p2,p3,p4], 문양 [여름,가을,겨울,봄] → [겨울,봄,여름,가을] */
const SWAPS = [photo(0), photo(1), photo(1), photo(3), photo(2), photo(3)];
const SYMBOLS = [0, 1, 2, 3].flatMap((i) => [symbol(i), symbol(i)]);
const ROOM2B = [mech({ kind: 'takeKey' }), mech({ kind: 'openBox' }), ...[0, 1, 1, 2, 3, 3, 3].map((index) => mech({ kind: 'medallion', index }))];
const ROOM2C = [...[0, 1, 1, 2, 3, 3, 3].map((index) => mech({ kind: 'ring', index, delta: 1 })), mech({ kind: 'unlock' })];

/** jsonb 저장소 + 실제 서버 명령 처리 */
function jsonbServer() {
  const rows: GameEvent[] = []; // DB에 저장된 모습 (키 재배열됨)
  const listeners = new Set<(e: GameEvent) => void>();
  let views = 0;
  const repo: GameRepository = {
    loadContent: async () => ctxRooms,
    loadEvents: async () => rows.map(jsonbRoundTrip),
    async appendEvent({ event }: AppendInput) {
      if (rows.some((r) => r.seq === event.seq || (event.commandId && r.commandId === event.commandId))) return 'conflict';
      const stored = jsonbRoundTrip(event);
      rows.push(stored);
      views++;
      listeners.forEach((l) => l(jsonbRoundTrip(stored))); // Realtime도 DB 행(jsonb)을 보낸다
      return 'ok';
    },
    resetSession: async () => undefined,
    revokeDevices: async () => 0,
  };
  let n = 0;
  const send = (command: GameCommand) => handleGameCommand({
    userId: 'op', isOperator: true, payload: { sessionId: SESSION, command: { ...command, commandId: command.commandId ?? `c-${++n}` } }, now: 1000 + n,
  }, repo);
  const api: RemoteApi = {
    sendCommand: async (payload) => (await handleGameCommand({ userId: 'op', isOperator: true, payload, now: 5000 }, repo)).body,
    sendReset: async () => ({ ok: true, seq: 0, duplicate: false }),
    loadEvents: async () => rows.map(jsonbRoundTrip),
    subscribeEvents(_id, onEvent, onStatus) { listeners.add(onEvent); onStatus('live'); return () => listeners.delete(onEvent); },
    broadcastSkip() {}, broadcastQr() {},
    releaseParticipant: async () => ({ ok: true, seq: 0, duplicate: false }),
    loadDevices: async () => [],
    subscribeDevices: () => () => undefined,
  };
  return { rows, repo, send, api, views: () => views };
}

async function serverAtRoom2() {
  const s = jsonbServer();
  for (const c of toRoom2) {
    const r = await s.send(c);
    if (r.status !== 200) throw new Error(`${c.type}: ${JSON.stringify(r.body)}`);
  }
  return s;
}
/** DB에서 다시 읽어 만든 상태 (새로고침·다른 화면이 보는 것) */
const fromDb = (s: ReturnType<typeof jsonbServer>) => createGameEngine(ctxRooms, s.rows.map(jsonbRoundTrip));
const room2 = (s: ReturnType<typeof jsonbServer>) => toPublicView(fromDb(s).state, ctxRooms).escape!.seasonsRoom!;

describe('jsonb 키 재배열 후에도 재생이 같다 (실서버 저장 방식)', () => {
  it('jsonb는 실제로 장치 상태 객체의 키 순서를 바꾼다 (재현 조건 확인)', () => {
    const e = createGameEngine(ctxRooms);
    for (const c of [...toRoom2, photo(0)]) e.dispatch(c);
    const ev = e.events.at(-1)! as GameEvent & { next: object };
    expect(Object.keys(jsonbRoundTrip(ev).next)).not.toEqual(Object.keys(ev.next));
  });
  it('ROOM 2 전 과정의 이벤트를 jsonb로 저장했다 읽어도 모두 다시 적용된다', () => {
    const e = createGameEngine(ctxRooms);
    for (const c of [...toRoom2, ...SWAPS, ...SYMBOLS, ...ROOM2B, ...ROOM2C]) expect(e.dispatch(c).ok).toBe(true);
    const replayed = replayEvents(e.events.map(jsonbRoundTrip), ctxRooms);
    expect(replayed.events.length).toBe(e.events.length);
    expect(replayed.state.lastSeq).toBe(e.state.lastSeq);
    expect(JSON.stringify(jsonbRoundTrip(replayed.state))).toBe(JSON.stringify(jsonbRoundTrip(e.state)));
  });
});

describe('ROOM 2-A 서버 명령 (jsonb 저장소)', () => {
  it('첫 사진 선택 → 강조(selectedSlot), 다시 읽어도 유지', async () => {
    const s = await serverAtRoom2();
    expect((await s.send(photo(0))).status).toBe(200);
    expect(room2(s).selectedSlot).toBe(0);
  });
  it('두 번째 사진 선택 → 맞바꾸기 (예전: 409 CONFLICT)', async () => {
    const s = await serverAtRoom2();
    await s.send(photo(0));
    const r = await s.send(photo(2));
    expect(r.status).toBe(200);
    expect(room2(s).photos.map((p) => p.id)).toEqual(['p4', 'p1', 'p3', 'p2']);
    expect(room2(s).selectedSlot).toBeNull();
  });
  it('같은 사진 다시 선택 → 선택 취소', async () => {
    const s = await serverAtRoom2();
    await s.send(photo(1));
    expect((await s.send(photo(1))).status).toBe(200);
    expect(room2(s).selectedSlot).toBeNull();
    expect(room2(s).photos.map((p) => p.id)).toEqual(['p3', 'p1', 'p4', 'p2']);
  });
  it('문양 4개는 각자 따로 순환 (겨울→봄→여름→가을)', async () => {
    const s = await serverAtRoom2();
    for (const c of [symbol(0), symbol(2), symbol(2), symbol(3)]) expect((await s.send(c)).status).toBe(200);
    expect(room2(s).symbols).toEqual(['autumn', 'autumn', 'summer', 'summer']); // 처음 [여름,가을,겨울,봄]: 0번 1칸, 2번 2칸, 3번 1칸
  });
  it('틀린 배치는 풀리지 않고, 맞는 배치(사진 순서 + 문양)에서만 풀린 뒤 ROOM 2-B로', async () => {
    const s = await serverAtRoom2();
    for (const c of SWAPS) expect((await s.send(c)).status).toBe(200);
    expect(room2(s).photosSolved).toBe(false); // 사진만 맞음
    for (const c of SYMBOLS.slice(0, -1)) await s.send(c);
    expect(room2(s).photosSolved).toBe(false); // 문양 하나 틀림
    expect((await s.send(SYMBOLS.at(-1)!)).status).toBe(200);
    expect(room2(s).photosSolved).toBe(true);
    for (const c of ROOM2B) expect((await s.send(c)).status).toBe(200);
    expect(room2(s).view).toBe('lock'); // 메달 1·2·1·3 → 숫자 고리
    for (const c of ROOM2C) expect((await s.send(c)).status).toBe(200);
    expect(room2(s).completed).toBe(true);
  });
  it('같은 commandId 재전송은 한 번만 적용 (중복 클릭·재시도)', async () => {
    const s = await serverAtRoom2();
    const before = s.rows.length;
    const a = await s.send({ ...symbol(0), commandId: 'dup-symbol-0' });
    const b = await s.send({ ...symbol(0), commandId: 'dup-symbol-0' });
    expect(a.status).toBe(200);
    expect(b.body).toMatchObject({ ok: true, duplicate: true });
    expect(s.rows.length).toBe(before + 1);
    expect(room2(s).symbols[0]).toBe('autumn'); // 처음 여름 → 한 칸만 (가을)
  });
});

describe('운영자 화면 저장소 ↔ 공개 화면 동기화 (jsonb)', () => {
  it('운영자 클릭이 운영자 화면·새로고침·공개 화면에 같은 배치로 보인다', async () => {
    const s = await serverAtRoom2();
    const store = createRemoteHostStore(ctxRooms, SESSION, s.api, { retryDelayMs: 0, pollMs: 0 });
    await store.start();
    for (const c of [photo(0), photo(2), symbol(1)]) expect((await store.dispatch(c)).ok).toBe(true);
    const op = store.getView().escape!.seasonsRoom!;
    expect(op.photos.map((p) => p.id)).toEqual(['p4', 'p1', 'p3', 'p2']);
    expect(op.symbols[1]).toBe('winter');
    expect(store.getSyncStatus().lastError).toBeNull();
    // 새로고침한 운영자 화면
    const again = createRemoteHostStore(ctxRooms, SESSION, s.api, { retryDelayMs: 0, pollMs: 0 });
    await again.start();
    expect(again.getView().escape!.seasonsRoom).toEqual(op);
    // 공개 화면이 보는 상태 (DB에서 다시 계산)
    expect(room2(s)).toEqual(op);
    store.close(); again.close();
  });
  it('다른 운영자 탭이 먼저 바꾼 뒤에도 최신 상태 위에서 이어서 처리된다 (옛 상태 덮어쓰기 없음)', async () => {
    const s = await serverAtRoom2();
    const store = createRemoteHostStore(ctxRooms, SESSION, s.api, { retryDelayMs: 0, pollMs: 0 });
    await store.start();
    await s.send(symbol(0)); // 다른 탭
    expect((await store.dispatch(symbol(0))).ok).toBe(true);
    expect(room2(s).symbols[0]).toBe('winter'); // 여름→가을→겨울: 두 번 모두 반영
    expect(store.getView().escape!.seasonsRoom!.symbols[0]).toBe('winter');
    store.close();
  });
});
