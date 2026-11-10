/**
 * 공개 화면(/display) 동기화 경계 (O1).
 *
 * 운영자 화면은 엔진이 계산한 공개 상태(PublicView)만 발행하고, 공개 화면은 그것만 받는다.
 * 이벤트 로그·문제 데이터·정답은 이 경계를 넘지 않는다.
 *
 * 전송 계층(PublicTransport)은 교체 가능하다.
 * - 지금: 같은 브라우저의 BroadcastChannel + localStorage (createBrowserPublicTransport)
 * - 이후: Supabase Realtime 구독 (서버가 계산한 public_state를 받음, ARCHITECTURE.md 14.3)
 *
 * ⚠ 이 경계는 "공개 화면 코드가 비공개 데이터를 다루지 않게" 할 뿐이다.
 *   정답 보안의 최종 경계는 서버 권한 검사로만 보장된다 (현재 미구현).
 */
import { normalizePublicView, type PublicView } from '../game/publicView';

export const PUBLIC_CHANNEL_NAME = 'somang:v2:public';
export const PUBLIC_STORAGE_KEY = 'somang:v2:public-view';

/** 연출 신호: 이동 건너뛰기, 로비 QR 패널 표시·숨김 (운영자 → 공개 화면, 게임 상태와 무관한 화면 연출) */
export type PublicSignal = 'skip-travel' | 'qr-show' | 'qr-hide';
const SIGNALS: readonly PublicSignal[] = ['skip-travel', 'qr-show', 'qr-hide'];

/** 공개 채널 메시지: 공개 상태 / 연출 신호 / 새 화면의 최신 상태 요청 */
export type PublicMessage =
  | { kind: 'view'; stamp: number; view: PublicView }
  | { kind: 'signal'; signal: PublicSignal }
  | { kind: 'hello' };

