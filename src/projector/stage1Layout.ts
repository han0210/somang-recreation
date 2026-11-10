/**
 * STAGE 1 프로젝터 화면의 배치 기준과 순수 계산 (테스트 대상) — v3 시안 기준 (2026-11-05).
 *
 * - 배치 수치는 게임 좌표(960 × 540, 1 = var(--px))로 한 곳에만 둔다. v3 명세(stage1-layout-spec-v3.json)의
 *   1920 × 1080 디자인 좌표를 정확히 1/2로 옮긴 값이다 → 1920×1080에서 칸 48px, 1366×768에서 약 34.15px (정사각형).
 * - 판: 19 × 11의 모든 위치(209칸)를 한 직사각형으로 그린다. 낱말이 지나지 않는 위치는 비활성 칸.
 *   칸 상태는 boardTiles()가 정한다 (v3 전달서의 우선순위 그대로).
 * - 참가자: 왼쪽 형제, 오른쪽 자매 (각 최대 10명, 입장한 사람만, 좌석 순). 승인된 참가자 탑 그림의 아치 10칸에 차례로.
 * - 정답 연출: 같은 화면에서 직전 공개 상태와 비교해 "새로 풀린 낱말"만 한 번 보여 준다.
 *   새로 연 화면·재접속은 직전 상태가 없으므로 연출하지 않는다 (점수는 서버 값 그대로, 연출은 표시만).
 */
import type { PublicCrossword, PublicParticipant, PublicView } from '../game/publicView';

export interface Rect { x: number; y: number; w: number; h: number }

/** 게임 좌표 = v3 디자인 좌표(1920 × 1080) ÷ 2 */
export const STAGE1_V3 = {
  brand: { x: 21, y: 10, w: 210, h: 46 }, // Patience of hope
  stageTitle: { x: 300, y: 10, w: 360, h: 46 }, // STAGE 1 · 기도의 숲
  progress: { x: 695, y: 7, w: 245, h: 55 }, // 완성 n / 21 (진행도 판 그림)
  progressBar: { x: 725, y: 39, w: 180, h: 9 }, // 진행도 판 안쪽 막대
  question: { x: 195, y: 60, w: 570, h: 117.5 }, // 문제·보기 판 그림
  clueRow: { x: 205, y: 66.5, w: 547.5, h: 25 }, // 번호·방향 + 문제 문장
  choices: { x: 212.5, y: 96, w: 529, h: 59, gapX: 9, gapY: 5 }, // 보기 2 × 2
  towerLeft: { x: 10, y: 71, w: 180, h: 395 }, // 형제 탑 (그림 비율 유지, 세로 가운데)
  towerRight: { x: 770, y: 71, w: 180, h: 395 }, // 자매 탑
  frame: { x: 212.5, y: 169, w: 535, h: 337.5 }, // 석재 판 틀 그림
  board: { x: 252, y: 202, cell: 24 }, // 19 × 11 칸 (456 × 264)
  legend: { x: 266, y: 478, w: 428, h: 29 }, // 칸 상태 안내
} as const;

export const BOARD_COLS = 19;
export const BOARD_ROWS = 11;
export const SIDE_MAX = 10;

/** 판 전체 크기 (게임 좌표) */
export function boardRect(cols = BOARD_COLS, rows = BOARD_ROWS): Rect {
  const b = STAGE1_V3.board;
  return { x: b.x, y: b.y, w: cols * b.cell, h: rows * b.cell };
}

/** 화면 픽셀에서 칸 한 변 (projector 폭 기준, 960 게임 좌표) */
export const cellPixels = (screenWidth: number) => (STAGE1_V3.board.cell * screenWidth) / 960;

// ─── 칸 상태 ───────────────────────────────────────────────

/** 타일 그림(stage1-rectangular-tile-states-v3.png)의 프레임 순서 그대로 */
export const TILE_STATES = ['inactive', 'unsolved', 'selected', 'crossing', 'solved', 'newlySolved', 'completed'] as const;
export type TileState = (typeof TILE_STATES)[number];

