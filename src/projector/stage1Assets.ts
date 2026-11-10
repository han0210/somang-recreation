/**
 * STAGE 1 화면 에셋 연결 (v3 승인본, 2026-11-05).
 *
 * 파일은 public/assets/stage1/v3/에 있는 Codex 제작 그림의 바이트 그대로 사본이다
 * (원본: design-references/stage1/revision-v2|v3/assets). 그림은 다시 그리지 않고, 배치(stage1Layout.ts)에 맞춰
 * 픽셀 아트 그대로(image-rendering: pixelated) 확대·축소만 한다.
 * 보기 4색(stage1-answer-choice-states-v3.png)은 테두리가 늘어나지 않도록 같은 색을 CSS로 그린다 (styles.css .s1-choice.c1–c4).
 * 에셋을 비우면(테스트·디자인 확인용) 각 영역이 임시 CSS 색으로 그려진다.
 */
export const STAGE1_ASSET_BASE = '/assets/stage1/v3/';

export interface Stage1Assets {
  background?: string; // 숲 배경 1920 × 1080
  boardFrame?: string; // 석재 판 틀 980 × 716
  questionPanel?: string; // 문제·보기 판 1200 × 255
  progressPanel?: string; // 완성 진행도 판 560 × 125
  tower?: string; // 참가자 탑 399 × 820 (아치 10칸)
  correctEffect?: string; // 정답자 주변 효과 256 × 243
  tiles?: string; // 칸 상태 7종 (64 × 64 프레임, 448 × 64)
}

const at = (file: string) => `${STAGE1_ASSET_BASE}${file}`;

export const STAGE1_ASSETS: Stage1Assets = {
  background: at('stage1-forest-background-v2-1920x1080.png'),
  boardFrame: at('stage1-crossword-frame-v2.png'),
  questionPanel: at('stage1-question-panel-v2.png'),
  progressPanel: at('stage1-progress-panel-v2.png'),
  tower: at('stage1-participant-tower-v2.png'),
  correctEffect: at('stage1-correct-effect-v2.png'),
  tiles: at('stage1-rectangular-tile-states-v3.png'),
};

/** 그림 한 장을 영역 전체에 (픽셀 아트 그대로). 그림이 없으면 빈 객체 → 임시 CSS */
export function imageFill(url: string | undefined): Record<string, string> {
  if (!url) return {};
  return { backgroundImage: `url(${url})`, backgroundSize: '100% 100%', backgroundRepeat: 'no-repeat', imageRendering: 'pixelated' };
}

/** 가로로 이어 붙인 상태 그림에서 한 프레임 (frameX: background-position x %) */
export function spriteFrame(url: string | undefined, frames: number, frameX: string): Record<string, string> {
  if (!url) return {};
  return { backgroundImage: `url(${url})`, backgroundSize: `${frames * 100}% 100%`, backgroundPosition: `${frameX} 0`, backgroundRepeat: 'no-repeat', imageRendering: 'pixelated' };
}