/** 전송 계층 추상화. post한 메시지는 자기 자신에게는 전달되지 않는다 (BroadcastChannel과 동일) */
export interface PublicTransport {
  post(msg: PublicMessage): void;
  listen(fn: (msg: unknown) => void): () => void;
  close(): void;
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** 공개 화면이 구독하는 읽기 전용 인터페이스 (ProjectorScreen의 ViewSource와 같은 모양) */
export interface PublicStateSource {
  getView(): PublicView;
  subscribe(listener: () => void): () => void;
  onSkipTravel(listener: () => void): () => void;
  /** 모든 연출 신호 (QR 표시·숨김 등) */
  onSignal(listener: (signal: PublicSignal) => void): () => void;
  hasReceived(): boolean; // 운영자 화면에서 상태를 한 번이라도 받았는가
  refresh(): void; // 최신 상태 다시 요청 (재연결·화면 복귀 시)
  close(): void;
}

export interface PublicStatePublisher {
  publish(view: PublicView): void;
  signal(signal: PublicSignal): void;
  close(): void;
}

/** 운영자 연결 전 표시할 빈 로비 상태 (문제·참가자 데이터 없음) */
export function waitingView(): PublicView {
  return {
    phase: 'lobby', questionIndex: -1, totalQuestions: 0, stage: null, stageMode: null,
    numberInStage: 0, stageQuestionCount: 0, revealedQuestionIds: [], revealedInStage: 0,
    timer: null, timerDefaultMs: 30_000, question: null, answer: null,
    participants: [], ranking: [], boss: null, escape: null,
    stagePhase: null, clearedStageIds: [], crossword: null,
  };
}

// ───────────────────────── 메시지 검사 ─────────────────────────

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** 최소한의 구조 검사: 다른 프로그램이 보낸 잘못된 메시지로 화면이 깨지지 않도록 */
function isPublicView(v: unknown): v is PublicView {
  return isObject(v)
    && (v.phase === 'lobby' || v.phase === 'playing' || v.phase === 'finished')
    && Array.isArray(v.participants) && Array.isArray(v.ranking)
    && typeof v.questionIndex === 'number';
}

function parseMessage(msg: unknown): PublicMessage | null {
  if (!isObject(msg)) return null;
  if (msg.kind === 'hello') return { kind: 'hello' };
  if (msg.kind === 'signal' && SIGNALS.includes(msg.signal as PublicSignal)) return { kind: 'signal', signal: msg.signal as PublicSignal };
  if (msg.kind === 'view' && typeof msg.stamp === 'number' && isPublicView(msg.view)) {
    return { kind: 'view', stamp: msg.stamp, view: msg.view };
  }
  return null;
}

function readSnapshot(storage: KeyValueStore | undefined): { stamp: number; view: PublicView } | null {
  try {
    const raw = storage?.getItem(PUBLIC_STORAGE_KEY);
    if (!raw) return null;
    const parsed = parseMessage({ kind: 'view', ...JSON.parse(raw) });
    return parsed?.kind === 'view' ? { stamp: parsed.stamp, view: parsed.view } : null;
  } catch {
    return null;
  }
}

function createEmitter() {
  const listeners = new Set<() => void>();
  return {
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    emit() { listeners.forEach((fn) => fn()); },
  };
}

// ───────────────────────── 발행 (운영자 화면) ─────────────────────────

export interface PublisherOptions {
  transport: PublicTransport;
  storage?: KeyValueStore; // 공개 화면 새로고침 복구용 마지막 상태 저장
  now?: () => number;
}

export function createPublicPublisher({ transport, storage, now = Date.now }: PublisherOptions): PublicStatePublisher {
  let last: Extract<PublicMessage, { kind: 'view' }> | null = null;
  const unlisten = transport.listen((raw) => {
    // 새로 열린 공개 화면이 요청하면 최신 상태를 다시 보낸다
    if (parseMessage(raw)?.kind === 'hello' && last) transport.post(last);
  });
  return {
    publish(view) {
      // stamp는 단조 증가: 같은 밀리초에 여러 번 발행해도 순서가 유지된다
      const stamp = Math.max(now(), (last?.stamp ?? 0) + 1);
      last = { kind: 'view', stamp, view };
      transport.post(last);
      try {
        storage?.setItem(PUBLIC_STORAGE_KEY, JSON.stringify({ stamp, view }));
      } catch (err) {
        console.error('[public] 공개 상태 저장 실패: 공개 화면 새로고침 시 복구가 늦어질 수 있습니다.', err);
      }
    },
    signal(signal) {
      transport.post({ kind: 'signal', signal });
    },
    close() {
      unlisten();
      transport.close();
    },
  };
}

// ───────────────────────── 수신 (공개 화면) ─────────────────────────

export interface SourceOptions {
  transport: PublicTransport;
  storage?: KeyValueStore;
  /** 저장소가 다른 창에서 바뀐 것을 알려 주는 훅 (브라우저 storage 이벤트, BroadcastChannel 미지원 대비) */
  watchStorage?: (onChange: () => void) => () => void;
}

export function createPublicSource({ transport, storage, watchStorage }: SourceOptions): PublicStateSource {
  const snapshot = readSnapshot(storage);
  let view = snapshot?.view ? normalizePublicView(snapshot.view) : waitingView();
  let stamp = snapshot?.stamp ?? -1;
  const changes = createEmitter();
  const skips = createEmitter();

  const accept = (nextStamp: number, nextView: PublicView) => {
    if (nextStamp < stamp) return; // 오래된 상태 무시
    stamp = nextStamp;
    view = normalizePublicView(nextView); // 예전 서버가 저장한 형식(exp/level)도 점수로 읽는다
    changes.emit();
  };

  const signalListeners = new Set<(signal: PublicSignal) => void>();
  const unlisten = transport.listen((raw) => {
    const msg = parseMessage(raw);
    if (msg?.kind === 'view') accept(msg.stamp, msg.view);
    if (msg?.kind === 'signal') {
      if (msg.signal === 'skip-travel') skips.emit();
      signalListeners.forEach((fn) => fn(msg.signal));
    }
  });
  const unwatch = watchStorage?.(() => {
    const s = readSnapshot(storage);
    if (s) accept(s.stamp, s.view);
  });
  transport.post({ kind: 'hello' });

  return {
    getView: () => view,
    subscribe: changes.subscribe,
    onSkipTravel: skips.subscribe,
    onSignal(fn) {
      signalListeners.add(fn);
      return () => { signalListeners.delete(fn); };
    },
    hasReceived: () => stamp >= 0,
    refresh: () => transport.post({ kind: 'hello' }),
    close() {
      unlisten();
      unwatch?.();
      transport.close();
    },
  };
}

// ───────────────────────── 브라우저 어댑터 ─────────────────────────

/** 같은 브라우저 안의 창끼리 연결 (BroadcastChannel). 미지원 환경에서는 아무것도 하지 않는다 */
export function createBrowserPublicTransport(): PublicTransport {
  let channel: BroadcastChannel | null = null;
  try {
    channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(PUBLIC_CHANNEL_NAME);
  } catch {
    channel = null;
  }
  return {
    post: (msg) => channel?.postMessage(msg),
    listen(fn) {
      const handler = (e: MessageEvent) => fn(e.data);
      channel?.addEventListener('message', handler);
      return () => channel?.removeEventListener('message', handler);
    },
    close: () => channel?.close(),
  };
}

/** localStorage 접근이 막힌 환경(시크릿 모드 등)에서도 예외 없이 동작하는 저장소 */
export function browserStorage(): KeyValueStore | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

/** 다른 창에서 공개 상태 저장값이 바뀌면 알림 */
export function watchBrowserStorage(onChange: () => void): () => void {
  const handler = (e: StorageEvent) => { if (e.key === PUBLIC_STORAGE_KEY) onChange(); };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}
