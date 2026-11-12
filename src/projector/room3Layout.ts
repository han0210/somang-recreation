/**
 * STAGE 3 · ROOM 3 「소망호 이중 보안 해킹」 승인 v4 화면의 배치 기준과 순수 계산 (테스트 대상).
 *
 * - 승인 시안: design-references/room3-concept-v1/matrix-revision/room3-{arrival,hacking,complete}-matrix-v4.png
 *   (CLAUDE_CODE_HANDOFF.md). 그림 자리는 1920 × 1080 기준 좌표 [x, y, w, h] 그대로, 시안 PNG는 배치 참고용으로만 쓴다.
 * - 그림 파일은 public/assets/stage3/room3/v1/ (room3Assets.ts). 글자·숫자·길·진행도는 앱이 상태로 그린다.
 * - 화면에서는 `px()`로 게임 좌표(960 × 540, 1 = var(--px))로 바꾼다. SVG 겹층은 viewBox 0 0 1920 1080 그대로.
 */
import type { Cell, FinalRoomPhase, PublicFinalCircuit, PublicFinalRoom } from '../game/finalRoom';

export const REF_W = 1920;
export const REF_H = 1080;
/** 1920 디자인 좌표 → CSS (게임 좌표 = 1920 좌표 ÷ 2) */
export const px = (v: number) => `calc(var(--px) * ${v / 2})`;

export interface Box { x: number; y: number; w: number; h: number }
const b = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });

/** 승인 그림 자리 (HANDOFF 표 그대로) */
export const ROOM3_ART = {
  background: b(0, 0, 1920, 1080),
  title: b(480, 35, 960, 115),
  matrixPanel: b(126, 176, 965, 775),
  lattice: b(303, 283, 552, 523),
  briefing: b(1120, 176, 674, 775),
} as const;

/** 매트릭스: 칸 가운데 = (365 + 107 × 열, 336 + 107 × 행), 노드 그림 68 × 68 */
export const GRID_ORIGIN = { x: 365, y: 336 } as const;
export const GRID_STEP = 107;
export const NODE_SIZE = 68;
export const cellCenter = ([row, col]: Cell): { x: number; y: number } => ({ x: GRID_ORIGIN.x + GRID_STEP * col, y: GRID_ORIGIN.y + GRID_STEP * row });
export const nodeBox = (cell: Cell): Box => { const c = cellCenter(cell); return b(c.x - NODE_SIZE / 2, c.y - NODE_SIZE / 2, NODE_SIZE, NODE_SIZE); };

/** 시안에서 잰 글자·표시 자리 (1920 좌표) */
export const ROOM3_TEXT = {
  titleSub: { x: 960, y: 66 }, // SOMANG EXPRESS · DUAL SECURITY HACKING
  titleMain: { x: 960, y: 108 }, // ROOM 3 · 소망호 이중 보안 해킹
  matrixTitle: { x: 608, y: 248 }, // 보안 회로 매트릭스
  inputLabel: { x: 216, y: 335 },
  outputLabel: { x: 944, y: 764 },
  /** 입력 표시에서 왼쪽으로 나가는 선 / 출력 표시에서 오른쪽으로 나가는 선 */
  inputLine: { x1: 277, x2: 345 },
  outputLine: { x1: 813, x2: 878 },
  /** 아래 A · B 상태 막대 */
  bars: [b(306, 838, 264, 57), b(588, 838, 264, 57)],
} as const;

