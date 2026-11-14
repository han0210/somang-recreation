/**
 * STAGE 2 화면 에셋 연결 (Codex Option A, 2026-11-05).
 *
 * 파일은 public/assets/stage2/v1/에 있는 Codex 제작 모듈 그림의 바이트 그대로 사본이다
 * (원본: design-references/stage2/revision-v1-library-environment/assets, 원본은 그대로 둔다).
 * Option A 시안에 쓰인 17개 + 정답 효과 1개만 복사했다. 시안에 쓰이지 않은 선택 모듈
 * (낮은 서가·담쟁이·벽등·바닥 받침 2종·EXP 메달)은 복사하지 않았다.
 * 9-slice(테두리 늘림) 값은 원본 그림의 실제 테두리 두께(원본 픽셀)다.
 */
export const STAGE2_ASSET_BASE = '/assets/stage2/v1/';
export const STAGE2_APPROVED_BASE = '/assets/stage2/approved-concept-v1/';
const ROOM1_APPROVED_BASE = '/assets/stage3/room1/approved-concept-v1/';
/** 예전 레일 그림 (v3 이전, 2026-11-12 교체). 화면에서는 쓰지 않고 되돌리기용으로 남겨 둔다 */
export const STAGE2_RAILWAY_V1 = {
  railway: `${STAGE2_APPROVED_BASE}railway-overlay.png`,
  railwayOpen: `${STAGE2_APPROVED_BASE}railway-open-overlay.png`,
} as const;
const at = (file: string) => `${STAGE2_ASSET_BASE}${file}`;
/** 예전 HUD 그림 (v1, 잔류 픽셀 있음). 화면에서는 쓰지 않고 되돌리기용으로 남겨 둔다 */
export const STAGE2_HUD_V1 = { stage: at('hud-stage-frame-v1.png'), progress: at('hud-progress-frame-v1.png') } as const;

export interface NineSlice { url: string; slice: [number, number, number, number] } // 위·오른쪽·아래·왼쪽

