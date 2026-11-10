/**
 * ROOM 2 「사계절의 봉인」 디자인 미리보기용 상태 만들기 (서버·세션과 무관).
 * 실제 엔진에 "ROOM 2까지 가는 명령 + 고른 진행 상태 명령"을 넣어 공개 상태(PublicSeasonsRoom)를 만든다.
 * 설정은 가상(seasonsRoomFixtures)이고, 사진 주소만 로컬 키(local:room2-test-a…d)로 바꿔 실제 운영과 같은 사진 경로를 쓴다.
 * 미리보기에서 장치를 누르면 같은 엔진에 ESCAPE_MECH 명령을 보내므로 규칙(맞바꾸기·문양 순환·90° 회전·숫자)은 운영과 같다.
 */
import { createGameEngine } from '../game/engine';
import { withSeasonsRoom } from '../game/escape';
import { maskPuzzleId, passwordPuzzleId } from '../game/photoRoom';
import { TEST_ROOM } from '../game/photoRoomFixtures';
import { type PublicView, toPublicView } from '../game/publicView';
import type { SeasonsAction, SeasonsRoom } from '../game/seasonsRoom';
import { ctxRooms, TEST_SEASONS_ROOM } from '../game/seasonsRoomFixtures';
import type { GameCommand, GameContext } from '../game/types';

/** 미리보기 방: 가상 설정 + 로컬 사진 키 (사진 파일은 미리보기 화면에서 따로 불러온다) */
export const ROOM2_PREVIEW_ROOM: SeasonsRoom = {
  ...TEST_SEASONS_ROOM,
  photos: TEST_SEASONS_ROOM.photos.map((p, i) => ({ ...p, url: `local:room2-test-${'abcd'[i]}` })),
};
export const room2PreviewContext: GameContext = { ...ctxRooms, escape: withSeasonsRoom(ctxRooms.escape!, ROOM2_PREVIEW_ROOM) };

const mech = (action: SeasonsAction): GameCommand => ({ type: 'ESCAPE_MECH', roomId: ROOM2_PREVIEW_ROOM.id, action });
const photo = (slot: number) => mech({ kind: 'photo', slot });
const symbol = (slot: number) => mech({ kind: 'symbol', slot });
const medal = (index: number) => mech({ kind: 'medallion', index });
const ring = (index: number, delta: 1 | -1 = 1) => mech({ kind: 'ring', index, delta });

/** 로비 → Stage 3 → ROOM 1 해결 → ROOM 2 조사 단계 */
const TO_ROOM2: GameCommand[] = [
  { type: 'BOARD', participantId: 'p1' },
  { type: 'START_GAME' },
  { type: 'START_STAGE', stageId: 2 }, { type: 'START_STAGE', stageId: 3 },
  { type: 'ESCAPE_ADVANCE', toStep: 1 }, { type: 'ESCAPE_ADVANCE', toStep: 2 },
  ...TEST_ROOM.masks.map((m) => ({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: maskPuzzleId(TEST_ROOM, m.no), answer: m.answer! }) as GameCommand),
  { type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: passwordPuzzleId(TEST_ROOM), answer: '26816' },
  ...[3, 4, 5, 6].map((toStep) => ({ type: 'ESCAPE_ADVANCE', toStep }) as GameCommand),
];
const SWAPS = [photo(0), photo(1), photo(1), photo(3), photo(2), photo(3)];
const SYMBOLS = [0, 1, 2, 3].flatMap((i) => [symbol(i), symbol(i)]);
const TO_B = [...SWAPS, ...SYMBOLS, mech({ kind: 'takeKey' }), mech({ kind: 'openBox' })];
const SOLVE_B = [...TO_B, medal(0), medal(1), medal(1), medal(2), medal(3), medal(3), medal(3)];

export const ROOM2_PREVIEW_STEPS: { label: string; commands: GameCommand[] }[] = [
  { label: 'A 처음', commands: [] },
  { label: 'A 사진 선택', commands: [photo(1)] },
  { label: 'A 맞바꿈·문양', commands: [photo(0), photo(1), symbol(2)] },
  { label: 'A 해결 (열쇠)', commands: [...SWAPS, ...SYMBOLS] },
  { label: 'A 상자', commands: [...SWAPS, ...SYMBOLS, mech({ kind: 'takeKey' })] },
  { label: 'B 처음', commands: TO_B },
  { label: 'B 회전 중', commands: [...TO_B, medal(0), medal(1), medal(3)] },
  { label: 'B 해결', commands: [...SOLVE_B, mech({ kind: 'view', to: 'medallions' })] }, // 해결되면 자물쇠 화면으로 넘어가므로 뒤로가기로 메달 화면
  { label: 'C 처음', commands: SOLVE_B },
  { label: 'C 숫자 조정', commands: [...SOLVE_B, ring(0), ring(1), ring(1), ring(3, -1)] },
  { label: 'C 오답', commands: [...SOLVE_B, ring(0), ring(1), mech({ kind: 'unlock' })] },
  { label: 'C 열림', commands: [...SOLVE_B, ring(0), ring(1), ring(1), ring(2), ring(3), ring(3), ring(3), mech({ kind: 'unlock' })] },
];

/** 고른 단계의 엔진을 만든다 (실패한 명령은 errors) */
export function room2PreviewEngine(commands: GameCommand[], now = 0) {
  const engine = createGameEngine(room2PreviewContext);
  const errors: string[] = [];
  for (const cmd of [...TO_ROOM2, ...commands]) {
    const r = engine.dispatch(cmd, now);
    if (!r.ok) errors.push(`${cmd.type}: ${r.error}`);
  }
  return { engine, errors };
}

export function room2PreviewView(engine: ReturnType<typeof createGameEngine>): PublicView {
  return toPublicView(engine.state, room2PreviewContext);
}

export { mech as room2PreviewMech };
