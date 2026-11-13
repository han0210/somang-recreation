/**
 * 스테이지 사이 전환 (2026-11-14: 단계 사이 로비 제거).
 * 스테이지 완료 기록 하나로 바로 다음 스테이지에 들어간다: Stage 1 「Stage 1 완료」 → Stage 2 브리핑,
 * Stage 2 마지막 「다음」 → Stage 3. 공개 화면은 완료 연출 → 블랙아웃 → 도착 연출로 보여 준다 (화면 쪽 테스트는 stageHandoff.test).
 * 예전 기록(2026-11-06~11-13: 완료 → 단계 사이 로비 → 개별 입장 → 운영자 START_STAGE)은 그대로 재생된다.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { officialContent } from '../data/officialRoster';
import { createGameEngine, replayEvents, type GameEngine } from './engine';
import { participantLocation, toPublicView } from './publicView';
import { STAGE1_ACTIVE_DEFINITION, withStage1Crossword, type PuzzleDefinition } from './stage1Crossword';
import { APPROVED_STAGE_TITLES } from './stageNames';
import type { GameCommand, GameContext, GameEvent, StageClear } from './types';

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

/** 예전 형식 기록 (2026-11-14 전): 완료 기록에 direct가 없다 → 단계 사이 로비로 복원 */
const legacy = (events: readonly GameEvent[]): GameEvent[] =>
  events.map((x) => {
    const c = (x as { clears?: StageClear }).clears;
    if (!c?.direct) return x;
    const { direct: _d, ...rest } = c;
    return { ...x, clears: rest } as GameEvent;
  });

describe.skipIf(!HAS_DEF)('Stage 1 → 2 바로 이어짐 (단계 사이 로비 없음)', () => {
  it('Stage 1 완료 한 번으로 바로 Stage 2 브리핑: 로비·개별 입장·운영자 시작 없음, 완료 연출용 완성 판은 남는다', () => {
    const c = content();
    const e = stage1(c);
    clearStage1(e, c);
    const done = e.events.at(-1)!;
    expect(done).toMatchObject({ type: 'COMPLETE_CROSSWORD', clears: { stageId: 1, next: { stageId: 2, briefing: true }, direct: true } });
    expect(e.state).toMatchObject({ stageId: 2, stagePhase: 'briefing', transitTo: null, transitEntered: {}, clearedStageIds: [1] });
    expect(e.state.stageEnteredAt).toBe(done.at); // 도착 연출 기준 시각 = 완료 기록 시각 (화면은 완료 연출·블랙아웃 뒤에 도착을 튼다)
    expect(e.events.filter((x) => x.type === 'START_STAGE' || x.type === 'ENTER_STAGE')).toHaveLength(0);
    const v = toPublicView(e.state, c);
    expect(v.transit).toBeNull();
    expect(v.stage?.id).toBe(2);
    expect(v.clearedCrossword).toMatchObject({ solved: 21, total: 21 }); // 완료 연출용 판
    for (const id of ['b01', 'b02', 's01', 's02']) expect(participantLocation(v, id)).toBe('stage');
    expect(participantLocation(v, 'b05')).toBe('stageJoin'); // 처음 접속한 사람은 지금 스테이지에 바로 참가
    fails(e, { type: 'ENTER_STAGE', participantId: 'b02' }); // 입구 입장 없음
    fails(e, { type: 'COMPLETE_CROSSWORD' }); // 완료는 한 번
    fails(e, { type: 'START_STAGE', stageId: 2 }); // 이미 Stage 2
  });

  it('Stage 2 브리핑 → 운영자 「게임 시작」만, 점수·순위·캐릭터 유지, 늦은 참가는 BOARD, 재생해도 같은 상태', () => {
    const c = content();
    const e = stage1(c);
    clearStage1(e, c);
    const b01 = () => toPublicView(e.state, c).participants.find((p) => p.id === 'b01')!;
    expect(b01().points).toBe(100);
    ok(e, { type: 'BOARD', participantId: 'b05' }); // 늦은 참가
    ok(e, { type: 'BEGIN_STAGE' });
    expect(e.state.stagePhase).toBe('playing');
    ok(e, { type: 'GRANT_EXP', participantId: 'b05' });
    expect(toPublicView(e.state, c).participants.find((p) => p.id === 'b05')!.points).toBe(100);
    expect(b01().points).toBe(100);
    const replayed = replayEvents(e.events, c);
    expect(replayed.events.length).toBe(e.events.length);
    expect(replayed.state).toEqual(e.state);
  });

  it('점수 정정(Undo)은 전환 뒤에도 그대로', () => {
    const c = content();
    const e = stage1(c);
    clearStage1(e, c);
    const grant = e.state.grants.find((g) => g.participantId === 'b01')!;
    ok(e, { type: 'REVOKE_GRANT', grantId: grant.id });
    expect(toPublicView(e.state, c).participants.find((p) => p.id === 'b01')!.points).toBe(0);
  });
});

