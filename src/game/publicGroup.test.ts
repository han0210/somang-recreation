/**
 * 공개 상태의 형제/자매 구분(group): 화면 배치용(형제 왼쪽, 자매 오른쪽)이며 점수는 개인별.
 * 공개 상태에는 미공개 정답·기기 토큰이 들어가지 않는다.
 */
import { describe, expect, it } from 'vitest';
import { GAME_CONTEXT } from '../data';
import { officialContent } from '../data/officialRoster';
import { createGameEngine, createInitialState } from './engine';
import { toPublicView } from './publicView';

const PUBLIC_PARTICIPANT_KEYS = ['avatar', 'boarded', 'correctThisQuestion', 'group', 'id', 'name', 'points', 'rank', 'seat', 'enteredNext'].sort();

describe('공개 상태 group', () => {
  it('공식 명단: 형제 b01–b10은 brother, 자매 s01–s10은 sister', () => {
    const view = toPublicView(createInitialState(), officialContent());
    expect(view.participants.filter((p) => p.group === 'brother').map((p) => p.id)).toEqual(['b01', 'b02', 'b03', 'b04', 'b05', 'b06', 'b07', 'b08', 'b09', 'b10']);
    expect(view.participants.filter((p) => p.group === 'sister').map((p) => p.id)).toEqual(['s01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 's09', 's10']);
  });
  it('구분이 없는 데모 명단은 null (기존 화면 그대로)', () => {
    const view = toPublicView(createInitialState(), GAME_CONTEXT);
    expect(view.participants.every((p) => p.group === null)).toBe(true);
  });
  it('순위는 개인별: 구분과 무관하게 EXP 순 (팀 합계 없음)', () => {
    const content = officialContent();
    const engine = createGameEngine(content);
    for (const id of ['b01', 's01', 's02']) engine.dispatch({ type: 'BOARD', participantId: id });
    engine.dispatch({ type: 'START_GAME' });
    engine.dispatch({ type: 'BEGIN_STAGE' });
    const first = content.questions.find((q) => q.stageId === 1)!.id;
    engine.dispatch({ type: 'SELECT_QUESTION', questionId: first });
    expect(engine.dispatch({ type: 'SOLVE_CLUE', questionId: first, participantId: 's02' }).ok).toBe(true);
    const view = toPublicView(engine.state, content);
    expect(view.ranking[0]).toMatchObject({ id: 's02', group: 'sister', rank: 1 });
    expect(view.ranking.find((p) => p.id === 'b01')!.rank).toBe(2);
    expect(Object.keys(view).some((k) => /team|group/i.test(k))).toBe(false);
  });
  it('공개 참가자 정보는 허용된 항목만 (실명 외 비공개 정보·기기 토큰 없음)', () => {
    const view = toPublicView(createInitialState(), officialContent());
    for (const p of [...view.participants, ...view.ranking]) expect(Object.keys(p).sort()).toEqual(PUBLIC_PARTICIPANT_KEYS);
    expect(JSON.stringify(view)).not.toMatch(/deviceToken|tokenHash|token_hash/);
  });
  it('미공개 정답은 공개 상태에 없다 (공식 명단으로 진행 중에도)', () => {
    const content = officialContent();
    const engine = createGameEngine(content);
    engine.dispatch({ type: 'BOARD', participantId: 'b01' });
    engine.dispatch({ type: 'START_GAME' });
    if (!engine.state.currentQuestionId) engine.dispatch({ type: 'SELECT_QUESTION', questionId: content.questions.find((q) => q.stageId === 1)!.id });
    const json = JSON.stringify(toPublicView(engine.state, content));
    for (const q of content.questions) expect(json.includes(`"${q.answer}"`), q.id).toBe(false);
  });
});
