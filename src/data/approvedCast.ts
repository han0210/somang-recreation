/**
 * 공식 명단에 붙이는 승인 캐릭터 그림 (2026-11-12 리허설용, 사용자 요청: 김하선·이혜진·유영훈·박예은).
 *
 * - 그림은 승인된 프로젝트 파생본(design-references/characters/animations/·pipeline/candidates/)을
 *   운영 폴더 public/assets/characters/cast/ 로 같은 바이트 복사한 것만 쓴다 (test/ 폴더는 로컬 테스트 전용).
 * - 걷기 시트(walkSprite, 128×128 × 6, 오른쪽 기준) → 못 불러오면 대체 그림(idleSprite, 128 한 장, 원래 왼쪽) → 기존 캐릭터.
 *   기존 캐릭터 정보(skin·hair 등)는 그대로 남겨 마지막 대체로 쓴다.
 * - 여기 없는 사람은 기존 캐릭터 그대로다. 사람을 추가할 때는 승인 기록(ROSTER.md) 후 이 표에만 한 줄 넣는다.
 */
import type { AvatarSpec } from '../game/types';

export type CastSprites = Required<Pick<AvatarSpec, 'walkSprite' | 'idleSprite' | 'idleFacing'>>;

const nfc = (s: string) => s.normalize('NFC');
const CAST = '/assets/characters/cast';
const DR = 'design-references/characters';

const ROWS: ReadonlyArray<readonly [name: string, id: string, walk: string, idleSource: string]> = [
  ['김하선', 'kim-ha-seon', 'kim-ha-seon-walk-v04-128x128x6.png', 'kim-ha-seon/v02/kim-ha-seon-B128-p64avg-logical-128.png'],
  ['이혜진', 'lee-hye-jin', 'lee-hye-jin-walk-v03-128x128x6.png', 'lee-hye-jin/v02/lee-hye-jin-B128-p64avg-logical-128.png'],
  ['유영훈', 'yoo-young-hoon', 'yoo-young-hoon-walk-v01-128x128x6.png', 'yoo-young-hoon/v01/yoo-young-hoon-B128-p64avg-logical-128.png'],
  ['박예은', 'park-ye-eun', 'park-ye-eun-walk-v01-128x128x6.png', 'park-ye-eun/v01/park-ye-eun-B128-p64avg-logical-128.png'],
];

/** 이름(NFC) → 운영 그림 경로 */
export const REHEARSAL_CAST: ReadonlyMap<string, CastSprites> = new Map(
  ROWS.map(([name, id, walk]) => [nfc(name), { walkSprite: `${CAST}/${walk}`, idleSprite: `${CAST}/${id}-idle-128.png`, idleFacing: 'left' as const }]),
);

/** 이름(NFC) → 복사 원본 (테스트에서 같은 바이트인지 확인) */
export const REHEARSAL_CAST_SOURCES: ReadonlyMap<string, { walk: string; idle: string }> = new Map(
  ROWS.map(([name, id, walk, idle]) => [nfc(name), { walk: `${DR}/animations/${id}/${walk}`, idle: `${DR}/pipeline/candidates/${idle}` }]),
);

/** 공식 참가자 이름의 승인 그림 (없으면 null = 기존 캐릭터) */
export function castSpritesFor(name: string): CastSprites | null {
  return REHEARSAL_CAST.get(nfc(name)) ?? null;
}
