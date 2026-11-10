/**
 * 참가자 휴대폰 화면의 흐름 (화면과 분리된 순수 로직, 테스트 가능).
 *
 * 이름 입력 → (동명이인이면 선택) → 캐릭터 확인 → [본인 확인 완료] 로비 → 포털 "입장하기" → [입장 완료] 대기
 * 스테이지를 완료하면(2026-11-06) 단계 사이 로비에서 다시 움직여 오른쪽 입구로 enter()를 한 번 더 보낸다.
 * 어느 로비·화면을 보여 줄지는 공개 상태의 위치(participantLocation)로 화면이 정하고, 이 상태는 "참가자인가(boarded)"와
 * 요청 중·방금 입장 같은 휴대폰 쪽 정보만 가진다.
 * - 다시 열면 언제나 이름부터 입력한다. 저장된 기기 토큰은 이름 확인(confirm) 때 함께 보내
 *   서버가 같은 참가자로 이어 주는 데만 쓰고, 이름 화면을 건너뛰는 데는 쓰지 않는다.
 * - 이름 확인은 포털 입장이 아니다. 입장은 enter()로 따로 요청한다.
 * 서버(participant-join)가 모든 판단을 하고, 이 코드는 결과에 따라 화면 상태만 바꾼다.
 */
import type { JoinBody, JoinCandidate, JoinParticipant } from '../server/participantJoin';

export interface TokenStore {
  get(sessionId: string): string | null;
  set(sessionId: string, token: string): void;
  clear(sessionId: string): void;
}

export type JoinState =
  | { kind: 'loading' }
  | { kind: 'enterName'; message?: string }
  | { kind: 'choose'; candidates: JoinCandidate[]; name: string }
  | { kind: 'confirm'; candidate: JoinCandidate; name: string }
  | { kind: 'busy' }
  /** IN_LOBBY: 캐릭터를 움직일 수 있음. entering = 입장 요청 중(중복 전송 방지) */
  | { kind: 'lobby'; participant: JoinParticipant; entering: boolean; message?: string }
  /**
   * ENTERED: 참가자가 됨 (처음 포털·단계 사이 입구·진행 중 참가). justEntered = 방금 이 화면에서 입장(연출용).
   * enteredKey = 마지막으로 입장에 성공한 장면 키 (공개 상태가 늦게 와도 단계 사이 로비에서 바로 대기 화면을 보여 주기 위함).
   * entering = 단계 사이 입구 입장 요청 중 (중복 전송 방지)
   */
  | { kind: 'entered'; participant: JoinParticipant; justEntered: boolean; enteredKey?: string; entering?: boolean; message?: string }
  | { kind: 'error'; message: string; retry: boolean };

interface Options {
  sessionId: string;
  /** 서버 호출. 네트워크 오류면 throw, 서버 응답(4xx 포함)이면 본문 반환 */
  invoke(body: Record<string, unknown>): Promise<JoinBody>;
  tokens: TokenStore;
}

const NETWORK_MESSAGE = '연결이 불안정해요. 잠시 후 다시 시도해 주세요.';

