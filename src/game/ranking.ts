export interface RankInput {
  id: string;
  points: number;
  seat: number;
}

/**
 * 공동 순위(경쟁 순위, 1-1-3 방식) 계산.
 * 동점자는 같은 순위를 받고, 표시 순서만 좌석 번호로 정렬한다.
 */
export function rankParticipants<T extends RankInput>(entries: T[]): (T & { rank: number })[] {
  const sorted = [...entries].sort((a, b) => b.points - a.points || a.seat - b.seat);
  let rank = 0;
  let prev: number | null = null;
  return sorted.map((entry, index) => {
    if (entry.points !== prev) {
      rank = index + 1;
      prev = entry.points;
    }
    return { ...entry, rank };
  });
}

/**
 * 시상 순위 묶음 (1·2·3위). 순위는 위의 공동 순위(1-1-3) 그대로이며 점수가 0인 사람은 제외한다.
 * 예: 300·300·200점 → 1위 두 명, 2위 없음, 3위 한 명.
 * 동점자 사이의 상품 배분(추첨 등)은 아직 정해지지 않은 결정이라 여기서는 묶음만 만든다 (RULES.md 8).
 * 운영자는 참가자 명단에 없으므로 이 계산에 들어오지 않는다.
 */
export function prizeGroups<T extends RankInput & { rank: number | null }>(ranked: readonly T[]): { 1: T[]; 2: T[]; 3: T[] } {
  const eligible = ranked.filter((r) => r.points > 0);
  return { 1: eligible.filter((r) => r.rank === 1), 2: eligible.filter((r) => r.rank === 2), 3: eligible.filter((r) => r.rank === 3) };
}
