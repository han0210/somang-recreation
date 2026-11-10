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
const at = (file: string) => `${STAGE2_ASSET_BASE}${file}`;

export interface NineSlice { url: string; slice: [number, number, number, number] } // 위·오른쪽·아래·왼쪽

export const STAGE2_ASSETS = {
  background: at('stage2-library-background-v1.png'), // 1672 × 941
  shelves: [at('bookshelf-column-a-v1.png'), at('bookshelf-column-b-v1.png'), at('bookshelf-column-c-v1.png')], // 310–316 × 726
  hudTitle: { url: at('hud-title-frame-v1.png'), slice: [24, 24, 24, 24] } as NineSlice, // 387 × 131
  hudStage: { url: at('hud-stage-frame-v1.png'), slice: [28, 28, 28, 28] } as NineSlice, // 540 × 136
  hudProgress: { url: at('hud-progress-frame-v1.png'), slice: [22, 22, 22, 22] } as NineSlice, // 312 × 134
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
