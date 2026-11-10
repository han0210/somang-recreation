/**
 * 서버 모드 운영자 저장소 (O3).
 *
 * - 명령은 Edge Function `game-command`로 보내고, 서버가 같은 엔진으로 검증·기록한다.
 * - 운영자 화면의 상태는 서버 이벤트 로그를 로컬 엔진으로 재생해 만든다 (운영자는 RLS로 로그·콘텐츠를 읽을 수 있음).
 *   공개 상태는 서버가 발행하므로 이 저장소는 공개 화면에 아무것도 보내지 않는다 (이동 건너뛰기 방송 제외).
 * - 명령은 큐로 한 번에 하나씩 보낸다 (동시 쓰기 충돌 방지). 네트워크 실패는 같은 commandId로 재시도한다.
 * - Realtime 재연결·초기화 알림을 받으면 로그를 다시 읽어 복구한다.
 */
import { createGameEngine, type GameEngine, validateCommand } from '../game/engine';
import { type PublicView, toPublicView } from '../game/publicView';
import type { CommandResult, GameCommand, GameContext, GameEvent } from '../game/types';
import type { OperatorStore } from '../host/operatorStore';
import type { ServiceBody } from '../server/commandService';

export type RealtimeStatus = 'live' | 'reconnecting' | 'reset';

export interface RemoteApi {
  /** 네트워크 오류면 throw, 서버가 응답하면 본문 반환 (4xx 포함) */
  sendCommand(payload: { sessionId: string; command: GameCommand }): Promise<ServiceBody>;
  sendReset(sessionId: string): Promise<ServiceBody>;
  loadEvents(sessionId: string): Promise<GameEvent[]>;
  subscribeEvents(sessionId: string, onEvent: (e: GameEvent) => void, onStatus: (s: RealtimeStatus) => void): () => void;
  broadcastSkip(sessionId: string): void;
  broadcastQr(sessionId: string, visible: boolean): void;
  /** 운영자 정정: 참가자 휴대폰 연결 해제 + 하차 (game-command release). 네트워크 오류면 throw */
  releaseParticipant(sessionId: string, participantId: string, commandId: string): Promise<ServiceBody>;
  /** QR로 연결된 휴대폰 (운영자 RLS 권한) */
  loadDevices(sessionId: string): Promise<{ participantId: string; createdAt: string }[]>;
  subscribeDevices(sessionId: string, onChange: () => void): () => void;
  /**
   * 공개 상태(public_states) 변경 알림 (선택). 휴대폰 입장처럼 운영자가 보내지 않은 이벤트를
   * game_events 실시간 알림을 놓쳐도 따라잡기 위한 보조 신호 (2026-11-10 현장 확인: 입장이 운영자 화면에 안 뜸).
   */
  subscribePublicState?(sessionId: string, onChange: () => void): () => void;
}

export interface SyncStatus {
  connection: 'connecting' | 'live' | 'reconnecting';
  lastSeq: number;
  pending: number; // 처리 중인 명령 수
  lastError: string | null;
}

export interface RemoteHostStore extends OperatorStore {
  start(): Promise<void>;
  close(): void;
  getSyncStatus(): SyncStatus;
  /** 참가자 ID → 휴대폰 연결 시각 */
  getDevices(): Record<string, string>;
  releaseParticipant(participantId: string): Promise<{ ok: true } | { ok: false; error: string }>;
}

interface Options {
  newId?: () => string;
  retries?: number;
  retryDelayMs?: number;
  /** 실시간 알림을 놓쳤을 때를 대비한 주기적 따라잡기 간격 (0이면 끔). 기본 8초 */
  pollMs?: number;
}

