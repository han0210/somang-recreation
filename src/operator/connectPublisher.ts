/**
 * 운영자 저장소(HostStore) → 공개 화면 발행 연결.
 * 상태가 바뀔 때마다 엔진이 계산한 PublicView만 발행한다 (이벤트 로그·정답은 보내지 않음).
 * Supabase 연동 후에는 서버가 public_state를 발행하므로 이 연결은 로컬(단일 컴퓨터) 모드에서만 쓴다.
 */
import type { HostStore } from '../shared/gameStore';
import type { PublicStatePublisher } from '../sync/publicChannel';

/** @returns 연결 해제 함수 */
export function connectPublicPublisher(store: HostStore, publisher: PublicStatePublisher): () => void {
  publisher.publish(store.getView());
  const offChange = store.subscribe(() => publisher.publish(store.getView()));
  const offSkip = store.onSkipTravel(() => publisher.signal('skip-travel'));
  const offQr = store.onQr((visible) => publisher.signal(visible ? 'qr-show' : 'qr-hide'));
  return () => {
    offChange();
    offSkip();
    offQr();
  };
}
