/**
 * 크리스마스 엔딩 광장 시각 검수 전용 (#/ending?mode=empty|populated|group|ranking).
 * ranking: 최종 순위 오버레이 배치 확인용 — 점수는 검수용 예시 값(실제 게임 자료 아님)이고 화면에 그렇게 표시한다.
 * 저장·동기화·게임 상태를 바꾸지 않고 실제 ProjectorLobby 렌더러만 사용한다.
 */
import { useMemo } from 'react';
import { DEMO_PARTICIPANTS } from '../data/participants';
import { lobbyTestCast } from '../data/lobbyTestCast';
import type { PublicView } from '../game/publicView';
import { endingScene } from '../lobby/geometry';
import { EndingPlazaOverlay } from '../projector/EndingPlazaOverlay';
import { FinalRankingOverlay } from '../projector/FinalRankingOverlay';
import { rankParticipants } from '../game/ranking';
import { ProjectorLobby, type LobbyFeed } from '../projector/ProjectorLobby';

const INVITATION = {
  title: '11월 21일 — 소망부 마지막 교제',
  message: '우리의 첫 만남은 지나갔지만,\n마지막 추억은 아직 만들어지지 않았습니다.',
  call: '21일, 우리 모두 꼭 함께해요!',
};

function modeFromHash(): 'empty' | 'populated' | 'group' | 'ranking' {
  const mode = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('mode');
  return mode === 'empty' || mode === 'group' || mode === 'ranking' ? mode : 'populated';
}

export function EndingPreview() {
  const mode = modeFromHash();
  const cast = useMemo(() => {
    const approved = lobbyTestCast();
    return [
      ...approved,
      // 로비 테스트 출연자 수가 늘어도 화면 인원은 22명 그대로 (2026-11-12: 출연자 6명)
      ...DEMO_PARTICIPANTS.slice(0, Math.max(0, 22 - approved.length)).map((p, i) => ({ ...p, id: `ending-demo-${i}` })),
    ];
  }, []);
  const view = useMemo(() => ({
    participants: mode === 'empty' ? [] : cast.map((p) => ({ ...p, boarded: true, enteredNext: false })),
  }) as unknown as PublicView, [cast, mode]);
  const feed = useMemo<LobbyFeed>(() => ({
    players: () => mode === 'empty' ? [] : cast.map((p, i) => ({
      id: p.id,
      x: mode === 'group' ? 220 + i * 28 : 100 + i * 40,
      dir: 0 as const,
      scene: 'ending',
    })),
  }), [cast, mode]);
  const scene = useMemo(() => endingScene(INVITATION), []);
  // 검수용 예시 점수 (공동 순위가 보이도록 일부 같은 점수). 실제 순위 계산 함수로 순위만 매긴다
  const sampleRanking = useMemo(() => rankParticipants(cast.map((p, i) => ({
    ...p, boarded: true, correctThisQuestion: false, group: null, points: [300, 300, 250, 200, 200, 150][i] ?? Math.max(0, 140 - i * 10),
  }))), [cast]);

  return (
    <div className="projector-frame ending-preview">
      <div className="projector">
        <ProjectorLobby view={view} feed={feed} scene={scene} frozen={mode === 'group'} />
        {mode === 'group' && <div className="overlay"><EndingPlazaOverlay phase={{ kind: 'frozen' }} /></div>}
        {mode === 'ranking' && (
          <div className="overlay">
            <FinalRankingOverlay ranking={sampleRanking} />
            <div className="end-tag" style={{ top: 'calc(var(--px) * 6)', bottom: 'auto' }}>검수용 예시 점수</div>
          </div>
        )}
      </div>
    </div>
  );
}
