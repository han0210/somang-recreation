/**
 * 엔딩 광장 위 최종 순위 오버레이 (공개 화면, 조작 없음, 2026-11-10).
 * 운영자가 ESCAPE_RANKING으로 켜고 끈다. 엔딩 광장 장면(ProjectorLobby)은 뒤에서 그대로 돌아가고,
 * 이 오버레이는 그 위에 붙었다 떨어질 뿐이다 (장면·캐릭터 위치·이동·단체 사진 상태를 바꾸지 않음).
 * 자료: 공개 상태 ranking (기존 순위 계산·동점 규칙·순위 대상 그대로). 1·2·3위는 금·은·동.
 */
import { useState } from 'react';
import type { PublicParticipant, PublicView } from '../game/publicView';
import { isSafeIdleSpritePath } from '../lobby/assets/idleSprites';
import { isSafeWalkSpritePath } from '../lobby/assets/walkSprites';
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
                    <WinnerCharacter p={p} />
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

/**
 * 시상 카드 캐릭터 (2026-11-16): 그 참가자 자신의 승인 그림 (Stage 2 좌석·로비와 같은 자료 = 공개 상태 avatar, 참가자 ID 기준).
 *  1) 승인 Idle PNG (avatar.idleSprite, 128 칸 전신·투명 배경) — Stage 2 좌석과 같은 방식
 *  2) 없으면 승인 걷기 시트(avatar.walkSprite)의 첫 칸(서 있는 모습)
 *  3) 둘 다 없거나 못 불러오면 그 사람의 기존 픽셀 캐릭터 (다른 사람 그림으로 바꾸지 않음, 깨진 그림 없음)
 * 순위와 상관없이 같은 크기(원본 1픽셀 = 같은 배율) → 1위 카드가 커도 캐릭터는 같은 크기. 원본 PNG는 바꾸지 않는다.
 */
function WinnerCharacter({ p }: { p: Pick<PublicParticipant, 'id' | 'avatar'> }) {
  const [failed, setFailed] = useState<string | null>(null);
  const idle = p.avatar.idleSprite;
  const walk = p.avatar.walkSprite;
  const onError = (src: string) => () => {
    console.error('[ranking] 승인 캐릭터 그림을 불러오지 못해 기본 캐릭터로 표시합니다', p.id, src);
    setFailed(src);
  };
  if (isSafeIdleSpritePath(idle) && failed !== idle) {
    return <img className="frk-char" src={idle} alt="" draggable={false} onError={onError(idle)} />;
  }
  if (isSafeWalkSpritePath(walk) && failed !== walk) {
    // 걷기 시트 = 정사각 프레임 6칸 (가로 = 세로 × 6). 첫 칸만 보이게 (배경 크기 600%)
    return (
      <span className="frk-char frk-char-walk" role="presentation" style={{ backgroundImage: `url(${walk})` }}>
        <img src={walk} alt="" hidden onError={onError(walk)} />
      </span>
    );
  }
  return <span className="frk-char frk-char-fallback"><PixelAvatar spec={p.avatar} width="calc(var(--px) * 36)" /></span>;
}
