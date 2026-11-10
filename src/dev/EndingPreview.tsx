/**
 * 크리스마스 엔딩 광장 시각 검수 전용 (#/ending?mode=empty|populated|group).
 * 저장·동기화·게임 상태를 바꾸지 않고 실제 ProjectorLobby 렌더러만 사용한다.
 */
import { useMemo } from 'react';
import { DEMO_PARTICIPANTS } from '../data/participants';
import { lobbyTestCast } from '../data/lobbyTestCast';
import type { PublicView } from '../game/publicView';
import { endingScene } from '../lobby/geometry';
import { EndingPlazaOverlay } from '../projector/EndingPlazaOverlay';
import { ProjectorLobby, type LobbyFeed } from '../projector/ProjectorLobby';

const INVITATION = {
  title: '11월 21일 — 소망부 마지막 교제',
  message: '우리의 첫 만남은 지나갔지만,\n마지막 추억은 아직 만들어지지 않았습니다.',
  call: '21일, 우리 모두 꼭 함께해요!',
};

function modeFromHash(): 'empty' | 'populated' | 'group' {
  const mode = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('mode');
  return mode === 'empty' || mode === 'group' ? mode : 'populated';
}

export function EndingPreview() {
  const mode = modeFromHash();
  const cast = useMemo(() => {
    const approved = lobbyTestCast();
    return [
      ...approved,
      ...DEMO_PARTICIPANTS.slice(0, 18).map((p, i) => ({ ...p, id: `ending-demo-${i}` })),
    ];
  }, []);
  const view = useMemo(() => ({
    participants: cast.map((p) => ({ ...p, boarded: true, enteredNext: false })),
  }) as unknown as PublicView, [cast]);
  const feed = useMemo<LobbyFeed>(() => ({
    players: () => mode === 'empty' ? [] : cast.map((p, i) => ({
      id: p.id,
      x: mode === 'group' ? 220 + i * 28 : 100 + i * 40,
      dir: 0 as const,
      scene: 'ending',
    })),
  }), [cast, mode]);
  const scene = useMemo(() => endingScene(INVITATION), []);

  return (
    <div className="projector-frame ending-preview">
      <div className="projector">
        <ProjectorLobby view={view} feed={feed} scene={scene} frozen={mode === 'group'} />
        {mode === 'group' && <div className="overlay"><EndingPlazaOverlay phase={{ kind: 'frozen' }} /></div>}
      </div>
    </div>
  );
}
