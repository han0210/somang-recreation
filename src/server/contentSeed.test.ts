/** 콘텐츠 검증·등록 SQL 생성 테스트 */
import { describe, expect, it } from 'vitest';
import { STAGE3_SAMPLE_SCRIPT } from '../data/stage3SampleScript';
import { ctx } from '../game/testFixtures';
import { ctxEscape } from '../game/escapeFixtures';
import { buildSeedSql, validateGameContent } from './contentSeed';

const SESSION = '22222222-2222-4222-8222-222222222222';
const clone = <T,>(v: T): T => structuredClone(v);

describe('validateGameContent', () => {
  it('정상 콘텐츠는 오류가 없다', () => {
    expect(validateGameContent(ctx).errors).toEqual([]);
    expect(validateGameContent(ctxEscape).errors).toEqual([]);
  });
  it('형식이 아니면 오류', () => {
    expect(validateGameContent(null).errors.length).toBeGreaterThan(0);
    expect(validateGameContent({ participants: [] }).errors.join()).toMatch(/questions/);
  });
  it('참가자·문제 ID 중복, 없는 스테이지, 빈 정답을 거부', () => {
    const c = clone(ctx);
    c.participants.push({ ...c.participants[0]! });
    c.questions.push({ ...c.questions[0]!, id: 'q9', stageId: 9 as 1, answer: ' ' });
    const msg = validateGameContent(c).errors.join('\n');
    expect(msg).toMatch(/참가자 ID 중복: p1/);
    expect(msg).toMatch(/q9.*스테이지/);
    expect(msg).toMatch(/q9.*정답/);
  });
  it('escape 스테이지는 대본이 필요하고, 대본 오류를 함께 보고한다', () => {
    const noScript = { ...clone(ctxEscape), escape: undefined };
    expect(validateGameContent(noScript).errors.join()).toMatch(/대본/);
    const bad = clone(ctxEscape);
    bad.escape!.puzzles[0]!.acceptedAnswers = [];
    expect(validateGameContent(bad).errors.join()).toMatch(/Stage 3.*p1.*정답/);
  });
  it('임시 자료가 남은 대본은 경고한다', () => {
    const c = { ...clone(ctxEscape), escape: STAGE3_SAMPLE_SCRIPT };
    expect(validateGameContent(c).warnings.join()).toMatch(/임시/);
  });
});

describe('buildSeedSql', () => {
  const sql = buildSeedSql(ctx, { sessionId: SESSION, title: "소망부 '리허설'" });
  it('한 트랜잭션에서 기존 활성 세션을 끄고 새 세션·콘텐츠·초기 공개 상태를 넣는다', () => {
    expect(sql).toMatch(/^-- /);
    expect(sql).toContain('begin;');
    expect(sql).toContain('update public.game_sessions set is_active = false where is_active;');
    expect(sql).toContain(`insert into public.game_sessions (id, title, is_active) values ('${SESSION}', '소망부 ''리허설''', true);`);
    expect(sql).toContain('insert into public.game_content');
    expect(sql).toContain('insert into public.public_states');
    expect(sql.trim().endsWith('commit;')).toBe(true);
  });
  it('작은따옴표를 이스케이프하고, 초기 공개 상태에는 정답이 없다', () => {
    const publicLine = sql.split('\n').find((l) => l.startsWith('insert into public.public_states'))!;
    expect(publicLine).not.toContain('최은혜');
    expect(sql).toContain('최은혜'); // 비공개 콘텐츠에는 있음
    const c = clone(ctx);
    c.questions[0]!.prompt = "it's";
    expect(buildSeedSql(c, { sessionId: SESSION, title: 't' })).toContain("it''s");
  });
  it('세션 ID 형식이 틀리거나 콘텐츠 오류가 있으면 만들지 않는다', () => {
    expect(() => buildSeedSql(ctx, { sessionId: 'x', title: 't' })).toThrow(/세션 ID/);
    const c = clone(ctx);
    c.questions[0]!.answer = '';
    expect(() => buildSeedSql(c, { sessionId: SESSION, title: 't' })).toThrow(/정답/);
  });
});
