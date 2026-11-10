/**
 * ROOM 1 디자인 미리보기용 상태 만들기 (순수 함수, 서버·세션과 무관).
 * 실제 엔진에 "ROOM 1까지 가는 명령 + 고른 진행 상태" 명령을 넣어 공개 화면 상태(PublicView)를 만든다.
 * 운영 화면과 같은 PhotoRoomScreen이 이 상태를 그대로 그린다.
 */
import { withPhotoRoom } from '../game/escape';
import { ctxEscape, TEST_SCRIPT } from '../game/escapeFixtures';
import { createGameEngine } from '../game/engine';
import { maskPuzzleId, passwordPuzzleId, type PhotoRoom } from '../game/photoRoom';
import { type PublicView, toPublicView } from '../game/publicView';
import type { GameCommand, GameContext, Participant } from '../game/types';

export type Room1PreviewStep =
  | { kind: 'start' } // 처음 (가면 5개 모두 가려짐)
  | { kind: 'wrongMask' } // 가면 1번 오답 제출
  | { kind: 'masks'; solved: number } // 가면 n개 맞춤
  | { kind: 'wrongPassword' } // 가면 모두 맞춘 뒤 비밀번호 오답
  | { kind: 'open' }; // 비밀번호 정답 → 문 열림·원본 사진

/** 미리보기 컨텍스트: 테스트 대본(가상)의 챕터 1에 사진 방 설정을 붙인다. 방의 챕터는 대본 챕터 1로 맞춘다 */
export function room1PreviewContext(room: PhotoRoom): GameContext {
  const chapterId = TEST_SCRIPT.chapters[0]!.id;
  return { ...ctxEscape, participants: PREVIEW_PARTICIPANTS, escape: withPhotoRoom(TEST_SCRIPT, { ...room, chapterId }) };
}

/** 미리보기 참가자: 테스트 명단(가상 3명) + 미리보기용 가상 3명 = 6명. 순위판 TOP 5·힌트 요청자를 채우는 용도 (실제 멤버 아님) */
const PREVIEW_EXTRA: Participant[] = [
  { id: 'pv4', name: '최바람', seat: 3, avatar: ctxEscape.participants[0]!.avatar },
  { id: 'pv5', name: '정노을', seat: 4, avatar: ctxEscape.participants[0]!.avatar },
  { id: 'pv6', name: '한새벽', seat: 5, avatar: ctxEscape.participants[0]!.avatar },
];
const PREVIEW_PARTICIPANTS = [...ctxEscape.participants, ...PREVIEW_EXTRA];
const PREVIEW_PLAYERS = PREVIEW_PARTICIPANTS.slice(0, 6).map((p) => p.id);

/** ROOM 1 조사 단계까지 (Stage 1·2는 수동 출발로 건너뜀) */
const TO_ROOM1: GameCommand[] = [
  ...PREVIEW_PLAYERS.map((id) => ({ type: 'BOARD', participantId: id }) as GameCommand),
  { type: 'START_GAME' },
  // 순위판 TOP 5가 처음부터 다 차도록 Stage 1에서 5명에게 기존 지급(문제 점수) 한 번씩 — 미리보기 전용 (공동 순위도 보임)
  ...PREVIEW_PLAYERS.slice(1, 6).map((id) => ({ type: 'GRANT_EXP', participantId: id }) as GameCommand),
  { type: 'START_STAGE', stageId: 2 }, { type: 'START_STAGE', stageId: 3 },
  { type: 'ESCAPE_ADVANCE', toStep: 1 }, { type: 'ESCAPE_ADVANCE', toStep: 2 },
];

export function room1PreviewCommands(room: PhotoRoom, step: Room1PreviewStep): GameCommand[] {
  const masks = room.masks.filter((m) => typeof m.answer === 'string' && m.answer);
  // 가면 i번째 정답자 = 미리보기 참가자를 돌아가며 (정답 EXP가 순위판에 보이도록)
  const credit = (i: number) => PREVIEW_PLAYERS[i % PREVIEW_PLAYERS.length]!;
  const hint = (hintNo: number, by: string): GameCommand => ({ type: 'ESCAPE_ROOM_HINT', roomId: room.id, hintNo, participantId: by });
  // 가면 2개째부터 힌트 3번(1번 가면 정답자 요청), 4개째부터 힌트 1번(2번 가면 정답자 요청)을 공개해 둔다 — 순서 자유 공개 확인용
  const solve = (n: number) => masks.slice(0, n).flatMap((m, i) => {
    const out: GameCommand[] = [{ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: maskPuzzleId(room, m.no), answer: m.answer!, participantId: credit(i) }];
    if (i === 1 && room.clues.length >= 3) out.push(hint(3, credit(0)));
    if (i === 3 && room.clues.length >= 1) out.push(hint(1, credit(1)));
    return out;
  });
  const wrong = (puzzleId: string, answer: string): GameCommand => ({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId, answer });
  // 가면 오답: 보기 이름 중 1번 가면의 정답이 아닌 이름 / 비밀번호 오답: 정답과 다른 같은 길이 숫자
  const first = room.masks[0]!;
  const wrongName = room.names.find((n) => n !== first.answer) ?? room.names[0] ?? '';
  const pw = room.password.answer ?? '00000';
  const wrongPw = [...pw].map((d) => String((Number(d) + 1) % 10)).join('');
  switch (step.kind) {
    case 'start': return TO_ROOM1;
    case 'wrongMask': return [...TO_ROOM1, wrong(maskPuzzleId(room, first.no), wrongName)];
    case 'masks': return [...TO_ROOM1, ...solve(step.solved)];
    case 'wrongPassword': return [...TO_ROOM1, ...solve(masks.length), wrong(passwordPuzzleId(room), wrongPw)];
    case 'open': return [...TO_ROOM1, ...solve(masks.length), { type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: passwordPuzzleId(room), answer: room.password.answer ?? '', participantId: credit(2) }];
  }
}

/** 고른 단계의 공개 화면 상태. 실패한 명령은 errors로 알려 준다 (설정이 미확인이면 일부 단계가 불가능할 수 있음) */
export function room1PreviewView(room: PhotoRoom, step: Room1PreviewStep, now = 0): { view: PublicView; ctx: GameContext; errors: string[] } {
  const ctx = room1PreviewContext(room);
  const engine = createGameEngine(ctx);
  const errors: string[] = [];
  for (const cmd of room1PreviewCommands(room, step)) {
    const r = engine.dispatch(cmd, now);
    if (!r.ok) errors.push(`${cmd.type}: ${r.error}`);
  }
  return { view: toPublicView(engine.state, ctx), ctx, errors };
}