describe.skipIf(!HAS_DEF)('Stage 2 → 3 바로 이어짐과 마지막 스테이지', () => {
  function atStage3() {
    const c = content();
    const e = stage1(c);
    clearStage1(e, c);
    clearStage2(e, c);
    return { c, e };
  }
  it('Stage 2 완료(마지막 문제 공개 후 「다음」) → 바로 Stage 3, 완료 기록 한 번, 점수 유지', () => {
    const { c, e } = atStage3();
    expect(e.events.at(-1)).toMatchObject({ type: 'NEXT_QUESTION', clears: { stageId: 2, next: { stageId: 3 }, direct: true } });
    expect([e.state.stageId, e.state.stagePhase, e.state.transitTo]).toEqual([3, 'playing', null]); // 데모 Stage 3는 브리핑 없음 (기존 콘텐츠 그대로)
    expect(e.state.clearedStageIds).toEqual([1, 2]);
    const v = toPublicView(e.state, c);
    expect(v.transit).toBeNull();
    expect(v.participants.find((p) => p.id === 's01')!.points).toBe(100);
    expect(e.events.filter((x) => x.type === 'START_STAGE' || x.type === 'ENTER_STAGE')).toHaveLength(0);
    expect(replayEvents(e.events, c).state).toEqual(e.state);
  });
  it('마지막 스테이지(Stage 3) 뒤에는 다음 스테이지가 없다: 게임 종료는 기존대로', () => {
    const { e } = atStage3();
    fails(e, { type: 'START_STAGE', stageId: 4 as never });
    ok(e, { type: 'FINISH_GAME' });
    expect(e.state.phase).toBe('finished');
  });
});

describe.skipIf(!HAS_DEF)('운영자 복구: 다음 스테이지 수동 시작은 그대로', () => {
  it('Stage 1 진행 중 「복구: STAGE 2 수동 시작」(START_STAGE 2) → Stage 2 브리핑 (완료 기록 없이)', () => {
    const c = content();
    const e = stage1(c);
    ok(e, { type: 'START_STAGE', stageId: 2 });
    expect([e.state.stageId, e.state.stagePhase]).toEqual([2, 'briefing']);
    expect(e.state.clearedStageIds).toEqual([]);
  });
});

describe.skipIf(!HAS_DEF)('예전 기록 복원 (2026-11-14 전: 완료 → 단계 사이 로비)', () => {
  /** 예전 형식으로 Stage 1까지 완료한 기록 (완료 기록에 direct 없음) */
  function legacyStage1() {
    const c = content();
    const e = stage1(c);
    clearStage1(e, c);
    return { c, e: createGameEngine(c, legacy(e.events)) };
  }
  it('direct 없는 완료 기록은 예전처럼 단계 사이 로비로 복원된다 (기록은 하나도 버리지 않음)', () => {
    const { c, e } = legacyStage1();
    expect(e.state).toMatchObject({ stageId: 1, stagePhase: 'transit', transitTo: 2, clearedStageIds: [1] });
    expect(toPublicView(e.state, c).transit).toEqual({ fromStageId: 1, toStageId: 2, toTitle: APPROVED_STAGE_TITLES[2] });
    expect(e.events.at(-1)).toMatchObject({ type: 'COMPLETE_CROSSWORD' });
    expect((e.events.at(-1) as { clears: StageClear }).clears.direct).toBeUndefined();
  });
  it('예전 로비 기록의 개별 입장·운영자 시작도 그대로 이어지고, 다시 불러와도 같은 상태', () => {
    const { c, e } = legacyStage1();
    ok(e, { type: 'ENTER_STAGE', participantId: 'b02' });
    ok(e, { type: 'ENTER_STAGE', participantId: 'b05' }); // 늦게 온 사람도 입구로 참가
    expect(e.state.boarded.b05).toBe(true);
    fails(e, { type: 'BEGIN_STAGE' }); // 로비 중에는 진행 명령 거부 (예전 규칙 그대로)
    ok(e, { type: 'START_STAGE', stageId: 2 });
    expect([e.state.stageId, e.state.stagePhase, e.state.transitTo]).toEqual([2, 'briefing', null]);
    ok(e, { type: 'BEGIN_STAGE' });
    ok(e, { type: 'GRANT_EXP', participantId: 's02' });
    const replayed = replayEvents(e.events, c);
    expect(replayed.events.length).toBe(e.events.length);
    expect(replayed.state).toEqual(e.state);
  });
  it('예전 형식의 Stage 2 완료(direct 없는 「다음」)도 로비로 복원된다', () => {
    const c = content();
    const e = stage1(c);
    clearStage1(e, c);
    clearStage2(e, c);
    const old = createGameEngine(c, legacy(e.events));
    // Stage 1 완료도 예전 형식이 되면 Stage 2 기록들은 로비 중이라 거부된다 → Stage 2 완료만 예전 형식으로
    const mixed = e.events.map((x) => ((x as { clears?: StageClear }).clears?.stageId === 2 ? legacy([x])[0]! : x));
    const r = createGameEngine(c, mixed);
    expect(r.events.length).toBe(e.events.length);
    expect(r.state).toMatchObject({ stageId: 2, stagePhase: 'transit', transitTo: 3, clearedStageIds: [1, 2] });
    expect(old.state.stagePhase).toBe('transit'); // Stage 1 완료가 예전 형식이면 그 뒤는 예전 로비 흐름
  });
});

describe('다음 스테이지가 없는 완료 / 개별 입장 명령', () => {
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
  it('처음 로비·스테이지 진행 중에는 ENTER_STAGE 불가 (늦게 온 사람은 BOARD로 참가)', () => {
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
