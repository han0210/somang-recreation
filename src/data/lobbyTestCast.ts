/**
 * 로컬 로비 테스트 출연자 (모의 서버 로비 테스트 전용, 2026-11-02).
 * 기존 테스트용 더미 걷는 사람들 대신 유영훈·반예선 (+ 슬라이드 파일럿 김하선, 걷기 시트 파일럿 이혜진)으로 로비를 확인한다.
 *
 * - 운영(Supabase) 데이터·공식 콘텐츠에는 쓰지 않는다. 운영 화면은 idleSprite가 없으므로 기존 캐릭터 그대로다.
 * - 캐릭터는 승인된 Idle PNG 원본(design-references/characters/revisions/)의 복사본
 *   (public/assets/characters/test/)을 쓴다. 원본은 옮기거나 고치지 않는다.
 * - 이름 비교는 NFC로 정규화한다 (macOS 파일 이름 등에서 온 NFD 한글도 같은 이름으로 본다).
 */
import type { Participant } from '../game/types';
import { MAX_X, MIN_X, PORTAL_X } from '../lobby/geometry';
import { officialParticipants } from './officialRoster';

const nfc = (s: string) => s.normalize('NFC');

/** 승인된 Idle PNG (이름 → 브라우저용 복사본 경로) */
export const TEST_IDLE_SPRITES: ReadonlyMap<string, string> = new Map([
  // 유영훈 2026-11-12: 승인 그림 approved/유영훈.png(정장, ROSTER test1 v07) → cast-b128-p64-avg-v2 후보 그대로 (원래 왼쪽을 봄).
  // 걷기 시트를 못 불러올 때의 대체 그림. 이전 64×64 그림(다른 옷)은 public에 보존만
  // 2026-11-14: 발 정렬 승인본 approved/유영훈-v01.png(SHA-256 b5ee958f…) → 후보 yoo-young-hoon/v02 그대로. v01 그림은 보존만
  ['유영훈', '/assets/characters/test/yoo-young-hoon-idle-b128avg-v02-128x128.png'],
  // 반예선 2026-11-13: 승인 그림 → cast-b128-p64-avg-v2 후보 그대로 (원래 왼쪽). 이전 64×64 그림은 보존만
  ['반예선', '/assets/characters/test/ban-ye-seon-idle-b128avg-v01-128x128.png'],
  // 추천안 A(슬라이드 이동) 파일럿: 승인 원본 → 캐스트 공통 설정 cast-b128-p64-avg-v2(면적평균·64색, 2026-11-12 도트 강도 완화)
  // 후보 pipeline/candidates/kim-ha-seon/v02 그대로 (원래 왼쪽을 봄). 이전 v1(40색) 그림은 public에 보존만
  ['김하선', '/assets/characters/test/kim-ha-seon-idle-b128avg-v02-128x128.png'],
  // 걷기 시트 파일럿 이혜진의 대체 그림 (시트를 못 불러올 때, 2026-11-12 새 승인본 기준):
  // approved/이혜진.png(SHA-256 5e942cca…) → 새 캐스트 설정 cast-b128-p64-avg-v2(면적평균·64색) 후보
  // pipeline/candidates/lee-hye-jin/v02 그대로 (원래 왼쪽을 봄). 이전 v01·v02 그림은 public에 보존만, 사용 안 함
  // 2026-11-14: 핑크 트위드 승인본 approved/이혜진-핑크트위드-v01.png(SHA-256 d6457bde…) → 후보 lee-hye-jin/v03 그대로.
  // v03(아이보리 코트) 그림은 public에 보존만
  ['이혜진', '/assets/characters/test/lee-hye-jin-idle-b128avg-v04-128x128.png'],
  // 2026-11-13 남은 승인 캐릭터 8명 (걷기 전체 미리보기 #/head?cast=all 의 대체 그림, 원래 왼쪽, 테스트 파생본·2026-11-14 사용자 승인)
  ['노태열', '/assets/characters/test/noh-tae-yeol-idle-b128avg-v02-128x128.png'], // 2026-11-14 발 정렬 승인본 후보 v02 (v01 보존만)
  ['백창대', '/assets/characters/test/baek-chang-dae-idle-b128avg-v02-128x128.png'], // 2026-11-14 발 정렬 승인본 후보 v02 (v01 보존만)
  ['안우리', '/assets/characters/test/ahn-woo-ri-idle-b128avg-v02-128x128.png'], // 2026-11-14 검정 가디건 승인본(approved/안우리-v01.png, bb292b21…) 후보 v02 (v01 보존만)
  ['이차영', '/assets/characters/test/lee-cha-young-idle-b128avg-v02-128x128.png'], // 2026-11-13 발끝 방향 수정본(approved/이차영-v03.png) 기준
  ['정병관', '/assets/characters/test/jung-byung-kwan-idle-b128avg-v02-128x128.png'], // 2026-11-14 발 정렬 승인본 후보 v02 (v01 보존만)
  ['정의찬', '/assets/characters/test/jung-eui-chan-idle-b128avg-v02-128x128.png'], // 2026-11-14 발 정렬 승인본 후보 v02 (v01 보존만)
  ['양은하', '/assets/characters/test/yang-eun-ha-idle-b128avg-v01-128x128.png'],
  ['윤소정', '/assets/characters/test/yoon-so-jung-idle-b128avg-v01-128x128.png'],
  // 2026-11-14 박유빈(person-023)·류수정(person-027, 반투명 알파는 사용자 허가로 128 후보에서만 0/255)·안준혁(person-026) 승인본 → 후보 v01 (원래 왼쪽)
  ['박유빈', '/assets/characters/test/park-yu-bin-idle-b128avg-v01-128x128.png'],
  ['류수정', '/assets/characters/test/ryu-su-jeong-idle-b128avg-v01-128x128.png'],
  ['안준혁', '/assets/characters/test/ahn-jun-hyuk-idle-b128avg-v01-128x128.png'],
  // 2026-11-14 최현근: approved/최현근.png(ROSTER person-004 v03, SHA-256 5b4cd647…) → 후보 choi-hyun-geun/v01 (원래 왼쪽)
  ['최현근', '/assets/characters/test/choi-hyun-geun-idle-b128avg-v01-128x128.png'],
  // 2026-11-14 남원빈: approved/남원빈.png(= ROSTER person-025 v01, SHA-256 1ea865d0…) → 후보 nam-won-bin/v01 (원래 왼쪽)
  ['남원빈', '/assets/characters/test/nam-won-bin-idle-b128avg-v01-128x128.png'],
  // 2026-11-14 김예훈(b08, 임동호 대신): approved/김예훈.png(= person-028 v01) → 후보 kim-ye-hoon/v01 (원래 왼쪽)
  ['김예훈', '/assets/characters/test/kim-ye-hoon-idle-b128avg-v01-128x128.png'],
  // 2026-11-12: 김의종(ROSTER person-006 v04)·박예은(person-011 v03) 승인 그림 → cast-b128-p64-avg-v2 후보 그대로 (둘 다 원래 왼쪽을 봄)
  // 2026-11-14: 김의종 발 정렬 승인본 approved/김의종-v01.png(SHA-256 a40f6d4b…) → 후보 kim-ui-jong/v02 그대로. v01 그림은 보존만
  ['김의종', '/assets/characters/test/kim-ui-jong-idle-b128avg-v02-128x128.png'],
  ['박예은', '/assets/characters/test/park-ye-eun-idle-b128avg-v01-128x128.png'],
].map(([name, path]) => [nfc(name!), path!]));

