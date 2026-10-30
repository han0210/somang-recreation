/**
 * 게임 상태 저장소 + 창 간 동기화.
 *
 * - HostStore(진행자): 유일한 "쓰기" 주체. 명령을 엔진에 보내고, 이벤트 로그를
 *   localStorage에 저장(새로고침 복구) + BroadcastChannel로 다른 창(프로젝터)에 전파.
 * - ViewerStore(프로젝터): 읽기 전용. 로그를 받아 재생해 공개 상태(PublicView)를 만든다.
 *
 * 같은 노트북의 두 창 사이 동기화라서 인터넷이 없어도 동작한다.
 * (휴대폰 연동용 Supabase 미러링은 4단계에서 이 저장소 뒤에 추가 예정)
 */
import { createGameEngine, type GameEngine } from '../game/engine';
import { toPublicView, type PublicView } from '../game/publicView';
import type { CommandResult, GameCommand, GameContext, GameEvent, GameState } from '../game/types';

// v2: 스테이지 진행·타이머·commandId가 추가된 이벤트 형식 (v1 개발용 기록은 이어받지 않음)
const STORAGE_KEY = 'somang:v2:events';
const CHANNEL_NAME = 'somang:v2';

type Message =
  | { type: 'events'; events: GameEvent[] }
  | { type: 'hello' }
  | { type: 'skip-travel' }
  | { type: 'qr'; visible: boolean };

/** 화면(프로젝터)이 구독하는 읽기 전용 인터페이스 */
export interface ViewSource {
  getView(): PublicView;
  subscribe(listener: () => void): () => void;
  onSkipTravel(listener: () => void): () => void;
}

export interface HostStore extends ViewSource {
  getState(): GameState;
  getEvents(): readonly GameEvent[];
  dispatch(cmd: GameCommand): CommandResult;
  skipTravel(): void;
  setQrVisible(visible: boolean): void;
  /** QR 표시·숨김 신호 (로컬 모드: 공개 화면 발행기로 전달) */
  onQr(listener: (visible: boolean) => void): () => void;
  reset(): void;
  /** 이벤트 로그를 통째로 교체 (디자인 데모에서 원하는 장면을 바로 만들 때) */
  load(events: GameEvent[]): void;
}

export interface HostStoreOptions {
  /** false면 저장·창 간 동기화를 하지 않는 메모리 전용 저장소 (디자인 데모가 실제 게임 기록을 덮어쓰지 않도록) */
  persist?: boolean;
  /** 저장 키·창 간 채널 이름 뒤에 붙는 값 (명단 모드별로 기록을 분리, 예: ':official') */
  storageSuffix?: string;
}

function readStoredEvents(key = STORAGE_KEY): GameEvent[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as GameEvent[]) : [];
  } catch {
    return [];
  }
}

function writeStoredEvents(events: readonly GameEvent[], key = STORAGE_KEY): void {
  try {
    localStorage.setItem(key, JSON.stringify(events));
  } catch (err) {
    console.error('[store] 저장 실패: 새로고침 시 진행 상황이 사라질 수 있습니다.', err);
  }
}

function openChannel(name = CHANNEL_NAME): BroadcastChannel | null {
  try {
    return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(name);
  } catch {
    return null;
  }
}

/** 구독자 관리 헬퍼 */
function createEmitter() {
  const listeners = new Set<() => void>();
  return {
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    emit() {
      listeners.forEach((fn) => fn());
    },
  };
}

export function createHostStore(ctx: GameContext, { persist = true, storageSuffix = '' }: HostStoreOptions = {}): HostStore {
  const storageKey = STORAGE_KEY + storageSuffix;
  let engine: GameEngine = createGameEngine(ctx, persist ? readStoredEvents(storageKey) : []);
  let view = toPublicView(engine.state, ctx);
  const changes = createEmitter();
  const skips = createEmitter();
  const channel = persist ? openChannel(CHANNEL_NAME + storageSuffix) : null;

  const broadcast = (msg: Message) => channel?.postMessage(msg);
  const qrListeners = new Set<(visible: boolean) => void>();
  const commit = () => {
    view = toPublicView(engine.state, ctx);
    if (persist) writeStoredEvents(engine.events, storageKey);
    broadcast({ type: 'events', events: [...engine.events] });
    changes.emit();
  };

  channel?.addEventListener('message', (e: MessageEvent<Message>) => {
    const msg = e.data;
    if (msg.type === 'hello') broadcast({ type: 'events', events: [...engine.events] });
    // 진행자 창이 실수로 2개 열린 경우: 더 최신 로그를 따른다
    if (msg.type === 'events') {
      const lastSeq = msg.events.at(-1)?.seq ?? 0;
      if (lastSeq > engine.state.lastSeq) {
        engine = createGameEngine(ctx, msg.events);
        view = toPublicView(engine.state, ctx);
        changes.emit();
      }
    }
  });

  return {
    getView: () => view,
    getState: () => engine.state,
    getEvents: () => engine.events,
    subscribe: changes.subscribe,
    onSkipTravel: skips.subscribe,
    dispatch(cmd) {
      const result = engine.dispatch(cmd);
      if (result.ok && !result.duplicate) commit(); // 중복 commandId는 저장·전파할 변경이 없다
      return result;
    },
    skipTravel() {
      skips.emit();
      broadcast({ type: 'skip-travel' });
    },
    setQrVisible(visible) {
      qrListeners.forEach((fn) => fn(visible));
    },
    onQr(fn) {
      qrListeners.add(fn);
      return () => { qrListeners.delete(fn); };
    },
    reset() {
      engine = createGameEngine(ctx, []);
      commit();
    },
    load(events) {
      engine = createGameEngine(ctx, events);
      commit();
    },
  };
}

export function createViewerStore(ctx: GameContext): ViewSource {
  let view = toPublicView(createGameEngine(ctx, readStoredEvents()).state, ctx);
  const changes = createEmitter();
  const skips = createEmitter();
  const channel = openChannel();

  const load = (events: GameEvent[]) => {
    view = toPublicView(createGameEngine(ctx, events).state, ctx);
    changes.emit();
  };

  channel?.addEventListener('message', (e: MessageEvent<Message>) => {
    if (e.data.type === 'events') load(e.data.events);
    if (e.data.type === 'skip-travel') skips.emit();
  });
  // BroadcastChannel을 못 쓰는 환경 대비: localStorage 변경 이벤트로도 갱신
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) load(readStoredEvents());
  });
  channel?.postMessage({ type: 'hello' } satisfies Message);

  return { getView: () => view, subscribe: changes.subscribe, onSkipTravel: skips.subscribe };
}
