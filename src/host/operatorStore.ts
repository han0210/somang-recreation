import type { PublicView } from '../game/publicView';
import type { CommandResult, GameCommand, GameState } from '../game/types';

/**
 * 운영자 화면(HostPanel)이 쓰는 저장소 인터페이스.
 * - 로컬 모드: HostStore (같은 브라우저 안에서 즉시 처리, 동기 결과)
 * - 서버 모드: RemoteHostStore (Edge Function 왕복, 비동기 결과)
 */
export interface OperatorStore {
  getView(): PublicView;
  getState(): GameState;
  subscribe(listener: () => void): () => void;
  dispatch(cmd: GameCommand): CommandResult | Promise<CommandResult>;
  reset(): void | Promise<void>;
  skipTravel(): void;
  /** 로비 QR 패널 표시·숨김 (공개 화면 연출 신호, 게임 상태는 바뀌지 않음) */
  setQrVisible(visible: boolean): void;
  /**
   * 서버 모드만: QR 이름 확인으로 휴대폰이 연결된 참가자 (participantId → 연결 시각).
   * 없으면(로컬 모드) 카드는 기존처럼 입장/미입장만 표시한다. 바뀔 때만 새 객체를 돌려준다.
   */
  getDevices?(): Readonly<Record<string, string>>;
}
