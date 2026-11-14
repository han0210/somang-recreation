/**
 * Stage 2 「기억의 도서관」 운영자 정답자 클릭 (2026-11-14): Stage 1처럼 정답자를 누르면 바로 정답이 공개된다.
 * 순수 함수 — 보낼 명령만 정하고, 규칙은 엔진(validateCommand)으로 미리 확인한다 (서버가 다시 검사).
 * - 정답 공개 전: [REVEAL_ANSWER, GRANT_EXP] — 공개 화면에 정답이 먼저 나오고 그다음 +점수
 * - 공개 뒤: [GRANT_EXP] — 다른 정답자 추가 지급
 * - 그 사람에게 지급할 수 없으면(미입장·연관 회원·이미 받음) 아무 명령도 보내지 않는다 → 정답을 잘못 공개하지 않음
 */
import { isAnswerRevealed, validateCommand } from '../game/engine';
import type { GameCommand, GameContext, GameState } from '../game/types';

export function libraryAwardCommands(state: GameState, ctx: GameContext, participantId: string): { ok: true; commands: GameCommand[] } | { ok: false; error: string } {
  const grant: GameCommand = { type: 'GRANT_EXP', participantId };
  const check = validateCommand(state, grant, ctx);
  if (!check.ok) return { ok: false, error: check.error };
  if (isAnswerRevealed(state)) return { ok: true, commands: [grant] };
  const reveal: GameCommand = { type: 'REVEAL_ANSWER' };
  const canReveal = validateCommand(state, reveal, ctx);
  if (!canReveal.ok) return { ok: false, error: canReveal.error };
  return { ok: true, commands: [reveal, grant] };
}