/** 오른쪽 브리핑 판 안 자리 (1920 좌표) */
export const BRIEFING = {
  heading: { y: 236 }, // 회로 제목 (진행 중)
  waitingHeading: { y: 270 }, // 미션 안내 / SYSTEM RESTORED
  /** 진행 중: 단서·2진수·산 힌트가 들어가는 상자 */
  clueBox: b(1160, 262, 604, 236),
  divider: { x1: 1152, x2: 1762, y: 505 },
  authLabel: { x: 1165, y: 527 },
  authStatus: { x: 1745, y: 527 },
  /** 도착: 이야기 문단 상자 */
  storyBox: b(1180, 330, 554, 380),
  /** 도착·완료: 아래 상태 상자 */
  waitingBox: b(1250, 772, 413, 68),
  restoredBox: b(1270, 772, 375, 63),
  restoredLines: { title: 270, done: 405, count: 527, message: b(1180, 600, 554, 130) },
  hintBar: b(1303, 842, 307, 45),
} as const;

/** 네 자리 칸: 111 × 54, 왼쪽 위 = (1208 + 126 × i, 556) */
export const SLOT = { w: 111, h: 54 } as const;
export const slotBox = (i: number): Box => b(1208 + 126 * i, 556, SLOT.w, SLOT.h);
/** 키패드: 159 × 41, 왼쪽 위 = (1208 + 171 × 열, 628 + 49 × 행) */
export const KEY = { w: 159, h: 41 } as const;
export const keyBox = (col: number, row: number): Box => b(1208 + 171 * col, 628 + 49 * row, KEY.w, KEY.h);
/** 키 배치 (시안 그대로): 1–9, 지우기·0·확인 */
export const KEYPAD: { key: string; col: number; row: number }[] = [
  ...['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k, i) => ({ key: k, col: i % 3, row: Math.floor(i / 3) })),
  { key: 'back', col: 0, row: 3 }, { key: '0', col: 1, row: 3 }, { key: 'confirm', col: 2, row: 3 },
];

/** v4 시안 색 (시안 픽셀에서 잼) */
export const ROOM3_COLORS = {
  a: '#67ebdc', b: '#d2a5ff', junctionLit: '#e3fbf8', junctionIdle: '#41566a',
  port: '#e0a85c', label: '#f2b45e', text: '#e5f4f6', dim: '#385268', fail: '#ff8a7a', ok: '#9fe08a',
} as const;

// ───────────────────────── 상태 → 그림 ─────────────────────────

export type NodeSkin = 'idle' | 'lit';
/**
 * 노드 그림: 대기 화면은 모두 idle, 그 뒤에는 복구됐거나 지금 인증 중인 회로의 노드만 lit (시안 v4: 진행 중 A 강조, 완료 모두 강조).
 */
export function nodeSkin(phase: FinalRoomPhase, c: Pick<PublicFinalCircuit, 'active' | 'restored'>): NodeSkin {
  if (phase === 'waiting') return 'idle';
  return c.restored || c.active ? 'lit' : 'idle';
}

/** 아래 상태 막대 글자: 0 / 4 잠김 · 0 / 4 인증 대기 · 0 / 4 인증 실패 · 4 / 4 복구 */
export function barText(room: Pick<PublicFinalRoom, 'phase' | 'last'>, c: Pick<PublicFinalCircuit, 'id' | 'active' | 'restored' | 'nodes'>): { count: string; state: 'locked' | 'wait' | 'fail' | 'ok' } {
  const n = c.nodes.length;
  if (c.restored) return { count: `${n} / ${n} 복구`, state: 'ok' };
  if (room.phase !== 'waiting' && c.active) {
    const failed = room.last?.circuit === c.id && !room.last.ok;
    return { count: `0 / ${n} ${failed ? '인증 실패' : '인증 대기'}`, state: failed ? 'fail' : 'wait' };
  }
  return { count: `0 / ${n} 잠김`, state: 'locked' };
}

const same = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];

/**
 * 길(route)을 회로별 구간으로 나눈다: A = 입력 ~ A 마지막 노드, B = A 마지막 노드 ~ 출력 (시안 v4 완료 화면과 같음).
 * 화면은 복구된 회로의 구간만 밝힌다.
 */
