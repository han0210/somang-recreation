/**
 * 로비 월드 좌표 (논리 픽셀). 휴대폰·프로젝터·서버가 같은 값을 쓴다.
 * - 가로 한 줄 플랫폼만 있다 (세로 이동·점프 없음).
 * - 프로젝터는 월드 전체(960 × 540)를 2배로 그려 1920 × 1080을 채운다. (열차 그림과 같은 해상도)
 * - 포털은 가운데에 있고, PORTAL_RANGE 안에서만 입장 버튼이 켜진다.
 */
export const WORLD_W = 960;
export const WORLD_H = 540;
/** 캐릭터 발이 닿는 바닥 높이 */
export const GROUND_Y = 362; // 에셋 지형 윗면(1672×941 기준 y 623) 바로 아래 = 630 / K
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
export const nearPortal = (x: number, range = PORTAL_RANGE) => Math.abs(x - PORTAL_X) <= range;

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