/**
 * 걷기 시트 파일럿. 김하선: 승인 원본 design-references/characters/approved/김하선.png를 캐스트 공통 설정
 * cast-b128-p64-avg-v2(면적평균·64색, 2026-11-12)로 처리해 만든 테스트 파생본 v04(design-references/characters/animations/kim-ha-seon/)의
 * 같은 바이트 복사본. 2026-11-12 사용자 승인. (v01 64×64, v02 40색은 보존만, 사용 안 함)
 */
export const TEST_WALK_SPRITES: ReadonlyMap<string, string> = new Map([
  ['김하선', '/assets/characters/test/kim-ha-seon-walk-v04-128x128x6.png'],
  // 유영훈 2026-11-12: cast-b128-p64-avg-v2 후보 → 걷기 시트 v01 (design-references/characters/animations/yoo-young-hoon/ 의
  // 같은 바이트 복사본, 2026-11-12 사용자 승인). 눈이 웃는 감은 눈이라 깜빡임 프레임은 대기와 같다
  // 2026-11-14: 발 정렬 승인본 → 걷기 시트 v02 (공통 생성기 walk_sheet.py, 테스트 파생본·2026-11-14 사용자 승인). v01은 보존만
  ['유영훈', '/assets/characters/test/yoo-young-hoon-walk-v02-128x128x6.png'],
  // 김의종·박예은 2026-11-12: cast-b128-p64-avg-v2 후보 → 걷기 시트 v01 (design-references/characters/animations/kim-ui-jong/,
  // park-ye-eun/ 의 같은 바이트 복사본, 2026-11-12 사용자 승인)
  // 2026-11-14: 김의종 발 정렬 승인본 → 걷기 시트 v02 (공통 생성기 walk_sheet.py, 테스트 파생본·2026-11-14 사용자 승인). v01은 보존만
  ['김의종', '/assets/characters/test/kim-ui-jong-walk-v02-128x128x6.png'],
  ['박예은', '/assets/characters/test/park-ye-eun-walk-v01-128x128x6.png'],
  // 반예선 2026-11-13: 걷기 시트 v01 (design-references/characters/animations/ban-ye-seon/, 테스트 파생본·2026-11-14 사용자 승인)
  ['반예선', '/assets/characters/test/ban-ye-seon-walk-v01-128x128x6.png'],
  // 이혜진 2026-11-12: 새 승인본 approved/이혜진.png → cast-b128-p64-avg-v2 후보(lee-hye-jin/v02) → 걷기 시트 v03
  // (문워크 수정: 지나가는 자세에서 뒤에 있던 발을 든다. 오른쪽 기준으로 가로 반전해 저장.
  //  design-references/characters/animations/lee-hye-jin/ 의 같은 바이트 복사본. 2026-11-12 사용자 승인. v01·v02는 보존만)
  // 2026-11-14: 핑크 트위드 승인본 → 후보 lee-hye-jin/v03 → 걷기 시트 v04 (공통 생성기 walk_sheet.py, 테스트 파생본·2026-11-14 사용자 승인).
  // v03(2026-11-12 승인)은 보존만
  ['이혜진', '/assets/characters/test/lee-hye-jin-walk-v04-128x128x6.png'],
  // 2026-11-13 남은 승인 캐릭터 8명: 공통 생성기 scripts/pipeline/walk_sheet.py → 걷기 시트 v01 (테스트 파생본·2026-11-14 사용자 승인)
  ['노태열', '/assets/characters/test/noh-tae-yeol-walk-v02-128x128x6.png'], // 2026-11-14 발 정렬 v02, 2026-11-14 사용자 승인 (v01 보존만)
  ['백창대', '/assets/characters/test/baek-chang-dae-walk-v02-128x128x6.png'], // 2026-11-14 발 정렬 v02, 2026-11-14 사용자 승인 (v01 보존만)
  ['안우리', '/assets/characters/test/ahn-woo-ri-walk-v02-128x128x6.png'], // 2026-11-14 검정 가디건 v02, 2026-11-14 사용자 승인 (v01은 보존만)
  ['이차영', '/assets/characters/test/lee-cha-young-walk-v02-128x128x6.png'], // v02: 발끝 방향 수정본 기준 (v01은 보존만)
  ['정병관', '/assets/characters/test/jung-byung-kwan-walk-v02-128x128x6.png'], // 2026-11-14 발 정렬 v02, 2026-11-14 사용자 승인 (v01 보존만)
  ['정의찬', '/assets/characters/test/jung-eui-chan-walk-v02-128x128x6.png'], // 2026-11-14 발 정렬 v02, 2026-11-14 사용자 승인 (v01 보존만)
  ['양은하', '/assets/characters/test/yang-eun-ha-walk-v01-128x128x6.png'],
  ['윤소정', '/assets/characters/test/yoon-so-jung-walk-v01-128x128x6.png'],
  // 2026-11-14 박유빈·류수정·안준혁: 공통 생성기 walk_sheet.py → 걷기 시트 v01 (테스트 파생본·2026-11-14 사용자 승인)
  ['박유빈', '/assets/characters/test/park-yu-bin-walk-v01-128x128x6.png'],
  ['류수정', '/assets/characters/test/ryu-su-jeong-walk-v01-128x128x6.png'],
  ['안준혁', '/assets/characters/test/ahn-jun-hyuk-walk-v01-128x128x6.png'],
  // 2026-11-14 최현근: 공통 생성기 walk_sheet.py → 걷기 시트 v01 (테스트 파생본·2026-11-14 사용자 승인)
  ['최현근', '/assets/characters/test/choi-hyun-geun-walk-v01-128x128x6.png'],
  // 2026-11-14 남원빈: 공통 생성기 walk_sheet.py → 걷기 시트 v01 (테스트 파생본·2026-11-14 사용자 승인)
  ['남원빈', '/assets/characters/test/nam-won-bin-walk-v01-128x128x6.png'],
  // 2026-11-14 김예훈: 공통 생성기 walk_sheet.py → 걷기 시트 v01 (테스트 파생본·2026-11-14 사용자 승인)
  ['김예훈', '/assets/characters/test/kim-ye-hoon-walk-v01-128x128x6.png'],
].map(([name, path]) => [nfc(name!), path!]));

