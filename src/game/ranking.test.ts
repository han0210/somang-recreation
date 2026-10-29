import { describe, expect, it } from 'vitest';
import { rankParticipants } from './ranking';

describe('rankParticipants', () => {
  it('EXP 내림차순, 동점은 공동 순위(1,1,3)', () => {
    const r = rankParticipants([
      { id: 'a', exp: 100, seat: 2 },
      { id: 'b', exp: 200, seat: 1 },
      { id: 'c', exp: 200, seat: 0 },
      { id: 'd', exp: 50, seat: 3 },
    ]);
    expect(r.map((x) => [x.id, x.rank])).toEqual([
      ['c', 1], // 동점끼리는 좌석 순으로 표시만 정렬
      ['b', 1],
      ['a', 3],
      ['d', 4],
    ]);
  });
  it('빈 목록', () => expect(rankParticipants([])).toEqual([]));
  it('전원 0점이면 전원 1위', () => {
    const r = rankParticipants([{ id: 'a', exp: 0, seat: 0 }, { id: 'b', exp: 0, seat: 1 }]);
    expect(r.every((x) => x.rank === 1)).toBe(true);
  });
});
