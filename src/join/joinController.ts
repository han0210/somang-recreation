/**
 * 참가자 탑승 화면의 흐름 (화면과 분리된 순수 로직, 테스트 가능).
 *
 * 처음 열기 → (저장된 기기 토큰이 있으면) 재접속 확인 → 탑승 완료
 *          → (없으면) 이름 입력 → 후보 확인(동명이인이면 선택) → 탑승 확정 → 토큰 저장
 * 서버(participant-join)가 모든 판단을 하고, 이 코드는 결과에 따라 화면 상태만 바꾼다.
 */
import type { AvatarSpec } from '../game/types';
import type { JoinBody, JoinCandidate } from '../server/participantJoin';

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
  | { kind: 'done'; participant: { id: string; name: string; avatar: AvatarSpec }; boarded: boolean }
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

  async function init(): Promise<void> {
    const token = tokens.get(sessionId);
    if (!token) return set({ kind: 'enterName' });
    set({ kind: 'loading' });
    const res = await call({ action: 'resume', deviceToken: token }, init);
    if (!res) return;
    if (res.ok && 'participant' in res) return set({ kind: 'done', participant: res.participant, boarded: res.boarded });
    if (!res.ok && res.code === 'TOKEN_INVALID') tokens.clear(sessionId); // 운영자가 해제했거나 세션이 바뀜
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
      return set({ kind: 'done', participant: res.participant, boarded: res.boarded });
    }
    set({ kind: 'enterName', message: res.ok ? undefined : res.error });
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
    /** 확인 전 취소: 이름을 다시 입력 */
    back: () => set({ kind: 'enterName' }),
    retry: async () => { if (lastAction) await lastAction(); else await init(); },
  };
}

export type JoinController = ReturnType<typeof createJoinController>;
