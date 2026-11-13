/**
 * STAGE 2 「기억의 도서관」 진행 테스트 (공식 명단 + 데모 콘텐츠, 엔진·공개 상태·서버 권한).
 * 확정 규칙: GAME_DESIGN.md Stage 2 / RULES.md / FUNCTIONS.md FR-031·033·035, LOBBY_GAME_FLOW.md 1.6.
 */
import { describe, expect, it } from 'vitest';
import { officialContent } from '../data/officialRoster';
import { type AppendInput, type GameRepository, handleGameCommand } from '../server/commandService';
import { validateGameContent } from '../server/contentSeed';
import { handleParticipantJoin } from '../server/participantJoin';
import { memoryJoinRepo } from '../server/testing/memoryJoinRepo';
import { createGameEngine, type GameEngine } from './engine';
import { toPublicView } from './publicView';
import { isLibraryStage } from './stage2';
import type { GameCommand, GameContext, GameEvent, Question } from './types';

const content = (): GameContext => officialContent();
const s2 = (c: GameContext) => c.questions.filter((q) => q.stageId === 2);

/** 공식 명단 일부 입장 → 모험 시작 → Stage 1 수동 출발(복구 경로)로 Stage 2 브리핑까지 */
function atStage2(c = content()): GameEngine {
  const e = createGameEngine(c);
  for (const id of ['b01', 'b02', 's02', 's03']) expect(e.dispatch({ type: 'BOARD', participantId: id }).ok).toBe(true);
  expect(e.dispatch({ type: 'START_GAME' }).ok).toBe(true);
  expect(e.dispatch({ type: 'START_STAGE', stageId: 2 }).ok).toBe(true);
  return e;
}
function playing(c = content()): GameEngine {
  const e = atStage2(c);
  expect(e.dispatch({ type: 'BEGIN_STAGE' }).ok).toBe(true);
  return e;
}

describe('Stage 2 진입·브리핑', () => {
  it('Stage 2는 도서관 스테이지 (순서 진행), 다른 스테이지는 아님', () => {
    const c = content();
    expect(isLibraryStage(c.stages.find((s) => s.id === 2))).toBe(true);
    expect(isLibraryStage(c.stages.find((s) => s.id === 1))).toBe(false);
    expect(isLibraryStage(c.stages.find((s) => s.id === 3))).toBe(false);
    expect(isLibraryStage({ id: 2, mode: 'crossword' })).toBe(false);
  });
  it('도착하면 미션 브리핑 (확정 문구), 게임 시작 전에는 정답 공개·점수·다음 문제 불가', () => {
    const c = content();
    const e = atStage2(c);
    const v = toPublicView(e.state, c);
    expect(v.stage).toMatchObject({ id: 2, title: 'SPEED QUIZ' }); // 예전 콘텐츠 제목이어도 화면에는 승인된 최종 이름
    expect(v.stagePhase).toBe('briefing');
    expect(v.stage?.briefing).toEqual({ headline: '잠겨버린 기억의 문', lines: ['소망호가 거대한 도서관의 닫힌 문 앞에 멈췄습니다.', '소망부의 추억이 담긴 퀴즈를 풀어 기억의 문을 열어주세요!'] });
    for (const cmd of [{ type: 'GRANT_EXP', participantId: 'b01' }, { type: 'NEXT_QUESTION' }] as GameCommand[]) expect(e.dispatch(cmd).ok).toBe(false);
    expect(e.dispatch({ type: 'BEGIN_STAGE' }).ok).toBe(true);
    expect(toPublicView(e.state, c).stagePhase).toBe('playing');
  });
  it('Stage 1을 모두 풀면 단계 사이 로비 → 운영자 브리핑 시작으로 Stage 2 브리핑 (2026-11-06)', () => {
    const c = content();
    const e = createGameEngine(c);
    e.dispatch({ type: 'BOARD', participantId: 'b01' });
    e.dispatch({ type: 'START_GAME' });
    e.dispatch({ type: 'BEGIN_STAGE' });
    for (const q of c.questions.filter((x) => x.stageId === 1)) {
      e.dispatch({ type: 'SELECT_QUESTION', questionId: q.id });
      expect(e.dispatch({ type: 'SOLVE_CLUE', questionId: q.id, participantId: null }).ok).toBe(true);
    }
    expect(e.state.stagePhase).toBe('playing'); // 마지막 정답 연출 (2026-11-13)
    expect(e.dispatch({ type: 'COMPLETE_CROSSWORD' }).ok).toBe(true);
    expect(e.state).toMatchObject({ stageId: 1, stagePhase: 'transit', transitTo: 2, currentQuestionId: null });
    expect(e.dispatch({ type: 'START_STAGE', stageId: 2 }).ok).toBe(true);
    expect(e.state).toMatchObject({ stageId: 2, stagePhase: 'briefing', currentQuestionId: s2(c)[0]!.id });
  });
});

