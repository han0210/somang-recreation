/**
 * 운영자 참가자 카드의 상태 구분.
 *
 * 기존 입장 흐름(participant-join, docs/LOBBY_GAME_FLOW.md 1.5)은 두 단계다:
 * 1) confirm — QR에서 이름 확인 → 휴대폰 연결(participant_devices 행) → 로비에서 이동 가능. 게임 기록은 남기지 않는다.
 * 2) enter  — 로비 가운데 포털의 「입장하기」 → 엔진 BOARD 기록 → 참가자(점수 자격, 구원열차 탑승).
 * 예전 카드는 2)만 보고 나머지를 모두 '미입장'으로 써서, 로비에 들어와 있는 사람도 접속하지 않은 사람처럼 보였다.
 * 상태를 새로 저장하지 않고 이미 있는 두 원천(휴대폰 목록 · boarded)을 합쳐서 보여 주기만 한다.
 */
export type ParticipantStatus = 'absent' | 'lobby' | 'entered' | 'notEntered';

export const PARTICIPANT_STATUS_LABEL: Record<ParticipantStatus, string> = {
  absent: '미접속', // 휴대폰 연결 없음, 입장 기록 없음
  lobby: '로비 · 포털 입장 전', // 휴대폰 연결됨(이름 확인), 포털 입장 전
  entered: '입장', // BOARD 기록 있음 (카드에는 점수로 표시)
  notEntered: '미입장', // 휴대폰 목록을 모르는 로컬 모드: 입장 기록 없음
};

/**
 * @param boarded   엔진 상태의 입장 여부 (포털 입장 또는 운영자 수동 입장)
 * @param connected 이 세션에 휴대폰이 연결됐는지. undefined = 알 수 없음(로컬 모드)
 */
export function participantStatus({ boarded, connected }: { boarded: boolean; connected?: boolean }): ParticipantStatus {
  if (boarded) return 'entered';
  if (connected === undefined) return 'notEntered';
  return connected ? 'lobby' : 'absent';
}

export interface ParticipantSummary {
  total: number;
  /** 휴대폰 연결 수 (이 세션 명단 기준). 로컬 모드는 null */
  connected: number | null;
  /** 연결됐지만 포털 입장 전. 로컬 모드는 null */
  lobby: number | null;
  /** 입장(BOARD) 수 — 기존 정의 그대로 */
  entered: number;
}

/**
 * 운영자 상단 집계. 명단(participantIds)에 있는 사람만 센다 — 다른 세션·옛 기록의 ID는 무시.
 * @param devices 서버 휴대폰 목록(이미 이 세션·해제 안 된 것만). undefined면 로컬 모드
 */
export function summarizeParticipants(
  participantIds: readonly string[],
  boarded: Readonly<Record<string, boolean>>,
  devices: Readonly<Record<string, unknown>> | undefined,
): ParticipantSummary {
  const entered = participantIds.filter((id) => !!boarded[id]).length;
  if (!devices) return { total: participantIds.length, connected: null, lobby: null, entered };
  const connectedIds = participantIds.filter((id) => id in devices);
  return {
    total: participantIds.length,
    connected: connectedIds.length,
    lobby: connectedIds.filter((id) => !boarded[id]).length,
    entered,
  };
}