export interface BoardTile {
  row: number;
  col: number;
  active: boolean;
  state: TileState;
  number: number | null;
  letter: string | null; // 공개 상태에 있는 글자만 (풀린 낱말이 지나는 칸)
}

const coversCell = (e: { direction: 'across' | 'down'; row: number; col: number; length: number }, row: number, col: number) =>
  e.direction === 'across'
    ? row === e.row && col >= e.col && col < e.col + e.length
    : col === e.col && row >= e.row && row < e.row + e.length;

/**
 * 판의 모든 위치(rows × cols) → 칸 목록 (행 우선). 위치를 하나도 빼지 않는다.
 * 상태 우선순위 (v3 전달서): 비활성 → 전체 완료 → 방금 해결 → 교차 공개 → 해결 → 선택 → 미해결.
 * - 교차 공개: 선택한(아직 안 풀린) 낱말의 칸 중 다른 낱말로 이미 글자가 공개된 칸.
 * - 방금 해결: 정답 연출 중인 낱말의 칸 (연출이 끝나면 해결로 돌아간다).
 * - 전체 완료: 모든 낱말이 풀린 판.
 * 글자는 공개 상태(cells.letter)에 있는 것만 쓴다 → 정답 문자열은 이 화면에 오지 않는다.
 */
export function boardTiles(xw: PublicCrossword, selectedId: string | null, newlySolvedId: string | null = null): BoardTile[] {
  const byPos = new Map(xw.cells.map((c) => [`${c.row},${c.col}`, c]));
  const sel = selectedId ? xw.entries.find((e) => e.id === selectedId) ?? null : null;
  const fresh = newlySolvedId ? xw.entries.find((e) => e.id === newlySolvedId) ?? null : null;
  const complete = xw.total > 0 && xw.solved >= xw.total;
  const tiles: BoardTile[] = [];
  for (let row = 0; row < xw.rows; row++) {
    for (let col = 0; col < xw.cols; col++) {
      const c = byPos.get(`${row},${col}`);
      if (!c) { tiles.push({ row, col, active: false, state: 'inactive', number: null, letter: null }); continue; }
      const inSel = !!sel && coversCell(sel, row, col);
      let state: TileState;
      if (complete) state = 'completed';
      else if (fresh && coversCell(fresh, row, col)) state = 'newlySolved';
      else if (inSel && !sel!.solved && c.letter) state = 'crossing';
      else if (c.letter) state = 'solved';
      else if (inSel) state = 'selected';
      else state = 'unsolved';
      tiles.push({ row, col, active: true, state, number: c.number, letter: c.letter });
    }
  }
  return tiles;
}

/** 타일 그림의 프레임 위치 (background-position x, %) */
export const tileFrameX = (state: TileState) => `${(TILE_STATES.indexOf(state) * 100) / (TILE_STATES.length - 1)}%`;

/** 문제 문장 글자 크기 (게임 좌표): 한 줄에 들어가게, 너무 길면 줄이고 두 줄 허용 */
export function clueFontSize(text: string, width = STAGE1_V3.clueRow.w - 80): number {
  const len = [...text].length;
  return Math.max(7.5, Math.min(9.5, Math.floor((width / Math.max(1, len)) * 10) / 10));
}

// ─── 참가자 탑 ─────────────────────────────────────────────

/**
 * 참가자 탑 그림(stage1-participant-tower-v2.png, 399 × 820)의 실측 위치 (원본 픽셀).
 * 아치 안쪽 투명 영역: 열 88–166 / 231–309, 줄 위 117·251·384·517·651, 아래 194·327·461·595·729.
 * 이름판(짙은 청록): 열 82–173 / 226–316, 줄 199·333·467·601·735 (높이 23). 머리 이름판: 84–314 × 35–81.
 */
export const TOWER_IMAGE = { w: 399, h: 820 } as const;
const ARCH_COLS = [{ x: 88, w: 79 }, { x: 231, w: 79 }] as const;
const PLATE_COLS = [{ x: 82, w: 92 }, { x: 226, w: 91 }] as const;
const ARCH_TOP = [117, 251, 384, 517, 651] as const;
const ARCH_BOTTOM = [194, 327, 461, 595, 729] as const;
const PLATE_TOP = [199, 333, 467, 601, 735] as const;
const PLATE_H = 23;
export const TOWER_HEADER = { x: 84, y: 35, w: 231, h: 47 } as const;

