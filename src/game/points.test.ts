/**
 * 점수 체계 (2026-11-03): 정답 1건 = 100점, 레벨 없음, 점수 순위(공동 순위 1-1-3), 1·2·3위 시상 묶음.
 * 내부 이벤트·상태 이름(GRANT_EXP, state.exp)은 저장된 기록 호환을 위해 그대로이며, 값의 의미가 곧 점수다.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from './config';
import { GAME_CONTEXT } from '../data';
import { createGameEngine } from './engine';
import { normalizePublicView, type PublicView, toPublicView } from './publicView';
import { prizeGroups } from './ranking';
import type { GameContext } from './types';

const ctx: GameContext = GAME_CONTEXT; // 데모: Stage 1 십자말 6개 + Stage 2 일반 문제
const s1 = ctx.questions.filter((q) => q.stageId === 1).map((q) => q.id);

function inStage1(ids = ['p01', 'p02', 'p03', 'p04']) {
  const e = createGameEngine(ctx);
  for (const id of ids) e.dispatch({ type: 'BOARD', participantId: id });
  e.dispatch({ type: 'START_GAME' });
  e.dispatch({ type: 'BEGIN_STAGE' });
  return e;
}
const solve = (e: ReturnType<typeof inStage1>, id: string, who: string | null) => {
  e.dispatch({ type: 'SELECT_QUESTION', questionId: id });
  return e.dispatch({ type: 'SOLVE_CLUE', questionId: id, participantId: who });
};

describe('점수 (정답 = +100점, 레벨 없음)', () => {
  it('게임 기본 설정: 난이도와 무관하게 정답 1건 100점', () => {
    expect(DEFAULT_CONFIG.expByDifficulty).toEqual({ easy: 100, normal: 100, hard: 100 });
  });
  it('Stage 1 정답 처리 +100, 정답만 공개는 0점, 공개 상태에는 점수만 (레벨 없음)', () => {
    const e = inStage1();
    solve(e, s1[0]!, 'p01');
    solve(e, s1[1]!, null);
    const v = toPublicView(e.state, ctx);
    const p01 = v.participants.find((p) => p.id === 'p01')!;
    expect(p01.points).toBe(100);
    expect(p01).not.toHaveProperty('level');
    expect(p01).not.toHaveProperty('exp');
    expect(v.participants.filter((p) => p.points > 0)).toHaveLength(1);
  });
  it('Stage 2 정답도 +100 (같은 지급 명령, 같은 점수)', () => {
    const e = inStage1();
    s1.forEach((id, i) => solve(e, id, i === 0 ? 'p01' : null));
    expect(e.dispatch({ type: 'COMPLETE_CROSSWORD' }).ok).toBe(true); // 운영자 「Stage 1 완료」 → 단계 사이 로비 (2026-11-13)
    expect(e.state.stagePhase).toBe('transit');
    expect(e.dispatch({ type: 'START_STAGE', stageId: 2 }).ok).toBe(true); // 운영자가 다음 스테이지 브리핑 시작
    expect(e.state.stageId).toBe(2);
    expect(e.state.stagePhase).toBe('briefing'); // Stage 2도 미션 브리핑부터 (2026-11-05)
    expect(e.dispatch({ type: 'BEGIN_STAGE' }).ok).toBe(true);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'p02' }).ok).toBe(true);
    expect(toPublicView(e.state, ctx).participants.find((p) => p.id === 'p02')!.points).toBe(100);
    expect(toPublicView(e.state, ctx).question?.points).toBe(100);
  });
  it('Undo(지급 취소)하면 총점·순위가 서버 기록대로 돌아간다', () => {
    const e = inStage1();
    solve(e, s1[0]!, 'p01');
    solve(e, s1[1]!, 'p02');
    e.dispatch({ type: 'REVOKE_GRANT', grantId: e.state.grants[0]!.id });
    const v = toPublicView(e.state, ctx);
    expect(v.participants.find((p) => p.id === 'p01')!.points).toBe(0);
    expect(v.ranking[0]).toMatchObject({ id: 'p02', points: 100, rank: 1 });
  });
});

describe('순위·시상 (점수 기준, 공동 순위)', () => {
  it('동점은 같은 순위 (1-1-3), 표시 순서만 좌석 순', () => {
    const e = inStage1();
    solve(e, s1[0]!, 'p03');
    solve(e, s1[1]!, 'p02');
    solve(e, s1[2]!, 'p03');
    solve(e, s1[3]!, 'p02');
    solve(e, s1[4]!, 'p04');
    const v = toPublicView(e.state, ctx);
    expect(v.ranking.map((p) => [p.id, p.points, p.rank])).toEqual([['p02', 200, 1], ['p03', 200, 1], ['p04', 100, 3], ['p01', 0, 4]]);
    const g = prizeGroups(v.ranking);
    expect([g[1], g[2], g[3]].map((x) => x.map((p) => p.id))).toEqual([['p02', 'p03'], [], ['p04']]);
  });
  it('운영자는 명단에 없으므로 순위·시상 대상이 아니다 (공개 참가자 = 명단만)', () => {
    const v = toPublicView(inStage1().state, ctx);
    expect(v.participants.map((p) => p.id)).toEqual(ctx.participants.map((p) => p.id));
    expect(v.participants.some((p) => /operator|운영자/i.test(p.id + p.name))).toBe(false);
  });
});

describe('기존 기록 호환', () => {
  it('예전 설정(난이도별 50/75/100)으로 기록된 지급은 새 설정에서 다시 계산해도 기록된 값 그대로', () => {
    const oldCtx: GameContext = { ...ctx, config: { ...ctx.config, expByDifficulty: { easy: 50, normal: 75, hard: 100 } } };
    const old = createGameEngine(oldCtx);
    old.dispatch({ type: 'BOARD', participantId: 'p01' });
    old.dispatch({ type: 'START_GAME' });
    old.dispatch({ type: 'START_STAGE', stageId: 2 }); // 예전 세션: Stage 2 문제(쉬움)
    old.dispatch({ type: 'BEGIN_STAGE' }); // Stage 2 미션 브리핑 → 게임 시작
    expect(old.dispatch({ type: 'GRANT_EXP', participantId: 'p01' }).ok).toBe(true);
    expect(old.state.exp.p01).toBe(50);
    const replayed = createGameEngine(ctx, old.events); // 새 설정(100점)으로 다시 불러오기
    expect(replayed.events).toHaveLength(old.events.length); // 버린 이벤트 없음
    expect(replayed.state.exp.p01).toBe(50); // 과거 지급은 기록된 값
    replayed.dispatch({ type: 'NEXT_QUESTION' });
    replayed.dispatch({ type: 'GRANT_EXP', participantId: 'p01' });
    expect(replayed.state.exp.p01).toBe(150); // 이후 지급은 새 값 100
  });
  it('예전 형식 공개 상태(exp·level)를 받아도 점수로 읽는다', () => {
    const now = toPublicView(inStage1().state, ctx);
    const legacy = {
      ...now,
      participants: now.participants.map(({ points, ...p }) => ({ ...p, exp: points + 150, level: 2 })),
      ranking: now.ranking.map(({ points, ...p }) => ({ ...p, exp: points + 150, level: 2 })),
    } as unknown as PublicView;
    const fixed = normalizePublicView(legacy);
    expect(fixed.participants.every((p) => p.points === 150 && !('level' in p) && !('exp' in p))).toBe(true);
    expect(normalizePublicView(now)).toBe(now); // 새 형식은 그대로
  });
});
