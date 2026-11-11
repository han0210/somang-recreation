/**
 * ROOM 3 「마지막 약속」 미리보기용 상태 만들기 (서버·세션과 무관, #/room3).
 * 실제 엔진에 "ROOM 3까지 가는 명령 + 고른 진행 상태 명령"을 넣어 공개 상태(PublicFinalRoom)를 만든다.
 * 설정은 가상(finalRoomFixtures: 왼쪽 4526 · 오른쪽 3521). 미리보기에서 누르면 같은 엔진에 ESCAPE_MECH를 보내므로 규칙은 운영과 같다.
 */
import { createGameEngine } from '../game/engine';
import type { FinalAction, HopeRing } from '../game/finalRoom';
import { ctxAllRooms, TEST_FINAL_ROOM } from '../game/finalRoomFixtures';
import { maskPuzzleId, passwordPuzzleId } from '../game/photoRoom';
import { TEST_ROOM } from '../game/photoRoomFixtures';
import { type PublicView, toPublicView } from '../game/publicView';
import type { GameCommand } from '../game/types';

export const ROOM3_PREVIEW_ROOM = TEST_FINAL_ROOM;
export const room3PreviewContext = ctxAllRooms;

const mech = (action: FinalAction): GameCommand => ({ type: 'ESCAPE_MECH', roomId: ROOM3_PREVIEW_ROOM.id, action });
const room2 = (a: unknown) => ({ type: 'ESCAPE_MECH', roomId: 'room2', action: a }) as GameCommand;
const dial = (lock: string, code: string): GameCommand[] => [...code].flatMap((d, i) => Array.from({ length: Number(d) }, (_, k) => mech({ kind: 'valve', lock, index: i, from: k })));
const rings = (list: HopeRing[], attempt = 0) => list.map((ring, click) => mech({ kind: 'hopeRing', ring, attempt, click }));

/** 로비 → Stage 3 → ROOM 1·2 해결(가상 설정의 정답 조작) → ROOM 3 조사 단계 */
const TO_ROOM3: GameCommand[] = [
  { type: 'BOARD', participantId: 'p1' },
  { type: 'START_GAME' },
  { type: 'START_STAGE', stageId: 2 }, { type: 'START_STAGE', stageId: 3 },
  { type: 'ESCAPE_ADVANCE', toStep: 1 }, { type: 'ESCAPE_ADVANCE', toStep: 2 },
  ...TEST_ROOM.masks.map((m) => ({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: maskPuzzleId(TEST_ROOM, m.no), answer: m.answer! }) as GameCommand),
  { type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: passwordPuzzleId(TEST_ROOM), answer: '26816' },
  ...[3, 4, 5, 6].map((toStep) => ({ type: 'ESCAPE_ADVANCE', toStep }) as GameCommand),
  ...[[0, 1], [1, 3], [2, 3]].flatMap(([a, b]) => [room2({ kind: 'photo', slot: a }), room2({ kind: 'photo', slot: b })]),
  ...[0, 1, 2, 3].flatMap((i) => [room2({ kind: 'symbol', slot: i }), room2({ kind: 'symbol', slot: i })]),
  room2({ kind: 'takeKey' }), room2({ kind: 'openBox' }),
  ...[[0, 1], [1, 2], [2, 1], [3, 3]].flatMap(([i, n]) => Array.from({ length: n! }, () => room2({ kind: 'medallion', index: i }))),
  ...[[0, 1], [1, 2], [2, 1], [3, 3]].flatMap(([i, n]) => Array.from({ length: n! }, () => room2({ kind: 'ring', index: i, delta: 1 }))),
  room2({ kind: 'unlock' }),
  ...[7, 8, 9, 10].map((toStep) => ({ type: 'ESCAPE_ADVANCE', toStep }) as GameCommand),
];
const LEFT = [...dial('hope', '4526'), mech({ kind: 'power', lock: 'hope' })];
const RIGHT = [...dial('start', '3521'), mech({ kind: 'power', lock: 'start' })];

export const ROOM3_PREVIEW_STEPS: { label: string; commands: GameCommand[] }[] = [
  { label: '처음', commands: [] },
  { label: '밸브 조정', commands: dial('hope', '0357') },
  { label: '왼쪽 오답', commands: [...dial('hope', '4527'), mech({ kind: 'power', lock: 'hope' })] },
  { label: '왼쪽 해제', commands: LEFT },
  { label: '오른쪽 먼저 해제', commands: RIGHT },
  { label: 'HOPE 처음', commands: [...LEFT, ...RIGHT] },
  { label: 'HOPE 2클릭', commands: [...LEFT, ...RIGHT, ...rings(['inner', 'outer'])] },
  { label: 'HOPE 오답 뒤', commands: [...LEFT, ...RIGHT, ...rings(['outer', 'outer', 'inner'])] },
  { label: 'HOPE 성공·초대장', commands: [...LEFT, ...RIGHT, ...rings(['inner', 'outer', 'inner'])] },
];

/** 고른 단계의 엔진을 만든다 (실패한 명령은 errors) */
export function room3PreviewEngine(commands: GameCommand[], now = 0) {
  const engine = createGameEngine(room3PreviewContext);
  const errors: string[] = [];
  for (const cmd of [...TO_ROOM3, ...commands]) {
    const r = engine.dispatch(cmd, now);
    if (!r.ok) errors.push(`${cmd.type}: ${r.error}`);
  }
  return { engine, errors };
}

export const room3PreviewView = (engine: ReturnType<typeof createGameEngine>): PublicView => toPublicView(engine.state, room3PreviewContext);
export const room3PreviewMech = mech;