export interface TowerSlot {
  index: number; // 0–9 (좌석 순서대로 위→아래, 왼쪽→오른쪽)
  column: 0 | 1;
  arch: Rect; // 캐릭터 자리 (탑 그림 원본 픽셀)
  plate: Rect; // 이름판
}

/** 탑 한 개의 10칸 (원본 픽셀 좌표). 화면에서는 그림 크기에 대한 %로 놓는다 */
export function towerSlots(): TowerSlot[] {
  return Array.from({ length: SIDE_MAX }, (_, index) => {
    const column = (index % 2) as 0 | 1;
    const r = Math.floor(index / 2);
    return {
      index,
      column,
      arch: { x: ARCH_COLS[column].x, y: ARCH_TOP[r]! - 10, w: ARCH_COLS[column].w, h: ARCH_BOTTOM[r]! - ARCH_TOP[r]! + 10 },
      plate: { x: PLATE_COLS[column].x, y: PLATE_TOP[r]!, w: PLATE_COLS[column].w, h: PLATE_H },
    };
  });
}

/** 탑 그림이 영역 안에서 차지하는 위치 (게임 좌표, 비율 유지·세로 가운데) */
export function towerImageRect(area: Rect): Rect {
  const s = Math.min(area.w / TOWER_IMAGE.w, area.h / TOWER_IMAGE.h);
  const w = TOWER_IMAGE.w * s;
  const h = TOWER_IMAGE.h * s;
  return { x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h };
}

/**
 * 참가자 캐릭터 크기 (사용자 확정 2026-11-05): 64px 스프라이트의 2배 = 1920 화면 128px, Stage 2와 같은 크기.
 * 탑 그림의 아치 창문(고정)에는 전신이 약 68px까지만 들어가므로, 창문 안에서 머리~가슴만 보이게 자른다.
 * - px1920: 1920 × 1080 화면 기준 캐릭터 칸 한 변
 * - headInset: 64px 스프라이트에서 머리 꼭대기 위 투명 여백 (6px)
 * - headGap: 창문 위쪽 선과 머리 꼭대기 사이 (1920 화면 4px)
 * - fallbackRatio: 승인 스프라이트가 없을 때 기본 픽셀 아바타(24 × 32) 높이 = 칸의 75% (Stage 2와 같은 비율)
 */
export const TOWER_CHARACTER = { px1920: 128, headInset: 6, headGap: 4, fallbackRatio: 0.75 } as const;

/** 탑 그림 1px이 1920 화면에서 몇 px인가 (좌우 탑은 같은 크기) */
function towerPx1920(): number {
  return (towerImageRect(STAGE1_V3.towerLeft).w / TOWER_IMAGE.w) * 2;
}

/** 캐릭터가 보이는 범위 = 아치 창문 (아래 12px은 점수판 자리), 탑 그림 원본 픽셀 */
export function towerCharacterClip(slot: TowerSlot): Rect {
  return { ...slot.arch, h: slot.arch.h - 12 };
}

/** 캐릭터 그림 칸 (탑 그림 원본 픽셀): 아치 가운데, 머리 꼭대기가 창문 위쪽 선 바로 아래 */
export function towerCharacterRect(slot: TowerSlot): Rect {
  const k = towerPx1920();
  const size = TOWER_CHARACTER.px1920 / k;
  const clip = towerCharacterClip(slot);
  const headTop = clip.y + TOWER_CHARACTER.headGap / k;
  return { x: slot.arch.x + slot.arch.w / 2 - size / 2, y: headTop - (size * TOWER_CHARACTER.headInset) / 64, w: size, h: size };
}

/** 안쪽 사각형을 바깥 사각형 기준 %로 (CSS left/top/width/height) */
export const relPct = (inner: Rect, outer: Rect) => ({
  left: `${(100 * (inner.x - outer.x)) / outer.w}%`, top: `${(100 * (inner.y - outer.y)) / outer.h}%`,
  width: `${(100 * inner.w) / outer.w}%`, height: `${(100 * inner.h) / outer.h}%`,
});