export const STAGE2_ASSETS = {
  background: at('stage2-library-background-v1.png'), // 1672 × 941
  shelves: [at('bookshelf-column-a-v1.png'), at('bookshelf-column-b-v1.png'), at('bookshelf-column-c-v1.png')], // 310–316 × 726
  hudTitle: { url: at('hud-title-frame-v1.png'), slice: [24, 24, 24, 24] } as NineSlice, // 387 × 131
  /**
   * 제목·진행도 HUD (2026-11-12, 깨끗한 v2 그림: 잔류 픽셀·하단 돌출 제거, ASSET_QA_REPORT「Stage 2 HUD 프레임 v2」).
   * slice = QA 보호 여백 그대로 [위, 오른쪽, 아래, 왼쪽] (원본 px): 제목판 모서리 장식, 진행도 슬롯의 둥근 양 끝이 테두리 안에 들어간다.
   * 화면 배율은 stage2Layout STAGE2_HUD_SCALE (높이 비율 → 세로는 늘리지 않고 가운데만 가로로 늘림).
   */
  hudStage: { url: `${STAGE2_APPROVED_BASE}hud-stage-frame-clean-v2.png`, slice: [46, 62, 46, 66] } as NineSlice, // 540 × 136
  hudProgress: { url: `${STAGE2_APPROVED_BASE}hud-progress-frame-clean-v2.png`, slice: [32, 39, 75, 63] } as NineSlice, // 312 × 134
  hudTimer: { url: at('hud-timer-frame-v1.png'), slice: [24, 24, 24, 24] } as NineSlice, // 291 × 131 (왼쪽 시계는 가운데 칸)
  /** 위 110: 매달린 등 3개가 늘어나지 않게 위 테두리에 모두 포함. 아래 60·좌우 62 (실측) */
  board: { url: at('central-quiz-frame-v1.png'), slice: [110, 62, 60, 62] } as NineSlice, // 928 × 559
  cards: [
    { url: at('answer-card-blue-v1.png'), slice: [24, 24, 24, 24] },
    { url: at('answer-card-brown-v1.png'), slice: [24, 24, 24, 24] },
    { url: at('answer-card-green-v1.png'), slice: [24, 24, 24, 24] },
    { url: at('answer-card-magenta-v1.png'), slice: [24, 24, 24, 24] },
  ] as NineSlice[], // 368–375 × 200
  bannerLeft: at('group-banner-blue-v1.png'), // 268 × 455
  bannerRight: at('group-banner-magenta-v1.png'), // 296 × 485
  deskLeft: at('participant-desk-blue-v1.png'), // 334 × 352
  deskRight: at('participant-desk-magenta-v1.png'), // 335 × 352
  sparkle: at('correct-answer-sparkle-v1.png'), // 323 × 258 (짧은 1회 효과)
  /**
   * 승인 시안 approved-concept-v1 (2026-11-11, layout.json assets 그대로). 모두 상자에 맞춰 늘려 그린다 (9-slice 아님 — 시안과 같은 변환).
   * library·title·panel·progress는 위 v1 그림을 그대로 쓰고, 나머지는 시안용으로 새로 받은 그림이다.
   */
  approved: {
    library: at('stage2-library-background-v1.png'), // 1672 × 941 → 1920 × 1080
    title: at('hud-stage-frame-v1.png'),
    panel: at('central-quiz-frame-v1.png'),
    progress: at('hud-progress-frame-v1.png'),
    railway: `${STAGE2_APPROVED_BASE}railway-overlay-v3.png`, // 1920 × 97, 원래 도서관 바닥용 (레일 v3: 뒤 y 940 · 앞 y 972, 간격 32)
    brothers: `${STAGE2_APPROVED_BASE}platform-brothers.png`, // 945 × 505, 빈 책상 2줄 × 5
    sisters: `${STAGE2_APPROVED_BASE}platform-sisters.png`, // 944 × 505
    libraryOpen: `${STAGE2_APPROVED_BASE}library-open-passage.png`, // 1920 × 1080, 도착 (문 열린 통로)
    railwayOpen: `${STAGE2_APPROVED_BASE}railway-open-overlay-v3.png`, // 1920 × 97, 열린 통로 바닥용 (레일 v3)
    // 최종 시안 (2026-11-11): 뒷줄·앞줄 단상(610 × 150, 빈 책상 5개씩), 빈 팀 이름판(177 × 56), 빈 좌석 이름판(88 × 42)
    // 뒷줄은 정리본 v2 (2026-11-14, ASSET_QA_REPORT「Stage 2 뒷줄 단상 정리 v2」): 맨 아래 5px에 남아 있던 앞줄 상판 조각(파랑·분홍)을 목재 경계로 복원.
    // 크기·위치는 같다 (610 × 150, y 0–144 픽셀 동일). 원본 podium-*-rear.png는 되돌리기용으로 그대로 둔다.
    brothersRear: `${STAGE2_APPROVED_BASE}podium-brothers-rear-clean-v2.png`,
    brothersFront: `${STAGE2_APPROVED_BASE}podium-brothers-front.png`,
    sistersRear: `${STAGE2_APPROVED_BASE}podium-sisters-rear-clean-v2.png`,
    sistersFront: `${STAGE2_APPROVED_BASE}podium-sisters-front.png`,
    teamPlaquebrothers: `${STAGE2_APPROVED_BASE}team-plaque-brothers.png`,
    teamPlaquesisters: `${STAGE2_APPROVED_BASE}team-plaque-sisters.png`,
    seatNameplate: `${STAGE2_APPROVED_BASE}seat-nameplate.png`,
    // TOP 5: Room 1 승인 순위판(482 × 294)·왕관(36 × 32) 그대로 재사용
    rankingPanel: `${ROOM1_APPROVED_BASE}ranking-panel.png`,
    crownGold: `${ROOM1_APPROVED_BASE}crown-gold.png`,
    crownSilver: `${ROOM1_APPROVED_BASE}crown-silver.png`,
    crownBronze: `${ROOM1_APPROVED_BASE}crown-bronze.png`,
  },
} as const;

/** 9-slice 테두리 그림 → 인라인 스타일. width: 화면 테두리 두께 (1920 px, 원본 비율로 줄임) */
export function nineSlice(n: NineSlice, scale: number): Record<string, string> {
  const [t, r, b, l] = n.slice;
  const w = (v: number) => `calc(var(--px) * ${(v * scale) / 2})`;
  return {
    borderStyle: 'solid',
    borderImageSource: `url(${n.url})`,
    borderImageSlice: `${t} ${r} ${b} ${l} fill`,
    borderImageWidth: `${w(t)} ${w(r)} ${w(b)} ${w(l)}`,
    borderWidth: `${w(t)} ${w(r)} ${w(b)} ${w(l)}`,
    background: 'transparent',
  };
}
