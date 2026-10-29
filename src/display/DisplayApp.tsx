/**
 * 공개 화면 (/display). 읽기 전용: 명령을 보내지 않고 공개 상태(PublicView)만 받아 그린다.
 * 운영자 조작 요소는 없다. 전체화면 버튼은 이 화면 자체의 표시 설정일 뿐 게임 조작이 아니다.
 */
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { ProjectorScreen } from '../projector/ProjectorScreen';
import { browserStorage, createBrowserPublicTransport, createPublicSource, watchBrowserStorage } from '../sync/publicChannel';
import { rosterKey } from './rosterKey';

export function DisplayApp() {
  const source = useMemo(
    () => createPublicSource({ transport: createBrowserPublicTransport(), storage: browserStorage(), watchStorage: watchBrowserStorage }),
    [],
  );
  useEffect(() => () => source.close(), [source]);
  const received = useSyncExternalStore(source.subscribe, source.hasReceived);
  // 명단이 바뀌면(예: 운영자 연결 전 빈 화면 → 명단 도착) 장면을 새로 만든다
  const roster = useSyncExternalStore(source.subscribe, () => rosterKey(source.getView()));

  return (
    <>
      <ProjectorScreen key={roster} source={source} />
      {!received && <div className="display-waiting">운영자 화면 연결을 기다리는 중…</div>}
      <button className="fullscreen-btn" onClick={() => void document.documentElement.requestFullscreen?.()}>
        전체화면
      </button>
    </>
  );
}
