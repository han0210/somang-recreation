import { describe, expect, it } from 'vitest';
import { prizeGroups, rankParticipants } from './ranking';

describe('rankParticipants (점수 기준)', () => {
  it('점수 내림차순, 동점은 공동 순위(1,1,3)', () => {
    const r = rankParticipants([
      { id: 'a', points: 100, seat: 2 },
      { id: 'b', points: 200, seat: 1 },
      { id: 'c', points: 200, seat: 0 },
      { id: 'd', points: 50, seat: 3 },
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
    const r = rankParticipants([{ id: 'a', points: 0, seat: 0 }, { id: 'b', points: 0, seat: 1 }]);
    expect(r.every((x) => x.rank === 1)).toBe(true);
  });
});

describe('prizeGroups (1·2·3위 시상 묶음)', () => {
  const rank = (xs: Array<[string, number]>) => rankParticipants(xs.map(([id, points], seat) => ({ id, points, seat })));
  it('동점 없음: 1·2·3위 각 한 명', () => {
    const g = prizeGroups(rank([['a', 300], ['b', 200], ['c', 100], ['d', 0]]));
    expect([g[1], g[2], g[3]].map((x) => x.map((p) => p.id))).toEqual([['a'], ['b'], ['c']]);
  });
  it('1위 동점이면 2위 없이 3위로 (1-1-3)', () => {
    const g = prizeGroups(rank([['a', 300], ['b', 300], ['c', 200], ['d', 100]]));
    expect([g[1], g[2], g[3]].map((x) => x.map((p) => p.id))).toEqual([['a', 'b'], [], ['c']]);
  });
  it('3위 동점은 모두 3위 묶음', () => {
    const g = prizeGroups(rank([['a', 300], ['b', 200], ['c', 100], ['d', 100]]));
    expect(g[3].map((p) => p.id)).toEqual(['c', 'd']);
  });
  it('0점은 시상 대상 아님 (전원 0점이면 아무도 없음)', () => {
    const g = prizeGroups(rank([['a', 100], ['b', 0], ['c', 0]]));
    expect([g[1].length, g[2].length, g[3].length]).toEqual([1, 0, 0]);
    expect(prizeGroups(rank([['a', 0], ['b', 0]]))[1]).toEqual([]);
  });
});
