/**
 * 엔딩 광장 위 최종 순위 오버레이 (공개 화면, 조작 없음, 2026-11-10).
 * 운영자가 ESCAPE_RANKING으로 켜고 끈다. 엔딩 광장 장면(ProjectorLobby)은 뒤에서 그대로 돌아가고,
 * 이 오버레이는 그 위에 붙었다 떨어질 뿐이다 (장면·캐릭터 위치·이동·단체 사진 상태를 바꾸지 않음).
 * 자료: 공개 상태 ranking (기존 순위 계산·동점 규칙·순위 대상 그대로). 1·2·3위는 금·은·동.
 */
import type { PublicView } from '../game/publicView';
import { PixelAvatar } from '../shared/PixelAvatar';
import { rankingLayout } from './finalRankingLayout';

const MEDAL: Record<number, string> = { 1: 'gold', 2: 'silver', 3: 'bronze' };

export function FinalRankingOverlay({ ranking }: { ranking: PublicView['ranking'] }) {
  const { podium, rest } = rankingLayout(ranking);
  return (
    <div className="frk-backdrop" role="dialog" aria-label="최종 순위">
      <div className="frk-panel">
        <div className="frk-head">
          <h1 className="frk-title" lang="en">FINAL RANKING</h1>
          <div className="frk-sub">최종 순위</div>
        </div>
        {ranking.length === 0 ? <p className="frk-empty">순위 대상 참가자가 없습니다.</p> : (
          <>
            {podium.length > 0 && (
              <div className="frk-podium">
                {podium.map((p) => (
                  <div key={p.id} className={`frk-podium-item frk-${MEDAL[p.rank!] ?? 'plain'}`}>
                    <div className="frk-rank">{p.rank}위</div>
                    <PixelAvatar spec={p.avatar} width="calc(var(--px) * 44)" />
                    <div className="frk-name">{p.name}</div>
                    <div className="frk-points">{p.points}점</div>
                  </div>
                ))}
              </div>
            )}
            {rest.length > 0 && (
              <ol className="frk-rest">
                {rest.map((p) => (
                  <li key={p.id}><b>{p.rank}</b><span className="frk-rest-name">{p.name}</span><span className="frk-points">{p.points}점</span></li>
                ))}
              </ol>
            )}
          </>
        )}
      </div>
    </div>
  );
}
