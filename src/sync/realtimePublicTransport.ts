/**
 * 서버 모드 공개 화면 전송 계층 (O3): Supabase public_states를 읽고 Realtime으로 갱신을 받는다.
 * PublicTransport를 구현하므로 공개 화면 코드(createPublicSource)는 로컬 모드와 같다.
 *
 * - 공개 화면은 서버에 쓰지 않는다. 받는 데이터는 서버가 계산한 PublicView뿐이다.
 * - 재연결(Realtime 'live' 복귀)이나 hello 요청 시 서버에서 다시 읽어 놓친 변경을 복구한다.
 * - stamp = public_states.updated_at (서버 시각): 늦게 도착한 오래된 변경은 createPublicSource가 무시한다.
 */
import type { PublicView } from '../game/publicView';
import type { PublicMessage, PublicTransport } from './publicChannel';

export interface PublicStateRow {
  view: PublicView;
  updated_at: string;
}

export interface PublicStateApi {
  /** URL의 ?session= 또는 활성 세션 */
  resolveSessionId(): Promise<string | null>;
  fetchState(sessionId: string): Promise<PublicStateRow | null>;
  subscribe(
    sessionId: string,
    handlers: { onState(row: PublicStateRow): void; onSkip(): void; onQr?(visible: boolean): void; onStatus(s: 'live' | 'reconnecting'): void },
  ): () => void;
}

export function createRealtimePublicTransport(api: PublicStateApi): PublicTransport {
  let deliver: ((msg: unknown) => void) | null = null;
  let sessionId: string | null = null;
  let unsubscribe: (() => void) | null = null;
  let closed = false;

  const toMessage = (row: PublicStateRow): PublicMessage =>
    ({ kind: 'view', stamp: Date.parse(row.updated_at) || 0, view: row.view });

  const refetch = async () => {
    if (!sessionId || closed) return;
    try {
      const row = await api.fetchState(sessionId);
      if (row) deliver?.(toMessage(row));
    } catch (err) {
      console.error('[display] 공개 상태를 불러오지 못했습니다.', err);
    }
  };

  const start = async () => {
    try {
      sessionId = await api.resolveSessionId();
    } catch (err) {
      console.error('[display] 세션을 찾지 못했습니다.', err);
    }
    if (!sessionId || closed) return;
    await refetch();
    unsubscribe = api.subscribe(sessionId, {
      onState: (row) => deliver?.(toMessage(row)),
      onSkip: () => deliver?.({ kind: 'signal', signal: 'skip-travel' }),
      onQr: (visible) => deliver?.({ kind: 'signal', signal: visible ? 'qr-show' : 'qr-hide' }),
      onStatus: (s) => { if (s === 'live') void refetch(); },
    });
  };

  return {
    post(msg) {
      // 공개 화면은 서버에 쓰지 않는다. hello(최신 상태 요청)만 다시 읽기로 처리한다.
      if (msg.kind === 'hello') void refetch();
    },
    listen(fn) {
      deliver = fn;
      void start();
      return () => { deliver = null; };
    },
    close() {
      closed = true;
      unsubscribe?.();
    },
  };
}