/** 원본 픽셀 사각형 → 탑 그림 기준 % (CSS left/top/width/height) */
export const pct = (r: Rect) => ({
  left: `${(100 * r.x) / TOWER_IMAGE.w}%`, top: `${(100 * r.y) / TOWER_IMAGE.h}%`,
  width: `${(100 * r.w) / TOWER_IMAGE.w}%`, height: `${(100 * r.h) / TOWER_IMAGE.h}%`,
});

/**
 * +점수 배지 위치: 그 칸의 바깥쪽(왼쪽 열은 아치 왼쪽, 오른쪽 열은 아치 오른쪽) 탑 석재 위.
 * 정답자의 캐릭터·이름판, 옆 칸 참가자, 문제판·십자말 판을 가리지 않는다. 게임 좌표로 돌려준다.
 */
export function feedbackBadgeRect(area: Rect, slot: TowerSlot, badge = { w: 38, h: 15 }): Rect {
  const img = towerImageRect(area);
  const s = img.w / TOWER_IMAGE.w;
  const archX = img.x + slot.arch.x * s;
  const archR = archX + slot.arch.w * s;
  const cy = img.y + (slot.arch.y + slot.arch.h / 2) * s;
  const x = slot.column === 0 ? archX - 1 - badge.w : archR + 1;
  return { x, y: cy - badge.h / 2, w: badge.w, h: badge.h };
}

/** 참가자 좌우 배치. 운영자는 명단에 없으므로 여기 나오지 않는다 */
export function splitSides(participants: readonly PublicParticipant[]): { left: PublicParticipant[]; right: PublicParticipant[] } {
  const entered = participants.filter((p) => p.boarded).sort((a, b) => a.seat - b.seat);
  const grouped = participants.some((p) => p.group);
  const half = Math.ceil(participants.length / 2);
  const isLeft = (p: PublicParticipant) => (grouped ? p.group === 'brother' : p.seat < half);
  return {
    left: entered.filter(isLeft).slice(0, SIDE_MAX),
    right: entered.filter((p) => !isLeft(p)).slice(0, SIDE_MAX),
  };
}

// ─── 정답 연출 ─────────────────────────────────────────────

export interface SolveFeedback {
  key: string; // 같은 연출을 두 번 보이지 않기 위한 고유값 (낱말 + 정답자)
  entryId: string;
  participantId: string | null;
  name: string | null;
  points: number | null; // 서버가 기록한 점수 증가분 (점수 없이 공개면 null)
}

/**
 * 직전 → 현재 공개 상태에서 새로 생긴 정답 연출 목록.
 * - 직전 상태가 없거나(처음 연 화면) 십자말이 아니면 없음.
 * - 새로 풀린 낱말, 또는 점수 없이 공개했던 낱말에 나중에 지급된 경우.
 * - 점수는 그 참가자의 총점 증가분(서버 값)으로만 표시한다.
 */
export function detectSolveFeedback(prev: PublicView | null, next: PublicView): SolveFeedback[] {
  if (!prev?.crossword || !next.crossword || prev.stage?.id !== next.stage?.id) return [];
  const before = new Map(prev.crossword.entries.map((e) => [e.id, e]));
  const out: SolveFeedback[] = [];
  for (const e of next.crossword.entries) {
    const b = before.get(e.id);
    if (!b) continue;
    const newlySolved = e.solved && !b.solved;
    const lateAward = e.solved && b.solved && !b.solvedBy && !!e.solvedBy;
    if (!newlySolved && !lateAward) continue;
    const who = e.solvedBy ? next.participants.find((p) => p.id === e.solvedBy) ?? null : null;
    const was = who ? prev.participants.find((p) => p.id === who.id)?.points ?? 0 : 0;
    const gained = who ? who.points - was : 0;
    out.push({ key: `${e.id}:${e.solvedBy ?? '-'}`, entryId: e.id, participantId: who?.id ?? null, name: who?.name ?? null, points: gained > 0 ? gained : null });
  }
  return out;
}
