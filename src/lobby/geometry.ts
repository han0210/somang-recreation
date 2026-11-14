/**
 * 로비 월드 좌표 (논리 픽셀). 휴대폰·프로젝터·서버가 같은 값을 쓴다.
 * - 가로 한 줄 플랫폼만 있다 (세로 이동·점프 없음).
 * - 프로젝터는 월드 전체(960 × 540)를 2배로 그려 1920 × 1080을 채운다. (열차 그림과 같은 해상도)
 * - 포털은 가운데에 있고, PORTAL_RANGE 안에서만 입장 버튼이 켜진다.
 */
import { DOOR_X, REF_TO_GAME, WALK_Y } from './orangeRoof';

export const WORLD_W = 960;
export const WORLD_H = 540;
/** 캐릭터 발이 닿는 바닥 높이 (단계 사이 로비) */
export const GROUND_Y = 362; // 에셋 지형 윗면(1672×941 기준 y 623) 바로 아래 = 630 / K
/** 엔딩 광장 보행 기준선: 뒤쪽 단차 아래의 열린 포장면. */
const ENDING_GROUND_Y = 420;
/** 처음 로비(주황색 지붕 소망역, 2026-11-12) 발 기준선: 시안 1920 기준 y 903 */
export const INITIAL_GROUND_Y = WALK_Y * REF_TO_GAME;
/**
 * 처음 로비 탑승 목적지 = 소망호 객차 문(계단 가운데, 2026-11-12). 예전 가운데 포털(PORTAL_X) 대신.
 * 서버(participant-join)도 같은 값으로 BOARD 거리를 검사한다. 범위(PORTAL_RANGE)·명령(BOARD)은 그대로.
 */
export const BOARDING_DOOR_X = Math.round(DOOR_X * REF_TO_GAME);
export const PORTAL_X = WORLD_W / 2;
/** 휴대폰에서 입장 버튼이 켜지는 거리 (캐릭터 중심 ↔ 포털 중심) */
export const PORTAL_RANGE = 54;
/** 서버 허용 거리: 화면 범위 + 전송 지연 여유 */
export const PORTAL_ENTER_RANGE = PORTAL_RANGE + 18;
/** 걷는 속도 (논리 픽셀/초): 끝에서 포털까지 약 3초 */
export const WALK_SPEED = 150;
/** 캐릭터가 설 수 있는 범위 (화면 가장자리 여백) */
export const MIN_X = 30;
export const MAX_X = WORLD_W - 30;

export const clampX = (x: number) => Math.min(MAX_X, Math.max(MIN_X, x));
export const nearPortal = (x: number, range = PORTAL_RANGE, portalX = PORTAL_X) => Math.abs(x - portalX) <= range;

/**
 * 처음 나타나는 위치: 참가자마다 다르게(겹침 완화), 포털 양옆 바깥쪽.
 * seat(명단 순서)로 정해서 다시 접속해도 같은 자리에서 시작한다.
 */
export function spawnX(seat: number): number {
  const lane = seat % 10; // 한쪽에 10자리
  const left = seat < 10; // 명단 앞 10명(공식 명단: 형제)은 포털 왼쪽, 뒤 10명(자매)은 오른쪽
  const offset = 124 + lane * 36;
  return clampX(left ? PORTAL_X - offset : PORTAL_X + offset);
}

// ─── 장면 (2026-11-06 승인: 단계 사이 로비) ─────────────────────────────

/**
 * 로비 장면. 지금은 두 장면 모두 역 로비 그림을 쓰고 포털(입구) 위치와 목적지만 다르다.
 * 단계 사이 로비 배경은 임시(2026-11-06 검토)이며, 바꿔도 이 좌표(입구·이동 범위)와 규칙은 그대로다.
 * - initial: 처음 로비 (가운데 「입장하기」 포털, 게임 시작 전)
 * - transit: 단계 사이 로비 (스테이지 완료 후 모두 자동으로 들어옴, 오른쪽 입구 = 다음 스테이지)
 * key는 이동 메시지에 붙여 다른 장면의 위치가 섞이지 않게 한다.
 */
export interface LobbyScene {
  key: string;
  kind: 'initial' | 'transit' | 'ending';
  portalX: number;
  destination: { stageId: number; title: string } | null;
  /** 엔딩 광장 가운데 현수막 (kind 'ending'만) */
  banner?: { title: string; message: string; call: string } | null;
}
export const INITIAL_SCENE: LobbyScene = { key: 'initial', kind: 'initial', portalX: BOARDING_DOOR_X, destination: null };
/** 장면의 발 기준선 (게임 좌표) */
export function groundYOf(scene: Pick<LobbyScene, 'kind'>): number {
  if (scene.kind === 'initial') return INITIAL_GROUND_Y;
  if (scene.kind === 'ending') return ENDING_GROUND_Y;
  return GROUND_Y;
}
/** 단계 사이 로비 입구(포털) 중심: 오른쪽. 포털 그림(폭 약 313)이 화면 안에 들어오는 가장 오른쪽 근처 */
export const TRANSIT_PORTAL_X = 790;

export function transitScene(stageId: number, title: string): LobbyScene {
  return { key: `transit-${stageId}`, kind: 'transit', portalX: TRANSIT_PORTAL_X, destination: { stageId, title } };
}

/**
 * 장면에서 처음 나타나는 위치. 처음 로비는 기존 그대로(포털 양옆), 단계 사이 로비는 왼쪽·가운데에 좌석 순으로
 * (모두 입구 범위 밖에서 시작해 오른쪽으로 걸어간다).
 */
export function sceneSpawnX(scene: LobbyScene, seat: number): number {
  if (scene.kind === 'initial') return spawnX(seat);
  if (scene.kind === 'ending') return clampX(150 + (seat % 20) * 33); // 광장 전체에 고르게 (단체 사진 공간)
  return clampX(60 + (seat % 20) * 22);
}

/**
 * Stage 3 엔딩 광장 (2026-11-09). 입구(포털)가 없고 좌우로 자유롭게 걷는다. 움직임은 기존 로비 동기화를 그대로 쓴다.
 * 배경·현수막 그림은 승인 전 임시(lobby/endingArt.ts)이며, 바꿔도 이 장면 키·이동 범위는 그대로다.
 */
export const ENDING_SCENE_KEY = 'ending';
export function endingScene(banner: LobbyScene['banner'] = null): LobbyScene {
  return { key: ENDING_SCENE_KEY, kind: 'ending', portalX: -10_000, destination: null, banner };
}
