/**
 * ROOM 3 「마지막 약속」 미리보기용 상태 만들기 (서버·세션과 무관, #/room3).
 * 실제 엔진에 "ROOM 3까지 가는 명령 + 고른 진행 상태 명령"을 넣어 공개 상태(PublicFinalRoom)를 만든다.
 * 설정은 가상(finalRoomFixtures, [테스트] 문구). 참가자 이름도 가상 명단(ctxAllRooms)만 쓴다.
 * 미리보기에서 코드를 넣으면 같은 엔진에 ESCAPE_MECH를 보내므로 규칙은 운영과 같다.
 */
import { createGameEngine } from '../game/engine';
import type { FinalAction } from '../game/finalRoom';
import { ctxAllRooms, TEST_FINAL_ROOM } from '../game/finalRoomFixtures';
import { maskPuzzleId, passwordPuzzleId } from '../game/photoRoom';
import { TEST_ROOM } from '../game/photoRoomFixtures';
import { type PublicView, toPublicView } from '../game/publicView';
import type { GameCommand } from '../game/types';

export const ROOM3_PREVIEW_ROOM = TEST_FINAL_ROOM;
export const room3PreviewContext = ctxAllRooms;

const mech = (action: FinalAction): GameCommand => ({ type: 'ESCAPE_MECH', roomId: ROOM3_PREVIEW_ROOM.id, action });
const auth = (circuit: string, code: string) => mech({ kind: 'auth', circuit, code });
const room2 = (a: unknown) => ({ type: 'ESCAPE_MECH', roomId: 'room2', action: a }) as GameCommand;
const [A, B] = ROOM3_PREVIEW_ROOM.circuits;
const duo = (circuit: string, hintNo: number): GameCommand => ({ type: 'ESCAPE_DUO_HINT', roomId: ROOM3_PREVIEW_ROOM.id, circuit, hintNo, participantIds: ['p1', 'p2'] });

/** 로비 → Stage 3 → ROOM 1·2 해결(가상 설정의 정답 조작) → 챕터 3 장애물 단계 = ROOM 3 대기(운영자 시작 대기). 힌트 기부를 볼 수 있게 가상 참가자 3명에게 점수를 준다 */
const TO_WAITING: GameCommand[] = [
  { type: 'BOARD', participantId: 'p1' }, { type: 'BOARD', participantId: 'p2' }, { type: 'BOARD', participantId: 'p3' },
  { type: 'START_GAME' },
  ...(['p1', 'p2', 'p3'] as const).map((participantId, i) => ({ type: 'ADJUST_EXP', participantId, delta: [80, 60, 10][i]! }) as GameCommand),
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
  ...[7, 8, 9].map((toStep) => ({ type: 'ESCAPE_ADVANCE', toStep }) as GameCommand),
];
/** 운영자의 기존 「다음 단계」 = ROOM 3 시작 (조사 단계) */
export const ROOM3_START: GameCommand = { type: 'ESCAPE_ADVANCE', toStep: 10 };
const TO_ROOM3 = [...TO_WAITING, ROOM3_START];

export const ROOM3_PREVIEW_STEPS: { label: string; commands: GameCommand[]; waiting?: boolean }[] = [
  { label: '대기 (시작 전)', commands: [], waiting: true },
  { label: '처음', commands: [] },
  { label: 'A 오답', commands: [auth(A!.id, '1111')] },
  { label: 'A 힌트 1', commands: [duo(A!.id, 1)] },
  { label: 'A 복구 · B 활성', commands: [auth(A!.id, A!.code)] },
  { label: 'B 힌트 2개', commands: [auth(A!.id, A!.code), duo(B!.id, 1), duo(B!.id, 2)] },
  { label: 'B 오답', commands: [auth(A!.id, A!.code), auth(B!.id, '1111')] },
  { label: '완료 · 초대장', commands: [auth(A!.id, A!.code), auth(B!.id, B!.code)] },
  { label: '엔딩 광장 진입', commands: [auth(A!.id, A!.code), auth(B!.id, B!.code), { type: 'ESCAPE_ADVANCE', toStep: 11 }] },
];

/** 고른 단계의 엔진을 만든다 (실패한 명령은 errors) */
export function room3PreviewEngine(commands: GameCommand[], now = 0, waiting = false) {
  const engine = createGameEngine(room3PreviewContext);
  const errors: string[] = [];
  for (const cmd of [...(waiting ? TO_WAITING : TO_ROOM3), ...commands]) {
    const r = engine.dispatch(cmd, now);
    if (!r.ok) errors.push(`${cmd.type}: ${r.error}`);
  }
  return { engine, errors };
}

export const room3PreviewView = (engine: ReturnType<typeof createGameEngine>): PublicView => toPublicView(engine.state, room3PreviewContext);
export const room3PreviewMech = mech;
