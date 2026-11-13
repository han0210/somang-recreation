/**
 * 단계 사이 로비 (2026-11-06 승인): 스테이지 완료 → 완료 연출 → 모두 자동으로 단계 사이 로비(transit)
 * → 각자 오른쪽 입구로 입장(ENTER_STAGE, 그 사람 위치만 바뀜) → 운영자가 다음 스테이지 브리핑(START_STAGE)
 * → 운영자가 게임 시작(BEGIN_STAGE). 로비에 남은 사람도 시작과 함께 다음 스테이지로 들어가 점수 자격을 유지한다.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { officialContent } from '../data/officialRoster';
import { createGameEngine, replayEvents, type GameEngine } from './engine';
import { participantLocation, toPublicView } from './publicView';
import { STAGE1_ACTIVE_DEFINITION, withStage1Crossword, type PuzzleDefinition } from './stage1Crossword';
import { APPROVED_STAGE_TITLES } from './stageNames';
import type { GameCommand, GameContext } from './types';

const HAS_DEF = existsSync(STAGE1_ACTIVE_DEFINITION);
const content = (): GameContext => {
  const base = officialContent();
  if (!HAS_DEF) return base;
  return withStage1Crossword(base, JSON.parse(readFileSync(STAGE1_ACTIVE_DEFINITION, 'utf8')) as PuzzleDefinition).content;
};
const ok = (e: GameEngine, cmd: GameCommand) => {
  const r = e.dispatch(cmd);
  if (!r.ok) throw new Error(`${cmd.type}: ${r.error}`);
  return r;
};
const fails = (e: GameEngine, cmd: GameCommand) => expect(e.dispatch(cmd).ok).toBe(false);

/** 4명 입장 → 시작 → Stage 1 게임 시작, b01이 점수 1개 */
function stage1(c: GameContext): GameEngine {
  const e = createGameEngine(c);
  for (const id of ['b01', 'b02', 's01', 's02']) ok(e, { type: 'BOARD', participantId: id });
  ok(e, { type: 'START_GAME' });
  ok(e, { type: 'BEGIN_STAGE' });
  return e;
}
/** Stage 1 십자말을 모두 풀어 완료 (첫 낱말은 b01 정답, 나머지는 점수 없이 공개) */
function clearStage1(e: GameEngine, c: GameContext) {
  const ids = c.questions.filter((q) => q.stageId === 1).map((q) => q.id);
  ids.forEach((id, i) => {
    ok(e, { type: 'SELECT_QUESTION', questionId: id });
    ok(e, { type: 'SOLVE_CLUE', questionId: id, participantId: i === 0 ? 'b01' : null });
  });
  ok(e, { type: 'COMPLETE_CROSSWORD' }); // 2026-11-13: 마지막 정답 연출 뒤 운영자 「Stage 1 완료」
}
/** 브리핑 후 Stage 2의 모든 문제를 공개하고 마지막에서 「다음」 = 완료 (첫 문제는 s01 정답) */
function clearStage2(e: GameEngine, c: GameContext, grantee = 's01') {
  ok(e, { type: 'BEGIN_STAGE' });
  const n = c.questions.filter((q) => q.stageId === 2).length;
  for (let i = 0; i < n; i++) {
    ok(e, { type: 'REVEAL_ANSWER' });
    if (i === 0) ok(e, { type: 'GRANT_EXP', participantId: grantee });
    ok(e, { type: 'NEXT_QUESTION' });
  }
}

