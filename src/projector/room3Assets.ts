/**
 * STAGE 3 · ROOM 3 「소망호 이중 보안 해킹」 승인 v4 제작 그림 경로 (public/assets/stage3/room3/v1/).
 * 그림 목록·투명도 검수: design-references/room3-concept-v1/matrix-revision/ASSET_QA_REPORT.md (모두 PASS).
 * 그림에는 글자·숫자·정답이 없다 — 제목·단서·노드 글자·입력 숫자·진행도는 앱이 그린다.
 * 배치는 room3Layout.ts (1920 × 1080 기준).
 */
export const ROOM3_ASSET_BASE = '/assets/stage3/room3/v1/';
const a = (file: string) => `${ROOM3_ASSET_BASE}${file}`;

export const ROOM3_ASSETS = {
  background: a('control-cabin-bg.png'), // 1920×1080 불투명 기관실
  title: a('title-panel.png'), // 960×115 반투명 판 + 불투명 테두리
  matrixPanel: a('matrix-panel.png'), // 965×775
  lattice: a('matrix-lattice.png'), // 552×523 점 무늬 + 5×5 안내선
  briefing: a('briefing-panel.png'), // 674×775
  nodes: {
    a: { idle: a('node-a-idle.png'), lit: a('node-a-lit.png') }, // 68×68
    b: { idle: a('node-b-idle.png'), lit: a('node-b-lit.png') },
  },
  slot: { idle: a('slot-idle.png'), focus: a('slot-focus.png') }, // 111×54
  key: { standard: a('key-standard.png'), confirm: a('key-confirm.png') }, // 159×41
} as const;

/** 노드 그림 (회로 id가 a·b가 아니면 a 그림) */
export const nodeArt = (circuitId: string, skin: 'idle' | 'lit') => (circuitId === 'b' ? ROOM3_ASSETS.nodes.b : ROOM3_ASSETS.nodes.a)[skin];
