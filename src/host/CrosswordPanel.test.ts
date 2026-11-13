/**
 * 운영자 Stage 1 십자말 조작 (2026-11-13): 마지막 낱말도 보통 「정답 처리」 버튼이고,
 * 모든 낱말이 풀린 뒤에만 「Stage 1 완료」 버튼이 나온다 (완료는 COMPLETE_CROSSWORD 한 번).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GAME_CONTEXT } from '../data';
import { createGameEngine } from '../game/engine';
import { toPublicView } from '../game/publicView';
import { CrosswordPanel } from './CrosswordPanel';

const ctx = GAME_CONTEXT; // 데모: Stage 1 십자말
const s1 = ctx.questions.filter((q) => q.stageId === 1).map((q) => q.id);

function inStage1() {
  const e = createGameEngine(ctx);
  e.dispatch({ type: 'BOARD', participantId: ctx.participants[0]!.id });
  e.dispatch({ type: 'START_GAME' });
  e.dispatch({ type: 'BEGIN_STAGE' });
  return e;
}
const html = (e: ReturnType<typeof inStage1>) => renderToStaticMarkup(createElement(CrosswordPanel, {
  view: toPublicView(e.state, ctx), state: e.state, ctx, send: async () => {}, respondent: null, setRespondent: () => {},
}));

describe('CrosswordPanel 마지막 낱말·완료 버튼', () => {
  it('마지막 낱말을 선택해도 「정답 처리」·「정답만 공개」는 보통 버튼 (바로 완료하는 버튼 없음), 완료 버튼은 아직 없음', () => {
    const e = inStage1();
    for (const id of s1.slice(0, -1)) { e.dispatch({ type: 'SELECT_QUESTION', questionId: id }); e.dispatch({ type: 'SOLVE_CLUE', questionId: id, participantId: null }); }
    e.dispatch({ type: 'SELECT_QUESTION', questionId: s1.at(-1)! });
    const h = html(e);
    expect(h).toContain('정답 처리 · +');
    expect(h).toContain('정답만 공개 (점수 없음)');
    expect(h).toContain('마지막 낱말입니다');
    expect(h).not.toContain('정말 처리');
    expect(h).not.toContain('Stage 1 완료 (숲길 개방');
  });
  it('모두 풀면 마지막 정답이 선택된 채로 남고 「Stage 1 완료」 버튼이 나온다', () => {
    const e = inStage1();
    for (const id of s1) { e.dispatch({ type: 'SELECT_QUESTION', questionId: id }); e.dispatch({ type: 'SOLVE_CLUE', questionId: id, participantId: null }); }
    expect(e.state.stagePhase).toBe('playing');
    const h = html(e);
    expect(h).toContain('Stage 1 완료 (숲길 개방 → Stage 2 도착)');
    expect(h).toContain('공개됨');
  });
});
