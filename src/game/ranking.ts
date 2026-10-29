export interface RankInput {
  id: string;
  exp: number;
  seat: number;
}

/**
 * 공동 순위(경쟁 순위, 1-1-3 방식) 계산.
 * 동점자는 같은 순위를 받고, 표시 순서만 좌석 번호로 정렬한다.
 */
export function rankParticipants<T extends RankInput>(entries: T[]): (T & { rank: number })[] {
  const sorted = [...entries].sort((a, b) => b.exp - a.exp || a.seat - b.seat);
  let rank = 0;
  let prevExp: number | null = null;
  return sorted.map((entry, index) => {
    if (entry.exp !== prevExp) {
      rank = index + 1;
      prevExp = entry.exp;
    }
    return { ...entry, rank };
  });
}