/**
 * 로비 테스트 출연자 중 걷기 시트를 실제로 붙이는 사람 (2026-11-10: 이혜진 걷기 애니메이션 파일럿).
 * 김하선은 추천안 A(슬라이드) 비교용으로 그대로 두고 시트는 #/head 비교 화면에서만 쓴다.
 */
const TEST_CAST_WALKERS: ReadonlySet<string> = new Set([nfc('이혜진'), nfc('유영훈'), nfc('김의종'), nfc('박예은'), nfc('반예선')]);

/**
 * 머리만 교체 테스트 (2026-11-10, 김하선만): 기존 캐릭터 몸 + 승인 원본에서 잘라낸 머리.
 * design-references/characters/animations/kim-ha-seon/heads/ 의 같은 바이트 복사본. 승인 아트가 아니다.
 * 로비 테스트 출연자 목록에는 넣지 않고 걷기 미리보기(#/walk)에서 비교용으로만 쓴다.
 */
export const TEST_HEAD_SPRITES: ReadonlyMap<string, string> = new Map([
  ['김하선', '/assets/characters/test/kim-ha-seon-head-v01-80x59x2.png'],
].map(([name, path]) => [nfc(name!), path!]));

export function testHeadSpriteFor(name: string): string | null {
  return TEST_HEAD_SPRITES.get(nfc(name)) ?? null;
}