describe.skipIf(!HAS_DEF)('Stage 1 → 2 단계 사이 로비', () => {
  it('Stage 1 완료: 모두 자동으로 단계 사이 로비(transit, 다음 Stage 2), 별도 출구 조작 없음, 문제 없음', () => {
    const c = content();
    const e = stage1(c);
    clearStage1(e, c);
    expect(e.state.stagePhase).toBe('transit');
    expect(e.state.transitTo).toBe(2);
    expect(e.state.stageId).toBe(1); // 완료한 스테이지 (다음 스테이지는 운영자가 시작해야 들어간다)
    expect(e.state.clearedStageIds).toEqual([1]);
    expect(e.state.currentQuestionId).toBeNull();
    const v = toPublicView(e.state, c);
    expect(v.transit).toEqual({ fromStageId: 1, toStageId: 2, toTitle: APPROVED_STAGE_TITLES[2] });
    expect(v.question).toBeNull();
    for (const id of ['b01', 'b02', 's01', 's02']) expect(participantLocation(v, id)).toBe('transitLobby');
    expect(participantLocation(v, 'b03')).toBe('transitLobby'); // 처음 접속한 사람도 지금 단계의 로비에서 시작
  });

  it('개별 입장: 그 사람만 대기 상태, 공유 진행은 그대로, 중복 입장은 거부(기록 1건), 다른 사람은 계속 자유', () => {
    const c = content();
    const e = stage1(c);
    clearStage1(e, c);
    const before = e.events.length;
    ok(e, { type: 'ENTER_STAGE', participantId: 'b02' });
    expect(e.events.length).toBe(before + 1);
    expect(e.events.at(-1)).toMatchObject({ type: 'ENTER_STAGE', participantId: 'b02', stageId: 2 });
    fails(e, { type: 'ENTER_STAGE', participantId: 'b02' });
    expect(e.events.length).toBe(before + 1);
    expect([e.state.stagePhase, e.state.stageId]).toEqual(['transit', 1]); // 첫 입장자가 진행을 바꾸지 않음
    const v = toPublicView(e.state, c);
    expect(participantLocation(v, 'b02')).toBe('transitEntered');
    expect(participantLocation(v, 's01')).toBe('transitLobby');
    ok(e, { type: 'ENTER_STAGE', participantId: 's01' }); // 다른 사람도 독립적으로
    expect(v.participants.find((p) => p.id === 'b02')!.enteredNext).toBe(true);
  });

  it('늦게 온 사람(처음 로비 미입장)도 단계 사이 입구로 입장하면 참가자가 된다 (공유 진행 변화 없음)', () => {
    const c = content();
    const e = stage1(c);
    clearStage1(e, c);
    expect(e.state.boarded.b05).toBeFalsy();
    ok(e, { type: 'ENTER_STAGE', participantId: 'b05' });
    expect(e.state.boarded.b05).toBe(true);
    expect(e.state.stagePhase).toBe('transit');
    fails(e, { type: 'ENTER_STAGE', participantId: 'nobody' });
  });

  it('로비 중에는 문제·점수·타이머·시작 명령이 거부된다 (완료가 다시 기록되지 않음), 점수 정정은 가능', () => {
    const c = content();
    const e = stage1(c);
    clearStage1(e, c);
    const firstQ = c.questions.find((q) => q.stageId === 1)!.id;
    for (const cmd of [
      { type: 'SELECT_QUESTION', questionId: firstQ }, { type: 'SOLVE_CLUE', questionId: firstQ, participantId: 'b02' },
      { type: 'GRANT_EXP', participantId: 'b02' }, { type: 'NEXT_QUESTION' }, { type: 'REVEAL_ANSWER' }, { type: 'REVEAL_HINT' },
      { type: 'HIDE_ANSWER', questionId: firstQ }, { type: 'BEGIN_STAGE' }, { type: 'START_TIMER' }, { type: 'RESET_TIMER' },
      { type: 'START_GAME' }, { type: 'START_STAGE', stageId: 3 },
    ] as GameCommand[]) fails(e, cmd);
    expect(e.state.clearedStageIds).toEqual([1]);
    const grant = e.state.grants.find((g) => g.participantId === 'b01')!;
    ok(e, { type: 'REVOKE_GRANT', grantId: grant.id }); // 기존 Undo는 그대로
  });

  it('운영자 브리핑 시작(START_STAGE 2): 입장 여부와 관계없이 모두 Stage 2로, 남아 있던 사람도 점수 자격 유지', () => {
    const c = content();
    const e = stage1(c);
    clearStage1(e, c);
    ok(e, { type: 'ENTER_STAGE', participantId: 'b02' }); // b01·s01·s02는 로비에 남음
    ok(e, { type: 'START_STAGE', stageId: 2 });
    expect([e.state.stageId, e.state.stagePhase, e.state.transitTo]).toEqual([2, 'briefing', null]);
    expect(e.state.transitEntered).toEqual({});
    const v = toPublicView(e.state, c);
    expect(v.transit).toBeNull();
    for (const id of ['b01', 'b02', 's01', 's02']) expect(participantLocation(v, id)).toBe('stage');
    fails(e, { type: 'ENTER_STAGE', participantId: 'b01' }); // 로비가 끝나면 개별 입장 명령은 없음
    ok(e, { type: 'BEGIN_STAGE' });
    ok(e, { type: 'GRANT_EXP', participantId: 's02' }); // 로비에 남아 있던 사람
    expect(toPublicView(e.state, c).participants.find((p) => p.id === 's02')!.points).toBe(100);
  });

  it('점수·순위·캐릭터는 로비를 지나도 그대로, 재생해도 같은 상태 (중복 이벤트 없음)', () => {
    const c = content();
    const e = stage1(c);
    clearStage1(e, c);
    const b01 = () => toPublicView(e.state, c).participants.find((p) => p.id === 'b01')!;
    const snap = { points: b01().points, rank: b01().rank, avatar: b01().avatar, seat: b01().seat };
    ok(e, { type: 'ENTER_STAGE', participantId: 'b01' });
    ok(e, { type: 'START_STAGE', stageId: 2 });
    expect({ points: b01().points, rank: b01().rank, avatar: b01().avatar, seat: b01().seat }).toEqual(snap);
    const replayed = replayEvents(e.events, c);
    expect(replayed.events.length).toBe(e.events.length);
    expect(replayed.state).toEqual(e.state);
    // 같은 commandId 재전송은 한 번만 기록
    const e2 = stage1(c);
    clearStage1(e2, c);
    const n = e2.events.length;
    e2.dispatch({ type: 'ENTER_STAGE', participantId: 'b02', commandId: 'x-1' });
    expect(e2.dispatch({ type: 'ENTER_STAGE', participantId: 'b02', commandId: 'x-1' })).toMatchObject({ ok: true, duplicate: true });
    expect(e2.events.length).toBe(n + 1);
  });
});

