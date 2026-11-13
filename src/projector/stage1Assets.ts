/**
 * STAGE 1 화면 에셋 연결 (v3 승인본 2026-11-05 + 승인 시안 approved-concept-v1 2026-11-11).
 * 시안 판 그림(제목·미션·봉인·덩굴·완료·안내 판, 숲 배경 2종)은 approved-concept-v1, 탑·틀·문제판·진행도판·칸·보기는 v3 그대로.
 *
 * 파일은 public/assets/stage1/v3/에 있는 Codex 제작 그림의 바이트 그대로 사본이다
 * (원본: design-references/stage1/revision-v2|v3/assets). 그림은 다시 그리지 않고, 배치(stage1Layout.ts)에 맞춰
 * 픽셀 아트 그대로(image-rendering: pixelated) 확대·축소만 한다.
 * 보기 4색(stage1-answer-choice-states-v3.png)은 테두리가 늘어나지 않도록 같은 색을 CSS로 그린다 (styles.css .s1-choice.c1–c4).
 * 에셋을 비우면(테스트·디자인 확인용) 각 영역이 임시 CSS 색으로 그려진다.
 */
import { SX2 } from '../art/somangExpressV2';
export const STAGE1_ASSET_BASE = '/assets/stage1/v3/';

export interface Stage1Assets {
  background?: string; // 십자말 숲 배경 1920 × 1080 (풀·흙 앞쪽 포함)
  pathBackground?: string; // 열린 숲길 배경 (도착·완료) 1920 × 1080, 레일 포함 (2026-11-12)
  titlePlate?: string; // 제목 판
  contactShadow?: string; // 탑·틀·열차 바닥 그림자
  legendPlate?: string; // 칸 상태 안내 판
  missionPlate?: string; // 미션 브리핑 판
  sealPlate?: string; // 「봉인」 판
  vinesLeft?: string; // 덩굴 왼쪽 반
  vinesRight?: string; // 덩굴 오른쪽 반
  completionPlate?: string; // 완료 문구 판
  transitionProgress?: string; // 완료 화면 진행도 판
  train?: string; // 소망호 (로비와 같은 승인 그림)
  boardFrame?: string; // 석재 판 틀 980 × 716
  questionPanel?: string; // 문제·보기 판 1200 × 255
  progressPanel?: string; // 완성 진행도 판 560 × 125
  tower?: string; // 참가자 탑 399 × 820 (아치 10칸)
  correctEffect?: string; // 정답자 주변 효과 256 × 243
  tiles?: string; // 칸 상태 7종 (64 × 64 프레임, 448 × 64)
}

const at = (file: string) => `${STAGE1_ASSET_BASE}${file}`;
/** 승인 시안 (2026-11-11): public/assets/stage1/approved-concept-v1 (배치는 같은 폴더 layout.json → stage1Layout.ts) */
export const STAGE1_CONCEPT_BASE = '/assets/stage1/approved-concept-v1/';
const concept = (file: string) => `${STAGE1_CONCEPT_BASE}${file}`;
/** 레일 없는 원래 숲길 배경 (같은 1920 × 1080 캔버스). 화면에서는 쓰지 않고 원본으로 남겨 둔다 */
export const STAGE1_ORIGINAL_PATH_BACKGROUND = concept('forest-path.png');

export const STAGE1_ASSETS: Stage1Assets = {
  background: concept('crossword-forest.png'),
  // 도착·완료 공통: 레일이 그려진 숲길 (승인 railwayRevision, 2026-11-12). 위쪽 레일 접촉선 y 974 = 소망호 바퀴 아래끝 (stage1Layout.ts 열차 자리 그대로)
  pathBackground: concept('stage1-forest-background-with-railway.png'),
  titlePlate: concept('title-plate.png'),
  contactShadow: concept('contact-shadow.png'),
  legendPlate: concept('tile-legend-plate.png'),
  missionPlate: concept('mission-plate.png'),
  sealPlate: concept('seal-plate.png'),
  vinesLeft: concept('seal-vines-left.png'),
  vinesRight: concept('seal-vines-right.png'),
  completionPlate: concept('completion-plate.png'),
  transitionProgress: concept('transition-progress-plate.png'),
  /** 소망호 classic v2 (2026-11-13, 글자 포함 그림). 예전 그림 /assets/lobby/train/salvation-train.png는 되돌리기용으로 남김 */
  train: SX2.body,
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
