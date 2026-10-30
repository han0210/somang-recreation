/**
 * 로컬 모드 운영자 화면 (개발·오프라인 비상용). 문제 데이터를 번들에 포함하므로
 * 개발 서버와 `vite build --mode offline`에서만 쓰이고, 실제 배포(production) 빌드에서는 제외된다.
 * 같은 브라우저의 창끼리만 동기화되며 운영자 인증이 없다.
 */
import { useEffect, useMemo } from 'react';
import { GAME_CONTEXT } from '../data';
import { HostPanel } from '../host/HostPanel';
import { createHostStore } from '../shared/gameStore';
import { browserStorage, createBrowserPublicTransport, createPublicPublisher } from '../sync/publicChannel';
import { connectPublicPublisher } from './connectPublisher';

export default function LocalOperatorApp() {
  const store = useMemo(() => createHostStore(GAME_CONTEXT), []);

  useEffect(() => {
    const publisher = createPublicPublisher({ transport: createBrowserPublicTransport(), storage: browserStorage() });
    const disconnect = connectPublicPublisher(store, publisher);
    return () => {
      disconnect();
      publisher.close();
    };
  }, [store]);

  return (
    <>
      <div className="operator-bar">
        <span>운영자 화면 · 로컬 모드(같은 브라우저 창끼리만, 인증 없음)</span>
        <a href="../display/" target="somang-display" rel="noopener">공개 화면 열기 ↗</a>
      </div>
      <HostPanel store={store} ctx={GAME_CONTEXT} />
    </>
  );
}