describe.skipIf(!HAS_DEF)('Stage 2 → 3 단계 사이 로비와 마지막 스테이지', () => {
  function atStage2Transit() {
    const c = content();
    const e = stage1(c);
    clearStage1(e, c);
    ok(e, { type: 'START_STAGE', stageId: 2 });
    clearStage2(e, c);
    return { c, e };
  }
  it('Stage 2 완료(마지막 문제 공개 후 다음) → 단계 사이 로비, 입구 이름은 승인된 「ESCAPE ROOM」 (2026-11-10 최종 이름)', () => {
    const { c, e } = atStage2Transit();
    expect([e.state.stagePhase, e.state.transitTo, e.state.stageId]).toEqual(['transit', 3, 2]);
    expect(e.state.clearedStageIds).toEqual([1, 2]);
    expect(toPublicView(e.state, c).transit).toEqual({ fromStageId: 2, toStageId: 3, toTitle: 'ESCAPE ROOM' });
    ok(e, { type: 'ENTER_STAGE', participantId: 's01' });
    ok(e, { type: 'START_STAGE', stageId: 3 });
    expect([e.state.stageId, e.state.stagePhase]).toEqual([3, 'playing']); // 데모 Stage 3는 브리핑 없음 (기존 콘텐츠 그대로)
    const pts = toPublicView(e.state, c).participants.find((p) => p.id === 's01')!.points;
    expect(pts).toBe(100);
  });
  it('마지막 스테이지(Stage 3) 뒤에는 단계 사이 로비가 없다: 게임 종료는 기존대로', () => {
    const { e } = atStage2Transit();
    ok(e, { type: 'START_STAGE', stageId: 3 });
    fails(e, { type: 'START_STAGE', stageId: 4 as never });
    ok(e, { type: 'FINISH_GAME' });
    expect(e.state.phase).toBe('finished');
    expect(e.state.stagePhase).not.toBe('transit');
  });
});

describe('다음 스테이지가 없는 완료 / 로비 밖의 개별 입장', () => {
  it('Stage 2가 마지막이면(다음 스테이지 없음) 로비 없이 완료 상태', () => {
    const c = officialContent();
    c.questions = c.questions.filter((q) => q.stageId !== 3);
    const e = createGameEngine(c);
    ok(e, { type: 'BOARD', participantId: 'b01' });
    ok(e, { type: 'START_GAME' });
    ok(e, { type: 'START_STAGE', stageId: 2 }); // 복구 경로
    clearStage2(e, c, 'b01');
    expect([e.state.stagePhase, e.state.transitTo]).toEqual(['cleared', null]);
    expect(toPublicView(e.state, c).transit).toBeNull();
  });
  it('처음 로비·스테이지 진행 중에는 ENTER_STAGE 불가 (늦게 온 사람은 기존 BOARD로 참가)', () => {
    const c = officialContent();
    const e = createGameEngine(c);
    fails(e, { type: 'ENTER_STAGE', participantId: 'b01' });
    ok(e, { type: 'BOARD', participantId: 'b01' });
    ok(e, { type: 'START_GAME' });
    fails(e, { type: 'ENTER_STAGE', participantId: 'b02' });
    const v = toPublicView(e.state, c);
    expect(participantLocation(v, 'b01')).toBe('stage');
    expect(participantLocation(v, 'b02')).toBe('stageJoin'); // 진행 중 처음 접속: 지금 스테이지에 참가하기
    ok(e, { type: 'BOARD', participantId: 'b02' });
    expect(participantLocation(toPublicView(e.state, c), 'b02')).toBe('stage');
  });
  it('위치 계산: 처음 로비 / 처음 입장 대기 / 종료', () => {
    const c = officialContent();
    const e = createGameEngine(c);
    ok(e, { type: 'BOARD', participantId: 'b01' });
    let v = toPublicView(e.state, c);
    expect([participantLocation(v, 'b01'), participantLocation(v, 'b02')]).toEqual(['initialEntered', 'initialLobby']);
    ok(e, { type: 'START_GAME' });
    ok(e, { type: 'FINISH_GAME' });
    v = toPublicView(e.state, c);
    expect(participantLocation(v, 'b01')).toBe('finished');
  });
});

describe('최종 스테이지 이름 (2026-11-10 승인)', () => {
  it('STAGE 1 — CROSSWORD · STAGE 2 — SPEED QUIZ · FINAL STAGE — ESCAPE ROOM, 내부 ID는 1·2·3 그대로', async () => {
    const { stageHeading, stageLabel } = await import('./stageNames');
    expect([1, 2, 3].map((id) => stageHeading(id))).toEqual(['STAGE 1 — CROSSWORD', 'STAGE 2 — SPEED QUIZ', 'FINAL STAGE — ESCAPE ROOM']);
    expect(stageLabel(3)).toBe('FINAL STAGE');
  });
});
