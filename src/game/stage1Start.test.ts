/**
 * STAGE 1 도착·시작 (2026-11-11 확정): 브리핑 진입 시각과 「게임 시작」 시각을 이벤트 시각(at)으로 기록한다.
 * 화면은 이 두 값으로 연출 위치를 정한다 (새로고침해도 처음부터 다시 틀지 않음). 시작 권한·규칙은 그대로.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { officialContent } from '../data/officialRoster';
import { createGameEngine, replayEvents, type GameEngine } from './engine';
import { toPublicView } from './publicView';
import { STAGE1_ACTIVE_DEFINITION, withStage1Crossword, type PuzzleDefinition } from './stage1Crossword';
import type { GameCommand, GameContext } from './types';

const HAS_DEF = existsSync(STAGE1_ACTIVE_DEFINITION);
const content = (): GameContext => {
  const base = officialContent();
  if (!HAS_DEF) return base;
  return withStage1Crossword(base, JSON.parse(readFileSync(STAGE1_ACTIVE_DEFINITION, 'utf8')) as PuzzleDefinition).content;
};
const ok = (e: GameEngine, cmd: GameCommand, now: number) => {
  const r = e.dispatch(cmd, now);
  if (!r.ok) throw new Error(`${cmd.type}: ${r.error}`);
  return r;
};

function briefing(c: GameContext): GameEngine {
  const e = createGameEngine(c);
  for (const id of ['b01', 'b02', 's01']) ok(e, { type: 'BOARD', participantId: id }, 100);
  ok(e, { type: 'START_GAME' }, 1000);
  return e;
}

describe('STAGE 1 도착·시작 시각 기록', () => {
  it('START_GAME: 브리핑 진입 시각 = 이벤트 시각, 시작 시각은 아직 없음 (공개 상태에도 같은 값)', () => {
    const c = content();
    const e = briefing(c);
    expect(e.state.stagePhase).toBe('briefing');
    expect(e.state.stageEnteredAt).toBe(1000);
    expect(e.state.stageBegunAt ?? null).toBeNull();
    const v = toPublicView(e.state, c);
    expect([v.stageEnteredAt, v.stageBegunAt]).toEqual([1000, null]);
  });

  it('늦은 참가자 입장은 브리핑 시각을 바꾸지 않는다 (도착 연출이 다시 시작되지 않음)', () => {
    const e = briefing(content());
    ok(e, { type: 'BOARD', participantId: 's02' }, 9000);
    expect(e.state.stageEnteredAt).toBe(1000);
    expect(e.state.stagePhase).toBe('briefing');
  });

  it('BEGIN_STAGE: 시작 시각 기록, 두 번째 「게임 시작」은 거부, 점수·공개 낱말은 그대로', () => {
    const c = content();
    const e = briefing(c);
    const before = { exp: e.state.exp, revealed: e.state.revealedQuestionIds, grants: e.state.grants };
    ok(e, { type: 'BEGIN_STAGE' }, 5000);
    expect(e.state.stagePhase).toBe('playing');
    expect(e.state.stageBegunAt).toBe(5000);
    expect(e.state.stageEnteredAt).toBe(1000);
    expect({ exp: e.state.exp, revealed: e.state.revealedQuestionIds, grants: e.state.grants }).toEqual(before);
    expect(e.dispatch({ type: 'BEGIN_STAGE' }, 5100).ok).toBe(false);
    expect(e.state.stageBegunAt).toBe(5000);
    // 같은 commandId 재전송은 같은 이벤트 (새 기록 없음)
    const e2 = briefing(c);
    const first = ok(e2, { type: 'BEGIN_STAGE', commandId: 'begin-1' } as GameCommand, 6000);
    const again = e2.dispatch({ type: 'BEGIN_STAGE', commandId: 'begin-1' } as GameCommand, 6200);
    expect(again.ok && again.event.seq).toBe(first.ok && first.event.seq);
    expect(e2.state.stageBegunAt).toBe(6000);
  });

  it('참가자 전용 입장(ENTER_STAGE)으로는 STAGE 1 브리핑을 바꿀 수 없다 (개별 입장 취소)', () => {
    const e = briefing(content());
    expect(e.dispatch({ type: 'ENTER_STAGE', participantId: 'b01' }, 2000).ok).toBe(false);
    expect(e.state.stagePhase).toBe('briefing');
  });

  it('재생(새로고침·재접속 복구): 이벤트 로그에서 같은 시각이 다시 나온다', () => {
    const c = content();
    const e = briefing(c);
    ok(e, { type: 'BEGIN_STAGE' }, 5000);
    const { state } = replayEvents(e.events, c);
    expect([state.stageEnteredAt, state.stageBegunAt, state.stagePhase]).toEqual([1000, 5000, 'playing']);
  });

  it.skipIf(!HAS_DEF)('STAGE 1 십자말 낱말은 21개 그대로 (9개 아님), 공개 판 total도 21', () => {
    const c = content();
    expect(c.questions.filter((q) => q.stageId === 1 && q.kind === 'crossword')).toHaveLength(21);
    const e = briefing(c);
    ok(e, { type: 'BEGIN_STAGE' }, 5000);
    expect(toPublicView(e.state, c).crossword?.total).toBe(21);
  });
});