describe('Stage 2 문제 진행 (4지선다, 운영자 공개)', () => {
  it('문제 문장·보기 4개·진행도는 공개, 정답은 공개 전까지 없다', () => {
    const c = content();
    const e = playing(c);
    const v = toPublicView(e.state, c);
    const q = s2(c)[0]!;
    expect(v.question).toMatchObject({ id: q.id, prompt: q.prompt, choices: q.choices });
    expect(v.question!.choices).toHaveLength(4);
    expect(v.answer).toBeNull();
    expect(JSON.stringify(v.question)).not.toMatch(/"answer"|correct/i);
    expect([v.numberInStage, v.stageQuestionCount]).toEqual([1, s2(c).length]);
  });
  it('정답 공개 → view.answer가 보기 중 하나, 점수·진행은 바뀌지 않음', () => {
    const c = content();
    const e = playing(c);
    const before = toPublicView(e.state, c);
    expect(e.dispatch({ type: 'REVEAL_ANSWER' }).ok).toBe(true);
    const v = toPublicView(e.state, c);
    expect(v.question!.choices).toContain(v.answer);
    expect(v.question!.choices!.indexOf(v.answer!)).toBe(s2(c)[0]!.choices!.indexOf(s2(c)[0]!.answer));
    expect(v.participants.map((p) => p.points)).toEqual(before.participants.map((p) => p.points));
    expect(v.numberInStage).toBe(1);
    expect(e.dispatch({ type: 'REVEAL_ANSWER' }).ok).toBe(false); // 두 번 공개 불가
  });
  it('점수: 정답자마다 +100, 같은 사람 중복 불가, 미입장 불가, 취소(Undo)하면 원래대로', () => {
    const c = content();
    const e = playing(c);
    e.dispatch({ type: 'REVEAL_ANSWER' });
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'b01' }).ok).toBe(true);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 's03' }).ok).toBe(true);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'b01' }).ok).toBe(false);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'b05' }).ok).toBe(false); // 미입장
    const pts = (id: string) => toPublicView(e.state, c).participants.find((p) => p.id === id)!.points;
    expect([pts('b01'), pts('s03')]).toEqual([100, 100]);
    expect(e.dispatch({ type: 'REVOKE_GRANT', grantId: e.state.grants[0]!.id }).ok).toBe(true);
    expect(pts('b01')).toBe(0);
  });
  it('다음 문제: 정답 공개 없이도 넘어갈 수 있고, 문제가 바뀌면 타이머는 멈춘 기본값으로', () => {
    const c = content();
    const e = playing(c);
    expect(e.dispatch({ type: 'START_TIMER' }, 1000).ok).toBe(true);
    expect(e.dispatch({ type: 'NEXT_QUESTION' }).ok).toBe(true);
    expect(e.state.currentQuestionId).toBe(s2(c)[1]!.id);
    expect(e.state.timer).toBeNull();
    expect(toPublicView(e.state, c).numberInStage).toBe(2);
  });
  it('타이머는 정보용: 0초가 되어도 점수 지급·진행이 그대로 가능', () => {
    const c = content();
    const e = playing(c);
    e.dispatch({ type: 'START_TIMER' }, 0);
    expect(e.dispatch({ type: 'START_TIMER' }, 40_000).ok).toBe(false); // 이미 진행 중(시간 종료)
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'b02' }, 40_000).ok).toBe(true);
    expect(e.dispatch({ type: 'NEXT_QUESTION' }, 40_000).ok).toBe(true);
  });
});