export function routeSegments(room: Pick<PublicFinalRoom, 'circuits' | 'grid'>): { circuit: string; cells: Cell[] }[] {
  const { route } = room.grid;
  const cut = room.circuits.map((c) => Math.max(...c.nodes.map((n) => route.findIndex((p) => same(p, n)))));
  return room.circuits.map((c, i) => ({
    circuit: c.id,
    cells: route.slice(i === 0 ? 0 : cut[i - 1]!, i === room.circuits.length - 1 ? route.length : cut[i]! + 1),
  }));
}

/** 빈 칸 이음점: 노드·입력·출력·끊긴 칸이 아닌 칸. lit = 복구된 구간이 지나가는 칸 (흰색), 아니면 회색 */
export function junctions(room: Pick<PublicFinalRoom, 'circuits' | 'grid'>): { cell: Cell; lit: boolean }[] {
  const { grid } = room;
  const taken = [grid.input, grid.output, ...grid.disabled, ...room.circuits.flatMap((c) => c.nodes)];
  const litCells = routeSegments(room).filter((s) => room.circuits.find((c) => c.id === s.circuit)?.restored).flatMap((s) => s.cells);
  const out: { cell: Cell; lit: boolean }[] = [];
  for (let r = 0; r < grid.size; r++) for (let c = 0; c < grid.size; c++) {
    const cell: Cell = [r, c];
    if (taken.some((t) => same(t, cell))) continue;
    out.push({ cell, lit: litCells.some((l) => same(l, cell)) });
  }
  return out;
}

// ───────────────────────── 긴 한글 문장 맞추기 ─────────────────────────

/**
 * Galmuri11 기준 글자 폭 어림 (em): 한글·전각 1, 공백 0.5, 그 밖(라틴·숫자·문장부호) 0.6.
 * 줄바꿈은 낱말 단위라 실제보다 조금 더 걸리므로 폭을 0.92로 줄여 셈한다.
 */
export function estimateLines(text: string, fontPx: number, widthPx: number): number {
  let em = 0;
  for (const ch of text) em += /[ᄀ-ᇿ㄰-㆏가-힣　-〿＀-￯]/.test(ch) ? 1 : ch === ' ' ? 0.5 : 0.6;
  return Math.max(1, Math.ceil((em * fontPx) / (widthPx * 0.92)));
}

export interface TextBlock { text: string; scale?: number; indent?: number }
export const LINE_HEIGHT = 1.4;
export const BLOCK_GAP = 0.35; // 글자 크기 대비 문단 사이

/** 블록들의 높이 (px, 1920 좌표) */
export function blocksHeight(blocks: TextBlock[], fontPx: number, widthPx: number): number {
  return blocks.reduce((h, bl, i) => {
    const fs = fontPx * (bl.scale ?? 1);
    return h + estimateLines(bl.text, fs, widthPx - (bl.indent ?? 0)) * fs * LINE_HEIGHT + (i ? fontPx * BLOCK_GAP : 0);
  }, 0);
}

/** 상자에 다 들어가는 가장 큰 글자 크기 (1920 좌표 px). 끝까지 안 들어가면 가장 작은 값 */
export function fitFontSize(blocks: TextBlock[], box: { w: number; h: number }, sizes: readonly number[] = [26, 24, 22, 20, 18, 17, 16]): number {
  for (const fs of sizes) if (blocksHeight(blocks, fs, box.w) <= box.h) return fs;
  return sizes[sizes.length - 1]!;
}

/** 회로 제목에서 앞의 「보안 회로 A —」를 떼어 「회로 A · …」로 쓴다 (시안 v4 제목 모양). 문구 자체는 설정 그대로 */
export function circuitHeading(c: Pick<PublicFinalCircuit, 'label' | 'title'>): string {
  const rest = c.title.replace(new RegExp(`^보안\\s*회로\\s*${c.label}\\s*[—–-]\\s*`), '').trim();
  return `회로 ${c.label} · ${rest || c.title}`;
}