export function createRemoteHostStore(ctx: GameContext, sessionId: string, api: RemoteApi, opts: Options = {}): RemoteHostStore {
  const newId = opts.newId ?? (() => crypto.randomUUID());
  const retries = opts.retries ?? 2;
  const retryDelayMs = opts.retryDelayMs ?? 700;

  let engine: GameEngine = createGameEngine(ctx, []);
  let view: PublicView = toPublicView(engine.state, ctx);
  let status: SyncStatus = { connection: 'connecting', lastSeq: 0, pending: 0, lastError: null };
  let queue: Promise<unknown> = Promise.resolve();
  let unsubscribe: (() => void) | null = null;
  let unsubscribeDevices: (() => void) | null = null;
  let devices: Record<string, string> = {};
  // start/close 세대 번호: React StrictMode처럼 start → close → start가 겹치면
  // 늦게 끝난 이전 start는 구독하지 않고 끝난다 (같은 Realtime 채널 중복 구독 방지)
  let generation = 0;
  const listeners = new Set<() => void>();

  const emit = () => listeners.forEach((fn) => fn());
  const setStatus = (patch: Partial<SyncStatus>) => {
    status = { ...status, ...patch };
    emit();
  };
  const rebuild = (events: readonly GameEvent[]) => {
    engine = createGameEngine(ctx, events);
    view = toPublicView(engine.state, ctx);
    setStatus({ lastSeq: engine.state.lastSeq });
  };
  const reload = async () => rebuild(await api.loadEvents(sessionId));
  /**
   * 따라잡기: 서버 로그를 읽어 지금보다 앞선 경우에만 반영 (늦게 도착한 응답이 화면을 되돌리지 않게).
   * 여러 신호가 겹쳐도 한 번에 하나만 읽고, 읽는 중에 또 신호가 오면 끝난 뒤 한 번 더 읽는다.
   */
  let catching: Promise<void> | null = null;
  let catchAgain = false;
  const catchUp = (): Promise<void> => {
    if (catching) { catchAgain = true; return catching; }
    catching = (async () => {
      try {
        do {
          catchAgain = false;
          const events = await api.loadEvents(sessionId);
          const last = events.reduce((m, e) => Math.max(m, e.seq), 0);
          if (last > engine.state.lastSeq) rebuild(events);
        } while (catchAgain);
      } catch {
        // 보조 경로: 실패해도 다음 신호·주기에서 다시 시도
      } finally {
        catching = null;
      }
    })();
    return catching;
  };
  let unsubscribePublic: (() => void) | null = null;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  const pollMs = opts.pollMs ?? 8000;
  const reloadDevices = async () => {
    try {
      const rows = await api.loadDevices(sessionId);
      const next: Record<string, string> = Object.fromEntries(rows.map((r) => [r.participantId, r.createdAt]));
      // 그대로면 같은 객체 유지: 주기 확인마다 화면이 다시 그려지지 않게 (useSyncExternalStore 비교)
      const same = Object.keys(next).length === Object.keys(devices).length && Object.entries(next).every(([k, v]) => devices[k] === v);
      if (same) return;
      devices = next;
      emit();
    } catch {
      // 휴대폰 목록은 보조 정보: 실패해도 게임 진행에는 영향 없음
    }
  };

  /** 서버에서 확정된 이벤트 반영: 다음 순번이면 이어 붙이고, 빠진 것이 있으면 전체를 다시 읽는다 */
  const applyConfirmed = async (event: GameEvent | undefined) => {
    if (!event || event.seq <= engine.state.lastSeq) return;
    if (event.seq === engine.state.lastSeq + 1) rebuild([...engine.events, event]);
    else await reload();
  };

  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  async function send(cmd: GameCommand): Promise<CommandResult> {
    // 즉시 확인할 수 있는 규칙 위반은 서버로 보내지 않는다 (최종 판단은 서버)
    const local = validateCommand(engine.state, cmd, ctx, Date.now());
    if (!local.ok) return local;
    const command = { ...cmd, commandId: cmd.commandId ?? newId() };
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const body = await api.sendCommand({ sessionId, command });
        if (!body.ok) {
          if (body.code === 'CONFLICT' || body.code === 'REJECTED') await reload();
          setStatus({ lastError: body.error });
          return { ok: false, error: body.error };
        }
        await applyConfirmed(body.event);
        setStatus({ lastError: null });
        if (!body.event) return { ok: false, error: '서버 응답에 이벤트가 없습니다.' };
        return { ok: true, event: body.event, duplicate: body.duplicate };
      } catch {
        if (attempt < retries) await wait(retryDelayMs * (attempt + 1));
      }
    }
    setStatus({ lastError: '서버에 연결하지 못했습니다. 네트워크를 확인한 뒤 다시 시도해 주세요.' });
    return { ok: false, error: '서버에 연결하지 못했습니다. 네트워크를 확인한 뒤 다시 시도해 주세요.' };
  }

  /** 명령을 하나씩 순서대로 처리 */
  const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
    setStatus({ pending: status.pending + 1 });
    const run = queue.then(task, task);
    queue = run.catch(() => undefined);
    return run.finally(() => setStatus({ pending: status.pending - 1 }));
  };

  return {
    async start() {
      const gen = ++generation;
      await reload();
      if (gen !== generation) return; // 그 사이 close() 또는 새 start()가 있었음
      unsubscribeDevices?.();
      unsubscribeDevices = api.subscribeDevices(sessionId, () => void reloadDevices());
      void reloadDevices();
      unsubscribePublic?.();
      unsubscribePublic = api.subscribePublicState?.(sessionId, () => void catchUp()) ?? null;
      if (pollTimer) clearInterval(pollTimer);
      // 주기 확인: 게임 기록 + 휴대폰 목록 (participant_devices Realtime 알림을 놓쳐도 로비 연결이 보이게)
      pollTimer = pollMs > 0 ? setInterval(() => { void catchUp(); void reloadDevices(); }, pollMs) : null;
      unsubscribe?.();
      unsubscribe = api.subscribeEvents(
        sessionId,
        (event) => void applyConfirmed(event),
        (s) => {
          if (s === 'reconnecting') setStatus({ connection: 'reconnecting' });
          else {
            setStatus({ connection: 'live' });
            void reload(); // 재연결·초기화 후 놓친 변경 복구
            void reloadDevices();
          }
        },
      );
    },
    close() {
      generation++;
      unsubscribe?.();
      unsubscribe = null;
      unsubscribeDevices?.();
      unsubscribeDevices = null;
      unsubscribePublic?.();
      unsubscribePublic = null;
      if (pollTimer) clearInterval(pollTimer);
      pollTimer = null;
      // 화면 구독자(listeners)는 각자 해제하므로 여기서 지우지 않는다 (재시작 후에도 화면 갱신 유지)
    },
    getView: () => view,
    getState: () => engine.state,
    getSyncStatus: () => status,
    getDevices: () => devices,
    releaseParticipant: (participantId) => enqueue(async () => {
      const commandId = newId();
      for (let attempt = 0; attempt <= retries; attempt++) {
        try {
          const body = await api.releaseParticipant(sessionId, participantId, commandId);
          await reload();
          await reloadDevices();
          if (!body.ok) {
            setStatus({ lastError: body.error });
            return { ok: false as const, error: body.error };
          }
          setStatus({ lastError: null });
          return { ok: true as const };
        } catch {
          if (attempt < retries) await wait(retryDelayMs * (attempt + 1));
        }
      }
      const error = '서버에 연결하지 못했습니다. 네트워크를 확인한 뒤 다시 시도해 주세요.';
      setStatus({ lastError: error });
      return { ok: false as const, error };
    }),
    subscribe(fn) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    dispatch: (cmd) => enqueue(() => send(cmd)),
    reset: () => enqueue(async () => {
      const body = await api.sendReset(sessionId);
      if (!body.ok) setStatus({ lastError: body.error });
      await reload();
    }),
    skipTravel: () => api.broadcastSkip(sessionId),
    setQrVisible: (visible: boolean) => api.broadcastQr(sessionId, visible),
  };
}
