/**
 * Stage 1 크로스워드 판 검증 테스트.
 * 예시 낱말은 가상 데이터. 마지막 묶음은 2026-11-02 제출된 후보 18개가 하나의 판이 될 수 없음을 기록한다.
 */
import { describe, expect, it } from 'vitest';
import { cellsOf, computeNumbers, type CrosswordPuzzle, maxCrossings, validateCrossword, visibleLetters } from './crossword';

/** 가상 예시 (실제 문제 아님)
 *  가 나 다
 *  ·  비 ·
 *  ·  누 리
 */
const VALID: CrosswordPuzzle = {
  rows: 4, cols: 5,
  entries: [
    { id: 'a1', number: 1, direction: 'across', row: 0, col: 0, answer: '가나다' },
    { id: 'd2', number: 2, direction: 'down', row: 0, col: 1, answer: '나비누' },
    { id: 'a3', number: 3, direction: 'across', row: 2, col: 1, answer: '누리' },
  ],
};

describe('validateCrossword', () => {
  it('올바른 판은 오류 없음 (교차·번호·연결)', () => {
    expect(validateCrossword(VALID)).toEqual([]);
    expect([...computeNumbers(VALID).entries()]).toEqual([['0,0', 1], ['0,1', 2], ['2,1', 3]]);
    expect(cellsOf(VALID.entries[1]!)).toEqual([{ row: 0, col: 1 }, { row: 1, col: 1 }, { row: 2, col: 1 }]);
  });
  it('교차 음절이 다르면 충돌', () => {
    const p = { ...VALID, entries: VALID.entries.map((e) => (e.id === 'd2' ? { ...e, answer: '너비누' } : e)) };
    expect(validateCrossword(p).join()).toMatch(/교차 음절 충돌/);
  });
  it('같은 방향 낱말이 칸을 겹치면 오류', () => {
    const p = { ...VALID, entries: [...VALID.entries, { id: 'x', number: 1, direction: 'across' as const, row: 0, col: 0, answer: '가나' }] };
    expect(validateCrossword(p).join()).toMatch(/같은 방향/);
  });
  it('의도하지 않은 인접(나란히 붙은 칸)은 거부', () => {
    const p = { ...VALID, entries: [...VALID.entries, { id: 'd4', number: 4, direction: 'down' as const, row: 1, col: 2, answer: '공리' }] };
    const errors = validateCrossword(p).join('\n');
    expect(errors).toMatch(/의도하지 않은 낱말|길이가 달라집니다/);
  });
  it('끝에 다른 칸이 붙어 낱말이 길어지면 거부', () => {
    const p = { ...VALID, entries: [...VALID.entries, { id: 'd5', number: 5, direction: 'down' as const, row: 3, col: 2, answer: '하늘' }] };
    expect(validateCrossword(p).length).toBeGreaterThan(0);
  });
  it('연결되지 않은 낱말은 거부', () => {
    const p = { ...VALID, rows: 6, entries: [...VALID.entries, { id: 'far', number: 4, direction: 'across' as const, row: 5, col: 0, answer: '바다' }] };
    expect(validateCrossword(p).join()).toMatch(/연결되지 않습니다/);
  });
  it('판 밖·한글 음절 아님·한 글자·ID 중복은 거부', () => {
    const base = VALID.entries[0]!;
    expect(validateCrossword({ ...VALID, entries: [{ ...base, col: 3 }] }).join()).toMatch(/판 밖/);
    expect(validateCrossword({ ...VALID, entries: [{ ...base, answer: '가 나' }] }).join()).toMatch(/한글 음절/);
    expect(validateCrossword({ ...VALID, entries: [{ ...base, answer: 'ㄱ나다' }] }).join()).toMatch(/한글 음절/);
    expect(validateCrossword({ ...VALID, entries: [{ ...base, answer: '가' }] }).join()).toMatch(/2자 이상/);
    expect(validateCrossword({ ...VALID, entries: [base, base] }).join()).toMatch(/ID 중복/);
  });
  it('번호가 일반 크로스워드 규칙과 다르면 거부', () => {
    const p = { ...VALID, entries: VALID.entries.map((e) => (e.id === 'a3' ? { ...e, number: 7 } : e)) };
    expect(validateCrossword(p).join()).toMatch(/번호 7 → 3/);
  });
});

describe('visibleLetters (교차 글자 공개)', () => {
  it('아무것도 공개되지 않으면 빈 판', () => {
    expect(visibleLetters(VALID, []).size).toBe(0);
  });
  it('가로 1을 맞히면 세로 2의 첫 글자(나)도 보인다', () => {
    const v = visibleLetters(VALID, ['a1']);
    expect(v.get('0,1')).toBe('나');
    expect(v.has('1,1')).toBe(false);
  });
  it('공개를 되돌려도 다른 공개 낱말과 공유한 글자는 남는다', () => {
    const v = visibleLetters(VALID, ['a1', 'd2'].filter((id) => id !== 'd2'));
    expect(v.get('0,1')).toBe('나');
    const v2 = visibleLetters(VALID, ['d2', 'a3']);
    expect(v2.get('2,1')).toBe('누');
    expect(visibleLetters(VALID, ['a3']).get('2,1')).toBe('누');
  });
});

describe('후보 정답 18개(2026-11-02)의 판 구성 가능성', () => {
  const NAMES = ['김민정', '김미경', '이영민', '유기원', '라영웅', '김송이', '김이현', '박진영', '박하준', '서용호', '서미래', '박재윤', '양은민'];
  const BIBLE = ['민수기', '하박국', '느헤미야', '이스라엘', '아브라함'];
  it('18개를 하나로 잇으려면 교차 17개가 필요하지만 음절 구성상 최대 14개뿐 → 유효한 판 불가', () => {
    const all = [...NAMES, ...BIBLE];
    expect(maxCrossings(all)).toBe(14);
    expect(maxCrossings(all)).toBeLessThan(all.length - 1);
  });
  it('기도 대상 이름 13개끼리는 최대 8개 교차 (필요 12개) → 성경 낱말이 다리를 놓아야 한다', () => {
    expect(maxCrossings(NAMES)).toBe(8);
  });
});
