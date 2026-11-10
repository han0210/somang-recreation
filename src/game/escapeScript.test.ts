/** Stage 3 대본 검증기 테스트 (FR-044, TC-088) */
import { describe, expect, it } from 'vitest';
import { normalizeAnswer, isScriptFinal, validateEscapeScript } from './escape';
import { TEST_SCRIPT } from './escapeFixtures';
import type { EscapeScript } from './escapeTypes';

const clone = (): EscapeScript => structuredClone(TEST_SCRIPT);
const errorsOf = (s: EscapeScript) => validateEscapeScript(s).errors;

describe('대본 검증기', () => {
  it('정상 대본은 오류가 없다', () => {
    expect(errorsOf(clone())).toEqual([]);
  });
  it('임시 자료가 있으면 최종 대본이 아니다', () => {
    expect(isScriptFinal(clone())).toBe(false);
    const s = clone();
    s.evidence.find((e) => e.id === 'e-photo')!.origin = 'verified';
    s.evidence.find((e) => e.id === 'e-photo')!.sourceRef = '2023 행사 앨범';
    expect(isScriptFinal(s)).toBe(true);
  });
  it('verified 단서는 출처가 필요하다', () => {
    const s = clone();
    s.evidence[0]!.origin = 'verified';
    expect(errorsOf(s).join()).toMatch(/출처/);
  });
  it('중복 ID·없는 참조를 거부한다', () => {
    const s = clone();
    s.puzzles[1]!.id = 'p1';
    expect(errorsOf(s).join()).toMatch(/중복/);
    const t = clone();
    t.puzzles[0]!.evidenceIds.push('nope');
    expect(errorsOf(t).join()).toMatch(/nope/);
  });
  it('미래 챕터의 단서를 쓰는 퍼즐을 거부한다', () => {
    const s = clone();
    s.puzzles[0]!.evidenceIds.push('e-map');
    expect(errorsOf(s).join()).toMatch(/이후 챕터/);
  });
  it('챕터2가 챕터1 단서를, 챕터3이 챕터1·2 단서를 안 쓰면 경고 (2026-11-10: 사용자 설계 ROOM 1~3 때문에 오류 → 경고)', () => {
    const s = clone();
    s.puzzles[1]!.evidenceIds = ['e-photo'];
    expect(errorsOf(s).join()).not.toMatch(/챕터 2.*챕터 1/);
    expect(validateEscapeScript(s).warnings.join()).toMatch(/챕터 2.*챕터 1/);
    const t = clone();
    t.puzzles[3]!.evidenceIds = ['e-map', 'e-clock'];
    expect(validateEscapeScript(t).warnings.join()).toMatch(/챕터 3.*챕터 2/);
  });
  it('정답·풀이 경로가 없거나 주요 퍼즐 힌트가 3개 미만이면 거부', () => {
    const s = clone();
    s.puzzles[0]!.acceptedAnswers = [' - '];
    s.puzzles[0]!.solutionPath = [];
    s.puzzles[2]!.hints = ['하나', '둘'];
    const msg = errorsOf(s).join();
    expect(msg).toMatch(/p1.*정답/);
    expect(msg).toMatch(/p1.*풀이/);
    expect(msg).toMatch(/p2b.*힌트/);
  });
  it('선행 퍼즐은 같은 챕터 이하에 있어야 한다', () => {
    const s = clone();
    s.puzzles[0]!.requiresPuzzleIds = ['p3'];
    expect(errorsOf(s).join()).toMatch(/선행/);
  });
  it('챕터는 정확히 3개(1·2·3)', () => {
    const s = clone();
    s.chapters.pop();
    expect(errorsOf(s).length).toBeGreaterThan(0);
  });
  it('흐름 순서(이동→장애물→조사→해결, 마지막은 엔딩)를 검사한다', () => {
    const s = clone();
    [s.steps[1], s.steps[2]] = [s.steps[2]!, s.steps[1]!]; // 조사가 장애물보다 먼저
    expect(errorsOf(s).join()).toMatch(/흐름/);
    const t = clone();
    t.steps.pop(); // 엔딩 없음
    expect(errorsOf(t).join()).toMatch(/엔딩/);
    const u = clone();
    u.steps.splice(4, 1); // 챕터1과 장애물2 사이 이동 없음
    expect(errorsOf(u).join()).toMatch(/이동/);
  });
  it('디자인 목표(단서 수·추론 단계)는 경고로 알려준다', () => {
    const w = validateEscapeScript(clone()).warnings.join();
    expect(w).not.toMatch(/챕터 1/); // 단서 3개·추론 2단계: 목표 범위 안
    expect(w).toMatch(/챕터 2.*단서/); // 단서 2개 < 목표 5~6
    expect(w).toMatch(/챕터 3.*단서/); // 참조 단서 3개 < 목표 7~9
  });
  it('정답 비교는 대소문자·공백·구분자를 무시한다', () => {
    expect(normalizeAnswer(' b - a - c ')).toBe(normalizeAnswer('BAC'));
    expect(normalizeAnswer('소망 역')).toBe(normalizeAnswer('소망역'));
    expect(normalizeAnswer('△ ○ □ ☆')).toBe('△○□☆');
  });
});
