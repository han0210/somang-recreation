/**
 * Stage 3 운영자 「다음」 한 번에 갈 단계 (순수 함수, 테스트 대상, 2026-11-14).
 *
 * 사용자 결정: ROOM 1·2·3 사이 전환 장면(해결·이동·장애물 단계 화면)은 보여 주지 않는다 → 방 완료 → 문 닫힘 → 다음 방에서 문 열림 (블랙아웃 없음).
 * 서버 대본(12단계)과 진행 규칙(ESCAPE_ADVANCE는 한 칸씩, 방을 풀어야 진행)은 그대로 두고,
 * 운영자 화면이 다음 「멈출 단계」까지 한 칸씩 이어서 보낸다. 서버가 한 칸이라도 거절하면 거기서 멈춘다.
 *
 * 멈출 단계: 방 조사 단계, ROOM 3 대기(미션 안내판이 있는 장애물 단계), 엔딩.
 * 사이 단계(해결·이동·그 밖의 장애물)는 공개 화면에서 검은 화면으로만 지나간다.
 */
import type { EscapeStep } from '../game/escapeTypes';
import type { CommandResult, GameCommand } from '../game/types';

/** 운영자 다음 버튼이 쓰는 값: 멈출 단계 제목, 막힌 이유(없으면 null), 실행 */
export interface Stage3Jump {
  title: string;
  blocked: string | null;
  run: () => Promise<void>;
}

/**
 * @param steps 대본 단계
 * @param from 지금 단계 위치
 * @param waitingChapterIds 장애물 단계에서 대기 화면을 보이는 챕터 (ROOM 3가 있는 챕터)
 * @returns 멈출 단계 위치. 더 갈 곳이 없으면 null
 */
export function stage3JumpTarget(steps: readonly Pick<EscapeStep, 'kind' | 'chapterId'>[], from: number, waitingChapterIds: readonly string[]): number | null {
  for (let i = from + 1; i < steps.length; i++) {
    const s = steps[i]!;
    if (s.kind === 'investigation' || s.kind === 'ending') return i;
    if (s.kind === 'obstacle' && s.chapterId && waitingChapterIds.includes(s.chapterId)) return i;
  }
  return null;
}

/**
 * 지금 단계 다음 칸부터 target까지 ESCAPE_ADVANCE를 한 칸씩 순서대로 보낸다.
 * 각 명령은 서버가 따로 검증한다 (권한·「방을 풀어야 진행」). 하나라도 거절되면 거기서 멈추고 그 결과를 돌려준다.
 * 중간에 멈춰도 다시 누르면 지금 위치에서 다음 멈출 단계까지 이어 간다 (stage3JumpTarget이 사이 단계에서도 다음 방을 찾음).
 */
export async function advanceStage3(dispatch: (cmd: GameCommand) => CommandResult | Promise<CommandResult>, from: number, target: number): Promise<CommandResult | null> {
  let last: CommandResult | null = null;
  for (let to = from + 1; to <= target; to++) {
    last = await dispatch({ type: 'ESCAPE_ADVANCE', toStep: to });
    if (!last.ok) return last;
  }
  return last;
}
