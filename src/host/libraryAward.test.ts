/**
 * Stage 2 「기억의 도서관」 운영자 정답자 클릭 (2026-11-14): Stage 1처럼 정답자를 누르면 바로 정답이 공개된다.
 * 아직 공개 전이면 [정답 공개 → 점수 지급], 공개 뒤면 [점수 지급]만 (다른 정답자 추가 지급).
 * 지급할 수 없는 사람(연관 회원·이미 받음)이면 정답을 공개하지 않고 이유를 알려 준다.
 */
import { describe, expect, it } from 'vitest';
import { officialContent } from '../data/officialRoster';
import { createGameEngine, isAnswerRevealed } from '../game/engine';
import { libraryAwardCommands } from './libraryAward';

const cmds = (r: ReturnType<typeof libraryAwardCommands>) => { if (!r.ok) throw new Error(r.error); return r.commands; };

function inStage2() {
  const c = officialContent();
  const e = createGameEngine(c);
  for (const id of ['b01', 'b02', 's01']) e.dispatch({ type: 'BOARD', participantId: id });
  e.dispatch({ type: 'START_GAME' });
  e.dispatch({ type: 'START_STAGE', stageId: 2 });
  e.dispatch({ type: 'BEGIN_STAGE' });
  return { c, e };
}

describe('libraryAwardCommands — 정답자 클릭 한 번', () => {
  it('공개 전: 정답 공개 → 점수 지급 순서 (공개 화면에 정답이 먼저, 그다음 +점수)', () => {
    const { c, e } = inStage2();
    const r = libraryAwardCommands(e.state, c, 'b01');
    expect(r).toEqual({ ok: true, commands: [{ type: 'REVEAL_ANSWER' }, { type: 'GRANT_EXP', participantId: 'b01' }] });
    for (const cmd of cmds(r)) expect(e.dispatch(cmd).ok).toBe(true);
    expect(isAnswerRevealed(e.state)).toBe(true);
    expect(e.state.exp.b01).toBe(100);
  });
  it('공개 뒤: 다른 정답자는 점수 지급만', () => {
    const { c, e } = inStage2();
    for (const cmd of cmds(libraryAwardCommands(e.state, c, 'b01'))) e.dispatch(cmd);
    expect(libraryAwardCommands(e.state, c, 's01')).toEqual({ ok: true, commands: [{ type: 'GRANT_EXP', participantId: 's01' }] });
  });
  it('지급할 수 없으면(같은 사람 두 번) 아무 명령도 보내지 않고 이유를 알려 준다 — 정답을 먼저 공개해 버리지 않음', () => {
    const { c, e } = inStage2();
    for (const cmd of cmds(libraryAwardCommands(e.state, c, 'b01'))) e.dispatch(cmd);
    const again = libraryAwardCommands(e.state, c, 'b01');
    expect(again.ok).toBe(false);
    expect(again.ok ? '' : again.error).toMatch(/이미/);
  });
  it('입장하지 않은 사람은 지급 불가 (공개하지 않음)', () => {
    const { c, e } = inStage2();
    const r = libraryAwardCommands(e.state, c, 's09');
    expect(r.ok).toBe(false);
  });
});
