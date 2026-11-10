/**
 * STAGE 2 문제 은행 검사·병합 (checkStage2Bank, withStage2Bank) 과
 * 승인된 최종 문제 10개(private/stage2-questions.json)의 구조·정답 위치·진행·보안 검증.
 *
 * 최종 문제 파일은 정답이 들어 있어 Git에서 제외되는 private/에만 있다. 파일이 없으면(다른 PC·CI) 그 부분은 건너뛴다.
 * 테스트 코드에는 정답 문자열을 적지 않고, 파일에서 읽은 값과 "형식·정답 번호"만 비교한다.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { officialContent } from '../data/officialRoster';
import { validateGameContent } from '../server/contentSeed';
import { createGameEngine } from './engine';
import { toPublicView } from './publicView';
import { checkStage2Bank, STAGE2_ACTIVE_BANK, withStage2Bank } from './stage2';
import type { Question } from './types';

const mc = (id: string, over: Partial<Question> = {}): Question => ({
  id, stageId: 2, kind: 'text', format: 'choice', difficulty: 'normal', prompt: `${id} 문제`, answer: 'B', choices: ['A', 'B', 'C', 'D'], ...over,
});
const sa = (id: string, over: Partial<Question> = {}): Question => ({
  id, stageId: 2, kind: 'text', format: 'short', difficulty: 'normal', prompt: `${id} 문제`, answer: '정답', ...over,
});

describe('checkStage2Bank: 문제 은행 형식 검사', () => {
  it('객관식(보기 4개, 정답 포함)과 주관식(보기 없음)은 통과', () => {
    expect(checkStage2Bank([mc('s2-a'), sa('s2-b', { operatorGuide: { topic: 't', acceptedAnswers: ['정답'], rules: ['r'], note: 'n' } })])).toEqual([]);
  });
  it('오류: 빈 목록, 중복 ID, 다른 스테이지, 빈 문장·정답, 보기 수·중복·정답 없음, 주관식인데 보기 있음, 알 수 없는 형식', () => {
    expect(checkStage2Bank([])).not.toEqual([]);
    expect(checkStage2Bank('x')).not.toEqual([]);
    expect(checkStage2Bank([mc('s2-a'), mc('s2-a')]).join()).toContain('중복');
    expect(checkStage2Bank([mc('s2-a', { stageId: 1 })])).not.toEqual([]);
    expect(checkStage2Bank([mc('s2-a', { prompt: ' ' })])).not.toEqual([]);
    expect(checkStage2Bank([sa('s2-a', { answer: '' })])).not.toEqual([]);
    expect(checkStage2Bank([mc('s2-a', { choices: ['A', 'B', 'C'] })])).not.toEqual([]);
    expect(checkStage2Bank([mc('s2-a', { choices: ['A', 'B', 'B', 'D'] })])).not.toEqual([]);
    expect(checkStage2Bank([mc('s2-a', { answer: 'Z' })])).not.toEqual([]);
    expect(checkStage2Bank([sa('s2-a', { choices: ['A', 'B', 'C', 'D'] })])).not.toEqual([]);
    expect(checkStage2Bank([mc('s2-a', { format: 'essay' as never })])).not.toEqual([]);
    expect(checkStage2Bank([sa('s2-a', { operatorGuide: { rules: 'x' as never } })])).not.toEqual([]);
  });
  it('withStage2Bank: Stage 2 문제만 은행 순서대로 바꾸고 다른 스테이지·명단은 그대로', () => {
    const base = officialContent();
    const bank = [sa('s2-x'), mc('s2-y')];
    const out = withStage2Bank(base, bank);
    expect(out.questions.filter((q) => q.stageId === 2).map((q) => q.id)).toEqual(['s2-x', 's2-y']);
    expect(out.questions.filter((q) => q.stageId !== 2)).toEqual(base.questions.filter((q) => q.stageId !== 2));
    expect(out.participants).toEqual(base.participants);
    expect(() => withStage2Bank(base, [mc('s2-a', { choices: ['A'] })])).toThrow();
  });
  it('콘텐츠 검사: 주관식은 보기가 없어도 경고 없음, 주관식에 보기가 있으면 오류', () => {
    const ok = validateGameContent(withStage2Bank(officialContent(), [mc('s2-a'), sa('s2-b')]));
    expect(ok.errors).toEqual([]);
    expect(ok.warnings.filter((w) => w.includes('s2-'))).toEqual([]);
    const bad = officialContent();
    bad.questions = [...bad.questions.filter((q) => q.stageId !== 2), sa('s2-b', { choices: ['A', 'B', 'C', 'D'] })];
    expect(validateGameContent(bad).errors.join()).toContain('s2-b');
  });
});

const HAS_BANK = existsSync(STAGE2_ACTIVE_BANK);

describe.skipIf(!HAS_BANK)('승인된 최종 Stage 2 문제 10개 (private/stage2-questions.json)', () => {
  const bank = HAS_BANK ? (JSON.parse(readFileSync(STAGE2_ACTIVE_BANK, 'utf8')) as { questions: Question[] }).questions : [];
  const content = withStage2Bank(officialContent(), bank);

  it('10개, 순서 Q1–Q10, 객관식 5 · 주관식 5, 형식 검사 통과', () => {
    expect(checkStage2Bank(bank)).toEqual([]);
    // 데모 문제 ID(s2-q1…)와 겹치지 않는 ID
    expect(bank.map((q) => q.id)).toEqual(Array.from({ length: 10 }, (_, i) => `s2-final-${String(i + 1).padStart(2, '0')}`));
    expect(bank.map((q) => q.format)).toEqual(['choice', 'choice', 'choice', 'short', 'short', 'choice', 'choice', 'short', 'short', 'short']);
    expect(new Set(bank.map((q) => q.prompt)).size).toBe(10);
  });
  it('객관식 정답 번호 (승인본): Q1 3번 · Q2 1번 · Q3 2번 · Q6 3번 · Q7 3번, 보기는 모두 4개', () => {
    const choiceQs = bank.filter((q) => q.format === 'choice');
    for (const q of choiceQs) expect(q.choices).toHaveLength(4);
    expect(choiceQs.map((q) => [q.id, q.choices!.indexOf(q.answer) + 1])).toEqual([['s2-final-01', 3], ['s2-final-02', 1], ['s2-final-03', 2], ['s2-final-06', 3], ['s2-final-07', 3]]);
    for (const q of bank.filter((x) => x.format === 'short')) expect(q.choices).toBeUndefined();
  });
  it('힌트 없음 (운영자 메모는 공개 힌트가 아님), 점수는 기존 설정 그대로 (문제별 points 없음 = 100)', () => {
    for (const q of bank) {
      expect(q.hints).toBeUndefined();
      expect(q.points).toBeUndefined();
    }
    expect(validateGameContent(content).errors).toEqual([]);
  });

  /** 문제 은행으로 엔진을 만들어 Stage 2 브리핑까지 */
  const start = () => {
    const e = createGameEngine(content);
    for (const id of ['b01', 'b02', 's01']) e.dispatch({ type: 'BOARD', participantId: id });
    e.dispatch({ type: 'START_GAME' });
    e.dispatch({ type: 'START_STAGE', stageId: 2 });
    return e;
  };
  // 주제(topic)는 문제 문장의 일부라 제외 (예: '찬양제'), 판정 기준·인정 답·메모만 비공개 검사
  const guideStrings = (q: Question) => [q.operatorGuide?.note, ...(q.operatorGuide?.acceptedAnswers ?? []), ...(q.operatorGuide?.rules ?? [])]
    .filter((s): s is string => !!s && s.length >= 2);

  it('진행: 운영자 시작 → 1/10 … 10/10, 공개 전에는 정답·운영자 안내가 공개 상태 어디에도 없음, 공개 후에는 정답만', () => {
    const e = start();
    expect(toPublicView(e.state, content).question).toBeNull(); // 브리핑: 문제 없음
    expect(e.dispatch({ type: 'BEGIN_STAGE' }).ok).toBe(true);
    for (let i = 0; i < 10; i++) {
      const q = bank[i]!;
      const v = toPublicView(e.state, content);
      expect([v.numberInStage, v.stageQuestionCount]).toEqual([i + 1, 10]);
      expect(v.question!.id).toBe(q.id);
      expect(v.question!.prompt).toBe(q.prompt);
      expect(v.question!.choices).toEqual(q.choices); // 객관식: 보기 4개 그대로, 주관식: 없음
      expect(v.answer).toBeNull();
      const json = JSON.stringify(v);
      expect(json).not.toContain('operatorGuide');
      for (const s of guideStrings(q)) expect(json).not.toContain(s);
      if (q.format === 'short') expect(json).not.toContain(q.answer);
      // 다음 문제들의 문장·정답도 없음
      for (const later of bank.slice(i + 1)) {
        expect(json).not.toContain(later.prompt);
        if (later.format === 'short') expect(json).not.toContain(later.answer);
      }
      expect(e.dispatch({ type: 'REVEAL_ANSWER' }).ok).toBe(true);
      const after = toPublicView(e.state, content);
      expect(after.answer).toBe(q.answer);
      for (const s of guideStrings(q).filter((s) => !q.answer.includes(s))) expect(JSON.stringify(after)).not.toContain(s); // 정답 문장 안에 들어 있는 인정 표기는 제외
      if (i < 9) expect(e.dispatch({ type: 'NEXT_QUESTION' }).ok).toBe(true);
    }
    // 마지막 문제: 공개 뒤 「다음」 = 스테이지 완료 (한 번만)
    expect(e.dispatch({ type: 'NEXT_QUESTION' }).ok).toBe(true);
    expect(e.state.clearedStageIds).toContain(2);
  });

  it('점수: 공개만으로는 지급 없음, 운영자가 고른 사람만 100점, 중복 차단, 취소(Undo) 반영 (주관식·객관식 같음)', () => {
    const e = start();
    e.dispatch({ type: 'BEGIN_STAGE' });
    const pts = (id: string) => toPublicView(e.state, content).participants.find((p) => p.id === id)!.points;
    for (let i = 0; i < 4; i++) e.dispatch({ type: 'NEXT_QUESTION' }); // Q5 (주관식, 네 가지 모두 맞아야 정답)
    expect(e.state.currentQuestionId).toBe('s2-final-05');
    e.dispatch({ type: 'REVEAL_ANSWER' });
    expect([pts('b01'), pts('b02'), pts('s01')]).toEqual([0, 0, 0]);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'b02' }).ok).toBe(true);
    expect(e.dispatch({ type: 'GRANT_EXP', participantId: 'b02' }).ok).toBe(false); // 같은 문제 중복
    expect(pts('b02')).toBe(100);
    const grant = e.state.grants.find((g) => g.participantId === 'b02')!;
    expect(e.dispatch({ type: 'REVOKE_GRANT', grantId: grant.id }).ok).toBe(true);
    expect(pts('b02')).toBe(0);
    expect(pts('b01') + pts('s01')).toBe(0);
  });
});