describe('Stage 2 완료 → 기억의 문 → 단계 사이 로비', () => {
  function toLast(e: GameEngine, c: GameContext) {
    for (let i = 1; i < s2(c).length; i++) expect(e.dispatch({ type: 'NEXT_QUESTION' }).ok).toBe(true);
    expect(e.state.currentQuestionId).toBe(s2(c).at(-1)!.id);
  }
  it('마지막 문제는 정답 공개 전에는 완료할 수 없다', () => {
    const c = content();
    const e = playing(c);
    toLast(e, c);
    const r = e.dispatch({ type: 'NEXT_QUESTION' });
    expect(r.ok).toBe(false);
    expect(r.ok ? '' : r.error).toMatch(/정답을 공개/);
    expect(e.state.stageId).toBe(2);
  });
  it('마지막 문제 정답 공개 후 「다음」: 완료가 한 번 기록되고 단계 사이 로비로 (Stage 3는 운영자가 시작)', () => {
    const c = content();
    const e = playing(c);
    toLast(e, c);
    e.dispatch({ type: 'REVEAL_ANSWER' });
    e.dispatch({ type: 'GRANT_EXP', participantId: 's02' });
    expect(e.dispatch({ type: 'NEXT_QUESTION', commandId: 'finish-s2' }).ok).toBe(true);
    expect(e.events.at(-1)).toMatchObject({ type: 'NEXT_QUESTION', toQuestionId: null, clears: { stageId: 2, next: { stageId: 3 } } });
    expect(e.state.clearedStageIds).toEqual([2]);
    expect(e.state).toMatchObject({ stageId: 2, stagePhase: 'transit', transitTo: 3 });
    expect(e.dispatch({ type: 'NEXT_QUESTION', commandId: 'finish-s2' })).toMatchObject({ ok: true, duplicate: true }); // 재전송
    expect(e.events.filter((x) => x.type === 'NEXT_QUESTION' && x.clears)).toHaveLength(1);
    // 재접속·새로고침: 같은 상태, 점수 유지
    const replay = createGameEngine(c, e.events);
    expect(replay.state).toEqual(e.state);
    expect(toPublicView(replay.state, c).participants.find((p) => p.id === 's02')!.points).toBe(100);
  });
  it('다음 스테이지가 없으면 완료 상태로 남는다 (자동 종료 없음)', () => {
    const base = content();
    const c: GameContext = { ...base, stages: base.stages.filter((s) => s.id !== 3), questions: base.questions.filter((q) => q.stageId !== 3) };
    const e = playing(c);
    toLast(e, c);
    e.dispatch({ type: 'REVEAL_ANSWER' });
    expect(e.dispatch({ type: 'NEXT_QUESTION' }).ok).toBe(true);
    expect(e.state).toMatchObject({ phase: 'playing', stageId: 2, stagePhase: 'cleared', currentQuestionId: null, clearedStageIds: [2] });
    expect(e.dispatch({ type: 'NEXT_QUESTION' }).ok).toBe(false);
  });
  it('Stage 3(순서 진행 보스 데모)의 마지막 문제는 예전처럼 거부 (Stage 2에만 적용)', () => {
    const c = content();
    const e = playing(c);
    expect(e.dispatch({ type: 'START_STAGE', stageId: 3 }).ok).toBe(true);
    const s3 = c.questions.filter((q) => q.stageId === 3);
    for (let i = 1; i < s3.length; i++) e.dispatch({ type: 'NEXT_QUESTION' });
    e.dispatch({ type: 'REVEAL_ANSWER' });
    expect(e.dispatch({ type: 'NEXT_QUESTION' }).ok).toBe(false);
  });
});