export function createJoinController({ sessionId, invoke, tokens }: Options) {
  let state: JoinState = { kind: 'loading' };
  let lastAction: (() => Promise<void>) | null = null;
  const listeners = new Set<() => void>();
  const set = (next: JoinState) => {
    state = next;
    listeners.forEach((fn) => fn());
  };

  /** 서버 호출 공통 처리: 네트워크 오류는 재시도 가능한 오류 화면 */
  const call = async (body: Record<string, unknown>, again: () => Promise<void>): Promise<JoinBody | null> => {
    try {
      return await invoke({ sessionId, ...body });
    } catch {
      lastAction = again;
      set({ kind: 'error', message: NETWORK_MESSAGE, retry: true });
      return null;
    }
  };

  /** 처음 열기: 저장된 토큰이 있어도 이름 입력부터 (승인된 정책) */
  async function init(): Promise<void> {
    set({ kind: 'enterName' });
  }

  async function submitName(name: string): Promise<void> {
    set({ kind: 'busy' });
    const res = await call({ action: 'lookup', name }, () => submitName(name));
    if (!res) return;
    if (!res.ok) return set({ kind: 'enterName', message: res.error });
    if (!('candidates' in res)) return set({ kind: 'enterName' });
    if (res.candidates.length === 1) return set({ kind: 'confirm', candidate: res.candidates[0]!, name });
    set({ kind: 'choose', candidates: res.candidates, name });
  }

  function choose(participantId: string): void {
    if (state.kind !== 'choose') return;
    const candidate = state.candidates.find((c) => c.participantId === participantId);
    if (candidate) set({ kind: 'confirm', candidate, name: state.name });
  }

  /** 본인 확인: 성공하면 로비로 (이미 입장한 사람이면 입장 상태로) */
  async function confirm(): Promise<void> {
    if (state.kind !== 'confirm') return;
    const { candidate, name } = state;
    const retry = async () => { set({ kind: 'confirm', candidate, name }); await confirm(); };
    set({ kind: 'busy' });
    const res = await call(
      { action: 'confirm', participantId: candidate.participantId, name, deviceToken: tokens.get(sessionId) ?? undefined },
      retry,
    );
    if (!res) return;
    if (res.ok && 'deviceToken' in res) {
      tokens.set(sessionId, res.deviceToken);
      return set(res.entered
        ? { kind: 'entered', participant: res.participant, justEntered: false }
        : { kind: 'lobby', participant: res.participant, entering: false });
    }
    set({ kind: 'enterName', message: res.ok ? undefined : res.error });
  }

  /**
   * 입장 (처음 포털 / 단계 사이 입구 / 진행 중 참가). 요청 중에는 다시 보내지 않는다 (연타·중복 터치 방지).
   * 어떤 기록을 남길지는 서버가 지금 공유 단계로 정한다.
   * @param x 내 캐릭터의 현재 위치 (서버가 포털·입구 거리 확인). 진행 중 참가는 null
   * @param sceneKey 지금 화면의 장면 키 (성공하면 enteredKey로 기억)
   */
  async function enter(x: number | null, sceneKey = 'initial'): Promise<void> {
    if ((state.kind !== 'lobby' && state.kind !== 'entered') || state.entering) return;
    const before = state;
    const participant = state.participant;
    const token = tokens.get(sessionId);
    if (!token) return set({ kind: 'enterName', message: '이름을 다시 입력해 주세요.' });
    const restore = (message?: string) => set(before.kind === 'lobby'
      ? { kind: 'lobby', participant, entering: false, message }
      : { ...before, entering: false, justEntered: false, message });
    set(before.kind === 'lobby' ? { kind: 'lobby', participant, entering: true } : { ...before, entering: true, message: undefined });
    let res: JoinBody;
    try {
      res = await invoke({ sessionId, action: 'enter', deviceToken: token, ...(x === null ? {} : { x: Math.round(x) }) });
    } catch {
      return restore(NETWORK_MESSAGE);
    }
    if (res.ok && 'alreadyEntered' in res) return set({ kind: 'entered', participant, justEntered: !res.alreadyEntered, enteredKey: sceneKey });
    if (!res.ok && res.code === 'TOKEN_INVALID') {
      tokens.clear(sessionId); // 운영자가 연결을 해제했거나 세션이 바뀜
      return set({ kind: 'enterName', message: '연결이 해제되었어요. 이름을 다시 입력해 주세요.' });
    }
    restore(res.ok ? undefined : res.error);
  }

  /**
   * 공개 상태(운영자 조작 포함)와 맞추기: 운영자가 입장을 취소하면 로비로,
   * 운영자가 대신 입장 처리하면 입장 상태로.
   */
  function syncEntered(entered: boolean): void {
    if (state.kind === 'entered' && !entered) set({ kind: 'lobby', participant: state.participant, entering: false });
    else if (state.kind === 'lobby' && entered && !state.entering) set({ kind: 'entered', participant: state.participant, justEntered: false });
  }

  return {
    getState: () => state,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    init,
    submitName,
    choose,
    confirm,
    enter,
    syncEntered,
    /** 로비 안내 문구 닫기 */
    clearMessage() {
      if ((state.kind === 'lobby' || state.kind === 'entered') && state.message) set({ ...state, message: undefined });
    },
    /** 확인 전 취소: 이름을 다시 입력 */
    back: () => set({ kind: 'enterName' }),
    retry: async () => { if (lastAction) await lastAction(); else await init(); },
  };
}

export type JoinController = ReturnType<typeof createJoinController>;