/** 이름(NFC 정규화)으로 테스트 걷기 시트 경로 찾기 */
export function testWalkSpriteFor(name: string): string | null {
  return TEST_WALK_SPRITES.get(nfc(name)) ?? null;
}

/** 그림 원래 방향 (모르면 없음 = 오른쪽으로 간주) */
const TEST_IDLE_FACING: ReadonlyMap<string, 'left' | 'right'> = new Map<string, 'left' | 'right'>([
  [nfc('김하선'), 'left'],
  [nfc('이혜진'), 'left'], // 대체 그림(128 후보)만 해당. 걷기 시트는 오른쪽 기준이라 이 값을 쓰지 않는다
  [nfc('유영훈'), 'left'], // 같은 이유 (대체 그림만)
  [nfc('김의종'), 'left'],
  [nfc('박예은'), 'left'],
  [nfc('반예선'), 'left'],
  [nfc('노태열'), 'left'],
  [nfc('백창대'), 'left'],
  [nfc('안우리'), 'left'],
  [nfc('이차영'), 'left'],
  [nfc('정병관'), 'left'],
  [nfc('정의찬'), 'left'],
  [nfc('양은하'), 'left'],
  [nfc('윤소정'), 'left'],
  [nfc('박유빈'), 'left'],
  [nfc('류수정'), 'left'],
  [nfc('안준혁'), 'left'],
  [nfc('최현근'), 'left'],
  [nfc('남원빈'), 'left'],
  [nfc('김예훈'), 'left'],
]);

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
 * 로비 테스트 출연자 6명: 유영훈(포털 왼쪽), 반예선(포털 오른쪽), 김하선(더 왼쪽, 슬라이드 파일럿), 이혜진(더 오른쪽, 걷기 시트 파일럿),
 * 김의종(왼쪽 끝)·박예은(오른쪽 끝) (2026-11-12 걷기 시트).
 * ID·이름·좌석은 공식 명단 그대로, 캐릭터만 승인된 Idle PNG를 붙인다 (못 불러오면 기존 캐릭터).
 */