describe('이미지 문제·콘텐츠 검증', () => {
  const imageQ: Question = { id: 's2-img', stageId: 2, kind: 'image', difficulty: 'normal', prompt: '이 사진은 어느 행사일까요?', answer: '수련회', choices: ['수련회', '체육대회', '성탄 예배', '야유회'], imageUrl: '/assets/test/photo.png' };
  it('이미지 주소와 보기는 공개, 정답은 공개 전까지 없음', () => {
    const base = content();
    const c: GameContext = { ...base, questions: [...base.questions.filter((q) => q.stageId !== 2), imageQ, ...s2(base)] };
    const e = playing(c);
    const v = toPublicView(e.state, c);
    expect(v.question).toMatchObject({ id: 's2-img', kind: 'image', imageUrl: '/assets/test/photo.png', choices: imageQ.choices });
    expect(v.answer).toBeNull();
  });
  it('서버 등록 전 검증: Stage 2 보기는 띄어쓰기 허용, 4개·정답 1개 필수, 보기 없으면 경고', () => {
    const base = content();
    expect(validateGameContent(base).errors).toEqual([]);
    const withQ = (q: Question) => validateGameContent({ ...base, questions: [...base.questions, q] });
    expect(withQ({ ...imageQ, choices: ['수련회', '체육 대회', '성탄 예배', '야유회'] }).errors).toEqual([]);
    expect(withQ({ ...imageQ, choices: ['수련회', '체육대회', '야유회'] }).errors.join()).toMatch(/4개/);
    expect(withQ({ ...imageQ, choices: ['체육대회', '성탄 예배', '야유회', '소풍'] }).errors.join()).toMatch(/정확히 한 번/);
    expect(withQ({ ...imageQ, choices: undefined }).warnings.join()).toMatch(/보기\(choices\)가 없습니다/);
    expect(withQ({ ...imageQ, imageUrl: undefined }).warnings.join()).toMatch(/이미지 주소가 없습니다/);
  });
});

describe('서버 권한 (game-command, participant-join)', () => {
  const SESSION = '11111111-1111-4111-8111-111111111111';
  function repo(c: GameContext) {
    const events: GameEvent[] = [];
    const r: GameRepository = {
      loadContent: async () => c,
      loadEvents: async () => [...events],
      async appendEvent({ event }: AppendInput) {
        if (events.some((x) => x.seq === event.seq || (event.commandId && x.commandId === event.commandId))) return 'conflict';
        events.push(event);
        return 'ok';
      },
      async resetSession() { events.length = 0; },
      async revokeDevices() { return 0; },
    };
    return { r, events };
  }
  const send = (r: GameRepository, command: GameCommand, isOperator = true) =>
    handleGameCommand({ userId: isOperator ? 'op' : 'someone', isOperator, payload: { sessionId: SESSION, command }, now: 1 }, r);

  it('게임 시작·정답 공개·점수·다음 문제·타이머는 운영자만 (비운영자 403, 기록 없음)', async () => {
    const { r, events } = repo(content());
    for (const [i, cmd] of ([{ type: 'BOARD', participantId: 'b01' }, { type: 'START_GAME' }, { type: 'START_STAGE', stageId: 2 }] as GameCommand[]).entries()) {
      expect((await send(r, { ...cmd, commandId: `c${i}` })).status).toBe(200);
    }
    const n = events.length;
    for (const cmd of [{ type: 'BEGIN_STAGE' }, { type: 'REVEAL_ANSWER' }, { type: 'GRANT_EXP', participantId: 'b01' }, { type: 'NEXT_QUESTION' }, { type: 'START_TIMER' }] as GameCommand[]) {
      expect((await send(r, { ...cmd, commandId: `x-${cmd.type}` }, false)).status).toBe(403);
    }
    expect(events).toHaveLength(n);
    expect((await send(r, { type: 'BEGIN_STAGE', commandId: 'b1' })).status).toBe(200);
    expect((await send(r, { type: 'REVEAL_ANSWER', commandId: 'r1' })).status).toBe(200);
  });
  it('참가자 함수로는 정답 공개·점수·진행 명령을 보낼 수 없다', async () => {
    const { repo: jr, events } = memoryJoinRepo(content());
    for (const action of ['REVEAL_ANSWER', 'GRANT_EXP', 'NEXT_QUESTION', 'reveal', 'command']) {
      const res = await handleParticipantJoin({ payload: { sessionId: SESSION, action, participantId: 'b01' }, now: 1 }, jr);
      expect(res.status).toBe(400);
    }
    expect(events).toHaveLength(0);
  });
});
