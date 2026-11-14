/**
 * 공식 명단에 붙이는 승인 캐릭터 그림 (2026-11-12 리허설용 4명 → 2026-11-14 승인 걷기 시트가 있는 18명 전원, 사용자 요청).
 * 2026-11-14: 안우리 v02·남원빈 v01 승인 → 19명, b08이 임동호 → 김예훈으로 바뀌고 김예훈 v01 승인 → 공식 명단 20명 전원.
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

const ROWS: ReadonlyArray<readonly [name: string, id: string, walk: string, idleSource: string, idleFile: string]> = [
  // 2026-11-12 리허설 4명. 2026-11-14: 유영훈은 발 정렬 v02, 이혜진은 핑크 트위드 v04(후보 v03)로 바꿈 — 운영 그림을 덮어쓰지 않도록
  // 바뀐 대체 그림은 새 파일 이름(-idle-vNN-128.png)으로 둔다. 이전 파일(walk v01·v03, -idle-128.png)은 public에 보존만
  ['김하선', 'kim-ha-seon', 'kim-ha-seon-walk-v04-128x128x6.png', 'kim-ha-seon/v02/kim-ha-seon-B128-p64avg-logical-128.png', 'kim-ha-seon-idle-128.png'],
  ['이혜진', 'lee-hye-jin', 'lee-hye-jin-walk-v04-128x128x6.png', 'lee-hye-jin/v03/lee-hye-jin-B128-p64avg-logical-128.png', 'lee-hye-jin-idle-v03-128.png'],
  ['유영훈', 'yoo-young-hoon', 'yoo-young-hoon-walk-v02-128x128x6.png', 'yoo-young-hoon/v02/yoo-young-hoon-B128-p64avg-logical-128.png', 'yoo-young-hoon-idle-v02-128.png'],
  ['박예은', 'park-ye-eun', 'park-ye-eun-walk-v01-128x128x6.png', 'park-ye-eun/v01/park-ye-eun-B128-p64avg-logical-128.png', 'park-ye-eun-idle-128.png'],
  // 2026-11-14: ROSTER에 걷기 시트가 승인된 나머지 15명 (공통 생성기 walk_sheet.py, cast-b128-p64-avg-v2).
  // 안우리는 검정 가디건 승인본 기준 v02(후보 v02), 남원빈은 approved/남원빈.png(= person-025 v01) 기준 v01
  ['김의종', 'kim-ui-jong', 'kim-ui-jong-walk-v02-128x128x6.png', 'kim-ui-jong/v02/kim-ui-jong-B128-p64avg-logical-128.png', 'kim-ui-jong-idle-v02-128.png'],
  ['노태열', 'noh-tae-yeol', 'noh-tae-yeol-walk-v02-128x128x6.png', 'noh-tae-yeol/v02/noh-tae-yeol-B128-p64avg-logical-128.png', 'noh-tae-yeol-idle-v02-128.png'],
  ['정병관', 'jung-byung-kwan', 'jung-byung-kwan-walk-v02-128x128x6.png', 'jung-byung-kwan/v02/jung-byung-kwan-B128-p64avg-logical-128.png', 'jung-byung-kwan-idle-v02-128.png'],
  ['안준혁', 'ahn-jun-hyuk', 'ahn-jun-hyuk-walk-v01-128x128x6.png', 'ahn-jun-hyuk/v01/ahn-jun-hyuk-B128-p64avg-logical-128.png', 'ahn-jun-hyuk-idle-v01-128.png'],
  ['정의찬', 'jung-eui-chan', 'jung-eui-chan-walk-v02-128x128x6.png', 'jung-eui-chan/v02/jung-eui-chan-B128-p64avg-logical-128.png', 'jung-eui-chan-idle-v02-128.png'],
  ['백창대', 'baek-chang-dae', 'baek-chang-dae-walk-v02-128x128x6.png', 'baek-chang-dae/v02/baek-chang-dae-B128-p64avg-logical-128.png', 'baek-chang-dae-idle-v02-128.png'],
  ['최현근', 'choi-hyun-geun', 'choi-hyun-geun-walk-v01-128x128x6.png', 'choi-hyun-geun/v01/choi-hyun-geun-B128-p64avg-logical-128.png', 'choi-hyun-geun-idle-v01-128.png'],
  ['반예선', 'ban-ye-seon', 'ban-ye-seon-walk-v01-128x128x6.png', 'ban-ye-seon/v01/ban-ye-seon-B128-p64avg-logical-128.png', 'ban-ye-seon-idle-v01-128.png'],
  ['류수정', 'ryu-su-jeong', 'ryu-su-jeong-walk-v01-128x128x6.png', 'ryu-su-jeong/v01/ryu-su-jeong-B128-p64avg-logical-128.png', 'ryu-su-jeong-idle-v01-128.png'],
  ['양은하', 'yang-eun-ha', 'yang-eun-ha-walk-v01-128x128x6.png', 'yang-eun-ha/v01/yang-eun-ha-B128-p64avg-logical-128.png', 'yang-eun-ha-idle-v01-128.png'],
  ['안우리', 'ahn-woo-ri', 'ahn-woo-ri-walk-v02-128x128x6.png', 'ahn-woo-ri/v02/ahn-woo-ri-B128-p64avg-logical-128.png', 'ahn-woo-ri-idle-v02-128.png'],
  ['박유빈', 'park-yu-bin', 'park-yu-bin-walk-v01-128x128x6.png', 'park-yu-bin/v01/park-yu-bin-B128-p64avg-logical-128.png', 'park-yu-bin-idle-v01-128.png'],
  ['윤소정', 'yoon-so-jung', 'yoon-so-jung-walk-v01-128x128x6.png', 'yoon-so-jung/v01/yoon-so-jung-B128-p64avg-logical-128.png', 'yoon-so-jung-idle-v01-128.png'],
  ['이차영', 'lee-cha-young', 'lee-cha-young-walk-v02-128x128x6.png', 'lee-cha-young/v02/lee-cha-young-B128-p64avg-logical-128.png', 'lee-cha-young-idle-v02-128.png'],
  ['남원빈', 'nam-won-bin', 'nam-won-bin-walk-v01-128x128x6.png', 'nam-won-bin/v01/nam-won-bin-B128-p64avg-logical-128.png', 'nam-won-bin-idle-v01-128.png'],
  // 김예훈(b08, 2026-11-14 임동호 대신): approved/김예훈.png(= person-028 v01) 기준. 반투명 알파는 128 후보·시트에서만 0/255
  ['김예훈', 'kim-ye-hoon', 'kim-ye-hoon-walk-v01-128x128x6.png', 'kim-ye-hoon/v01/kim-ye-hoon-B128-p64avg-logical-128.png', 'kim-ye-hoon-idle-v01-128.png'],
];

/** 이름(NFC) → 운영 그림 경로 */
export const REHEARSAL_CAST: ReadonlyMap<string, CastSprites> = new Map(
  ROWS.map(([name, , walk, , idleFile]) => [nfc(name), { walkSprite: `${CAST}/${walk}`, idleSprite: `${CAST}/${idleFile}`, idleFacing: 'left' as const }]),
);

/** 이름(NFC) → 복사 원본 (테스트에서 같은 바이트인지 확인) */
export const REHEARSAL_CAST_SOURCES: ReadonlyMap<string, { walk: string; idle: string }> = new Map(
  ROWS.map(([name, id, walk, idle]) => [nfc(name), { walk: `${DR}/animations/${id}/${walk}`, idle: `${DR}/pipeline/candidates/${idle}` }]),
);

/** 공식 참가자 이름의 승인 그림 (없으면 null = 기존 캐릭터) */
export function castSpritesFor(name: string): CastSprites | null {
  return REHEARSAL_CAST.get(nfc(name)) ?? null;
}