export function lobbyTestCast(): LobbyTestActor[] {
  const roster = officialParticipants();
  const pick = (name: string, lobbyX: number): LobbyTestActor => {
    const p = roster.find((x) => nfc(x.name) === nfc(name));
    if (!p) throw new Error(`공식 명단에 없는 테스트 출연자: ${name}`);
    const idleSprite = testIdleSpriteFor(p.name);
    const facing = TEST_IDLE_FACING.get(nfc(p.name));
    // 걷기 시트(walkSprite)는 TEST_CAST_WALKERS(이혜진·유영훈·김의종·박예은·반예선)에게만 붙인다. 공식 명단 데이터에는 붙이지 않는다
    const walkSprite = TEST_CAST_WALKERS.has(nfc(p.name)) ? testWalkSpriteFor(p.name) : null;
    // 공식 명단에 붙은 리허설 운영 그림(cast/)은 빼고, 테스트 복사본(test/)만 붙인다 (2026-11-12)
    const { walkSprite: _w, idleSprite: _i, idleFacing: _f, ...base } = p.avatar;
    return { ...p, name: nfc(p.name), avatar: { ...base, ...(walkSprite ? { walkSprite } : {}), ...(idleSprite ? { idleSprite } : {}), ...(facing ? { idleFacing: facing } : {}) }, lobbyX };
  };
  return [
    pick('유영훈', PORTAL_X - TEST_LOBBY_OFFSET),
    pick('반예선', PORTAL_X + TEST_LOBBY_OFFSET),
    pick('김하선', PORTAL_X - TEST_LOBBY_OFFSET * 2), // 슬라이드 이동(추천안 A) 파일럿
    pick('이혜진', PORTAL_X + TEST_LOBBY_OFFSET * 2), // 걷기 시트(128, 6프레임) 파일럿
    pick('김의종', PORTAL_X - TEST_LOBBY_OFFSET * 3), // 2026-11-12 걷기 시트 (포털 왼쪽 끝)
    pick('박예은', PORTAL_X + TEST_LOBBY_OFFSET * 3), // 2026-11-12 걷기 시트 (포털 오른쪽 끝)
  ];
}

/** 걷기 전체 미리보기에서 한 사람이 오른쪽으로 걷는 거리 (castPreviewWalk: 2초 × WALK_SPEED) */
export const WALK_PREVIEW_DISTANCE = 300;

/**
 * 걷기 시트 전체 미리보기 (#/head?cast=all, 2026-11-13 로컬 확인용): 테스트 걷기 시트가 있는 사람 전부를 공식 명단 순서로.
 * 그림은 테스트 복사본(test/)만 쓴다 (공식 명단의 리허설 운영 그림 cast/ 는 빼고). 공식 명단·운영 데이터는 바꾸지 않는다.
 * @param part 1·2면 반씩 (명단 순서 앞 절반·뒤 절반) — 간격을 넓혀 한 사람씩 보기 쉽게
 * @returns lobbyX = 걷기 출발 자리 (화면 안, 서로 겹치지 않는 간격)
 */
export function walkPreviewCast(part?: 1 | 2): LobbyTestActor[] {
  const all = officialParticipants().filter((p) => TEST_WALK_SPRITES.has(nfc(p.name)));
  const half = Math.ceil(all.length / 2);
  const shown = part === 1 ? all.slice(0, half) : part === 2 ? all.slice(half) : all;
  const gap = Math.floor((MAX_X - WALK_PREVIEW_DISTANCE - MIN_X) / Math.max(1, shown.length - 1));
  return shown.map((p, i) => {
    const { walkSprite: _w, idleSprite: _i, idleFacing: _f, ...base } = p.avatar;
    const idleSprite = testIdleSpriteFor(p.name);
    const facing = TEST_IDLE_FACING.get(nfc(p.name));
    return {
      ...p, name: nfc(p.name),
      avatar: { ...base, walkSprite: testWalkSpriteFor(p.name)!, ...(idleSprite ? { idleSprite } : {}), ...(facing ? { idleFacing: facing } : {}) },
      lobbyX: MIN_X + i * gap,
    };
  });
}
