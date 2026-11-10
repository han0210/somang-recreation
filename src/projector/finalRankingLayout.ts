/**
 * 최종 순위 화면 배치 (순수 함수). 순위 계산은 하지 않는다 — 공개 상태의 ranking(기존 rankParticipants 결과)을 그대로 나눈다.
 * - 시상대: 기존 시상 묶음(prizeGroups: 1·2·3위, 0점 제외, 동점 = 같은 순위). 1위를 가운데, 나머지를 왼쪽·오른쪽 번갈아.
 * - 나머지: 시상대에 없는 순위 대상 (순위 순서 그대로)
 * 기존 최종 순위 화면(ProjectorScreen FinalRanking)과 엔딩 광장 오버레이가 같이 쓴다.
 */
import { prizeGroups } from '../game/ranking';
import type { PublicView } from '../game/publicView';

type Ranked = PublicView['ranking'][number];

export function rankingLayout(ranking: readonly Ranked[]): { podium: Ranked[]; rest: Ranked[] } {
  const groups = prizeGroups(ranking);
  const podium: Ranked[] = [];
  [...groups[1], ...groups[2], ...groups[3]].forEach((p, i) => {
    if (i % 2 === 1) podium.unshift(p);
    else podium.push(p);
  });
  const onPodium = new Set(podium.map((p) => p.id));
  return { podium, rest: ranking.filter((p) => !onPodium.has(p.id)) };
}
