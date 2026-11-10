/**
 * 로컬 로비 테스트 출연자 (모의 서버 로비 테스트 전용, 2026-11-02).
 * 기존 테스트용 더미 걷는 사람들 대신 유영훈·반예선 두 명으로 로비를 확인한다.
 *
 * - 운영(Supabase) 데이터·공식 콘텐츠에는 쓰지 않는다. 운영 화면은 idleSprite가 없으므로 기존 캐릭터 그대로다.
 * - 캐릭터는 승인된 Idle PNG 원본(design-references/characters/revisions/)의 복사본
 *   (public/assets/characters/test/)을 쓴다. 원본은 옮기거나 고치지 않는다.
 * - 이름 비교는 NFC로 정규화한다 (macOS 파일 이름 등에서 온 NFD 한글도 같은 이름으로 본다).
 */
import type { Participant } from '../game/types';
import { PORTAL_X } from '../lobby/geometry';
import { officialParticipants } from './officialRoster';

const nfc = (s: string) => s.normalize('NFC');

/** 승인된 Idle PNG (이름 → 브라우저용 복사본 경로) */
export const TEST_IDLE_SPRITES: ReadonlyMap<string, string> = new Map([
  ['유영훈', '/assets/characters/test/yoo-young-hoon-idle-v1-64x64.png'],
  ['반예선', '/assets/characters/test/ban-ye-seon-idle-v1-64x64.png'],
].map(([name, path]) => [nfc(name!), path!]));

/** 이름(NFC 정규화)으로 테스트 Idle PNG 경로 찾기 */
export function testIdleSpriteFor(name: string): string | null {
  return TEST_IDLE_SPRITES.get(nfc(name)) ?? null;
}

/** 포털 왼쪽·오른쪽 테스트 위치 (게임 좌표). 포털 입구와 가운데 길(PORTAL_X ± 입장 범위)은 비워 둔다 */
export const TEST_LOBBY_OFFSET = 124;

export interface LobbyTestActor extends Participant {
  /** 로비 테스트에서 서 있을 x (게임 좌표) */
  lobbyX: number;
}

/**
 * 로비 테스트 출연자 2명: 유영훈(포털 왼쪽), 반예선(포털 오른쪽).
 * ID·이름·좌석은 공식 명단 그대로, 캐릭터만 승인된 Idle PNG를 붙인다 (못 불러오면 기존 캐릭터).
 */
export function lobbyTestCast(): LobbyTestActor[] {
  const roster = officialParticipants();
  const pick = (name: string, lobbyX: number): LobbyTestActor => {
    const p = roster.find((x) => nfc(x.name) === nfc(name));
    if (!p) throw new Error(`공식 명단에 없는 테스트 출연자: ${name}`);
    const idleSprite = testIdleSpriteFor(p.name);
    return { ...p, name: nfc(p.name), avatar: { ...p.avatar, ...(idleSprite ? { idleSprite } : {}) }, lobbyX };
  };
  return [pick('유영훈', PORTAL_X - TEST_LOBBY_OFFSET), pick('반예선', PORTAL_X + TEST_LOBBY_OFFSET)];
}
