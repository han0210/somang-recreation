/**
 * 운영자 화면 (/operator).
 * - 게임 규칙은 기존 엔진(HostStore → engine.ts)이 그대로 처리한다. 별도 점수 계산 없음.
 * - 상태가 바뀌면 공개 상태(PublicView)만 공개 화면(/display)으로 발행한다.
 *
 * ⚠ 현재는 로컬 모드: 같은 브라우저의 창끼리만 동기화되고, 운영자 인증이 없다.
 *   Supabase 연동(서버 권한 검사·Realtime) 후 이 페이지는 로그인 뒤에만 열린다.
 */
import { useEffect, useMemo } from 'react';
import { GAME_CONTEXT } from '../data';
import { HostPanel } from '../host/HostPanel';
import { createHostStore } from '../shared/gameStore';
import { browserStorage, createBrowserPublicTransport, createPublicPublisher } from '../sync/publicChannel';
import { connectPublicPublisher } from './connectPublisher';

export function OperatorApp() {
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
        <span>운영자 화면 · 동기화: 로컬 모드(같은 브라우저 창끼리만)</span>
        {/* 확장 모니터에 띄울 공개 화면을 새 창으로 연다. 창을 프로젝터 쪽으로 옮긴 뒤 전체화면 */}
        <a href="../display/" target="somang-display" rel="noopener">공개 화면 열기 ↗</a>
      </div>
      <HostPanel store={store} ctx={GAME_CONTEXT} />
    </>
  );
}
