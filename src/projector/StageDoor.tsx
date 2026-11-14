/**
 * Stage 3 방 전환 문 (2026-11-14 사용자 결정: 블랙아웃 없이 문 연출만) — 보이는 것만, 점수·진행·명령과 무관.
 *
 *   방 완료 → 완성 비밀번호(3초) → 문이 닫힘(closing) → 닫힌 채 완료 문구(closed)
 *   운영자 「다음 ▶」 → 사이 단계 동안 닫힌 문 → 다음 방 위에서 문이 열림(opening)
 *   Stage 3 도착 → 「다음 ▶」 → 문이 닫힘 → ROOM 1 위에서 열림
 *
 * 문짝은 승인 그림 두 장(stage3DoorAssets). 열림은 기존 방 문과 같은 움직임(앞 30% 멈춤 → 계단식으로 밖으로).
 * 동작 줄이기: 닫힘·열림 움직임 없이 결과만.
 */
import type { CSSProperties } from 'react';
import { doorLeafStyle } from './stage3DoorAssets';

export type StageDoorMode = 'closing' | 'closed' | 'opening';

/** 닫히는 시간 */
export const DOOR_CLOSE_MS = 900;
/** 열리는 시간: ROOM 1 → 2 (기존 ROOM 1 문), ROOM 2 → 3 (기존 ROOM 2 출구) */
export const DOOR_OPEN_MS = { room1: 3200, room2: 2600 } as const;

export function StageDoor({ mode, text = null, openMs = DOOR_OPEN_MS.room1 }: { mode: StageDoorMode; text?: string | null; openMs?: number }) {
  const style = { '--s3-door-open': `${openMs}ms`, '--s3-door-close': `${DOOR_CLOSE_MS}ms` } as CSSProperties;
  return (
    <div className={`s3-door ${mode}`} style={style} aria-hidden={!text} aria-live={text ? 'polite' : undefined}>
      <div className="s3-door-leaf left" style={doorLeafStyle('left')} />
      <div className="s3-door-leaf right" style={doorLeafStyle('right')} />
      {text && <div className="s3-door-text">{text}</div>}
    </div>
  );
}
