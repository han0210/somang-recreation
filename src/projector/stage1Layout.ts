/**
 * STAGE 1 프로젝터 화면의 배치 기준과 순수 계산 (테스트 대상) — v3 시안 기준 (2026-11-05).
 *
 * - 배치 수치는 게임 좌표(960 × 540, 1 = var(--px))로 한 곳에만 둔다. 승인 시안(approved-concept-v1/layout.json)의
 *   1920 × 1080 좌표를 정확히 1/2로 옮긴 값이다 → 1920×1080에서 칸 48px, 1366×768에서 약 34.15px (정사각형).
 * - 판: 활성 정의의 모든 위치(12 × 9 = 108칸, 2026-11-11 압축)를 한 직사각형으로 그린다. 낱말이 지나지 않는 위치는 비활성 칸.
 *   칸 크기는 판 크기에 맞춰 판 자리(tileGrid) 안에서 정사각형으로 가장 크게, 가운데 정렬 (fitBoard).
 *   칸 상태는 boardTiles()가 정한다 (v3 전달서의 우선순위 그대로).
 * - 참가자: 왼쪽 형제, 오른쪽 자매 (각 최대 10명, 입장한 사람만, 좌석 순). 승인된 참가자 탑 그림의 아치 10칸에 차례로.
 * - 정답 연출: 같은 화면에서 직전 공개 상태와 비교해 "새로 풀린 낱말"만 한 번 보여 준다.
 *   새로 연 화면·재접속은 직전 상태가 없으므로 연출하지 않는다 (점수는 서버 값 그대로, 연출은 표시만).
 */
import type { PublicCrossword, PublicParticipant, PublicView } from '../game/publicView';
import { placeTrain, SOMANG_EXPRESS_W } from '../art/somangExpressV2';

export interface Rect { x: number; y: number; w: number; h: number }

/** 승인 시안 좌표(1920 × 1080, layout.json의 [x, y, w, h]) → 게임 좌표(÷ 2) */
const d = (x: number, y: number, w: number, h: number): Rect => ({ x: x / 2, y: y / 2, w: w / 2, h: h / 2 });
/**
 * 소망호 정차 자리 (도착·완료 공통). 2026-11-13 배율 승인: 로비와 같은 공통 배율 SOMANG_EXPRESS_SCALE(0.68, 폭 1142.4)로 화면 가로 가운데,
 * 바퀴(261행)는 앞쪽 레일 윗면 y 1005 (stage1-forest-background-with-railway.png 실측: 뒤쪽 레일 973–974, 앞쪽 1004–1006).
 * top = 1005 − 261 × 0.68. 예전: 폭 742 · x 589 · 뒤쪽 레일 974 (layout.json railwayRevision.trainStop).
 */
export const STAGE1_TRAIN_RAIL_Y = 1005;
const STAGE1_TRAIN = (() => { const t = placeTrain(SOMANG_EXPRESS_W, 960 - SOMANG_EXPRESS_W / 2, STAGE1_TRAIN_RAIL_Y); return d(t.x, t.y, t.w, t.h); })();
/**
 * 열차 바닥 그림자: layout.json에서 열차(폭 742)에 맞춘 비율 그대로 — 왼쪽 +10/742, 폭 700/742, 바퀴 줄 14px 위에서 높이 24.
 * 덩굴 봉인(두 쪽 258 × 310, 크기 그대로)은 맨 아래 가로대가 이 그림자 아래끝에 오도록 같이 내린다.
 */
const STAGE1_TRAIN_SHADOW = d(STAGE1_TRAIN.x * 2 + (STAGE1_TRAIN.w * 2 * 10) / 742, STAGE1_TRAIN_RAIL_Y - 14, (STAGE1_TRAIN.w * 2 * 700) / 742, 24);
const VINE_Y = STAGE1_TRAIN_RAIL_Y - 14 + 24 - 310;

/**
 * 십자말 화면 배치 — 승인 시안 approved-concept-v1 (2026-11-11, public/assets/stage1/approved-concept-v1/layout.json ÷ 2).
 * 그림 자리는 layout.json 그대로, 글자 자리(문제·보기·진행도·팀 이름)는 그 판 그림의 안쪽 영역 실측값.
 * 탑·틀 바닥은 1920 화면 y ≈ 976 (탑 976 · 틀 975)에서 맞는다.
 */
export const STAGE1_V3 = {
  stageTitle: d(619, 24, 687, 92), // 제목 판 (STAGE 1 — CROSSWORD)
  progress: d(1511, 24, 361, 90), // 완성 n / 21 (진행도 판 그림)
  progressText: d(1530, 38, 323, 36), // 진행도 판 위쪽 글자 줄
  progressBar: d(1534, 79, 316, 13), // 진행도 판 안쪽 막대 자리
  question: d(402, 123, 1116, 153), // 문제·보기 판 그림 (책 아이콘 + 양피지)
  clueRow: d(560, 147, 856, 48), // (예전) 양피지 1줄: 번호·방향 + 문제 문장 — clueFontSize 기본 폭용
  cluePrompt: d(560, 152, 880, 102), // 양피지 전체: 문제 문장만 (크게, 두 줄까지, 세로 가운데). 번호·방향 표시는 빼고 판의 선택 칸으로 보여 준다 (2026-11-11)
  // 보기 4개 한 줄: 문제판 바로 밑, 석재 틀 윗부분 위에 겹쳐 (2026-11-11 사용자 결정 — 문제판은 문제 문장만, 틀 윗장식 일부를 가림)
  choices: { ...d(500, 283, 920, 50), gapX: 10, gapY: 0 },
  towerLeft: d(30, 246, 355, 730), // 형제 탑
  towerRight: d(1535, 246, 355, 730), // 자매 탑
  teamLeft: d(97, 275, 223, 37), // 형제팀 이름판 (색은 화면에서)
  teamRight: d(1601, 275, 223, 37), // 자매팀 이름판
  frame: d(385, 268, 1150, 707), // 석재 판 틀 그림 (판 바탕이 그 위에서 틀 안쪽 테를 덮는다)
  boardOpening: d(502, 368, 916, 532), // 틀 안쪽 뚫린 자리 = 판 바탕
  board: d(504, 370, 912, 528), // tileGrid: 판이 들어갈 수 있는 가장 큰 자리. 실제 판은 fitBoard로 가운데 (12 × 9 → 1920에서 칸 58px)
  legend: d(583, 980, 759, 75), // 칸 상태 안내 판
  contactShadows: [d(19, 960, 377, 20), d(1524, 960, 377, 20), d(415, 952, 1090, 30)], // 탑·틀 바닥 그림자
} as const;

/** 미션 브리핑 (도착) 화면 배치 — 같은 layout.json의 arrival */
export const STAGE1_ARRIVAL = {
  // 2026-11-11 확정: 열차는 숲길 입구 가운데 돌 아치 바로 앞(1920 x 960)에 멈추고, 그 자리에서 봉인된다.
  // 그림·크기·높이는 layout.json 그대로, 가로 자리만 옮겼다 (layout.json 열차 x 28 → 589).
  // 봉인(덩굴 두 쪽 + 「봉인」 판)은 열차 가운데(x 960)에 맞추고, 덩굴 그림 맨 아래 가로대가 열차 그림자 아래끝(2026-11-13: y 1015, 예전 984)에 오게 했다
  vineLeft: d(702, VINE_Y, 258, 310), // 크기·가로 자리는 시안 그대로, 아래 가로대가 열차 그림자 아래끝에 오게 (예전 y 674)
  vineRight: d(960, VINE_Y, 258, 310),
  seal: d(889, (STAGE1_TRAIN.y + STAGE1_TRAIN.h / 2) * 2 - 81 / 2, 143, 81), // 열차 세로 중앙에 봉인을 맞춘다
  // 브리핑 판: 좌우만 화면 가운데 (2026-11-11, 높이·크기는 layout.json 그대로 y 130 · 690 × 294, 글자 영역은 판 기준 같은 안쪽 여백)
  mission: d(615, 130, 690, 294),
  missionText: d(647, 150, 626, 254), // 미션 판 안쪽 글자 영역
  train: STAGE1_TRAIN,
  trainShadow: STAGE1_TRAIN_SHADOW,
} as const;

/** 완료 연출 화면 배치 — 같은 layout.json의 complete */
export const STAGE1_COMPLETE = {
  // 완료: 도착 때 봉인된 열차와 같은 자리(가운데 아치 앞, 같은 크기)에서 덩굴이 좌우로 열리며 사라진 뒤 열차 출발 (2026-11-11)
  vineLeft: d(702, VINE_Y, 258, 310),
  vineRight: d(960, VINE_Y, 258, 310),
  frame: d(0, 194, 778, 539),
  frameBacking: d(75, 268, 631, 411),
  board: d(78, 273, 627, 363), // tileGrid: 완성 판 자리 (12 × 9 → 1920에서 칸 40px, 가운데)
  message: d(1100, 290, 743, 289),
  messageText: d(1130, 318, 683, 233),
  progress: d(1510, 24, 366, 99),
  progressText: d(1530, 38, 326, 36),
  progressBar: d(1538, 80, 310, 12),
  train: STAGE1_TRAIN, // = STAGE1_ARRIVAL.train (layout.json complete.train [48, 767, 654, 218] 대신)
  trainShadow: STAGE1_TRAIN_SHADOW, // = STAGE1_ARRIVAL.trainShadow
} as const;

/** 활성 판 크기 (STAGE1_EXPECTED와 같은 값 — 화면은 공개 상태의 rows·cols를 쓰고, 이 값은 기본값·테스트용) */
export const BOARD_COLS = 12;
export const BOARD_ROWS = 9;
export const SIDE_MAX = 10;

/**
 * 판 배치: 자리(area) 안에 cols × rows 정사각형 칸을 가장 크게, 가로·세로 가운데.
 * 칸 한 변은 1920 화면에서 정수 px가 되게 0.5 게임 좌표 단위로 내린다 (픽셀 그림 칸이 흐려지지 않게).
 */
export function fitBoard(cols: number, rows: number, area: Rect = STAGE1_V3.board): { x: number; y: number; cell: number } {
  const cell = Math.floor(Math.min(area.w / cols, area.h / rows) * 2) / 2;
  return { x: area.x + (area.w - cols * cell) / 2, y: area.y + (area.h - rows * cell) / 2, cell };
}

/** 판 전체 크기 (게임 좌표) */
export function boardRect(cols = BOARD_COLS, rows = BOARD_ROWS, area: Rect = STAGE1_V3.board): Rect {
  const b = fitBoard(cols, rows, area);
  return { x: b.x, y: b.y, w: cols * b.cell, h: rows * b.cell };
}

/** 화면 픽셀에서 칸 한 변 (projector 폭 기준, 960 게임 좌표) */
export const cellPixels = (screenWidth: number, cols = BOARD_COLS, rows = BOARD_ROWS) => (fitBoard(cols, rows).cell * screenWidth) / 960;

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

/**
 * 시안 문제판의 문제 문장 글자 크기 (게임 좌표). 보기가 있으면 양피지 첫 줄(높이 24)에 번호 태그와 함께:
 * 한 줄에 들어가면 11–14, 아니면 두 줄로 8.5–10.5. 보기가 없으면 큰 글자(최대 18, 두 줄까지).
 */
export function promptFont(text: string, width: number, withChoices: boolean): { size: number; lines: 1 | 2 } {
  const len = Math.max(1, [...text].length);
  const one = Math.floor((width / len) * 10) / 10;
  // 보기가 있을 때(예전: 문장 + 보기 한 판) 두 줄은 줄 높이 24 안에 (10.5 × 1.08 × 2). 문제판 = 문제 문장만이면 1줄 22, 2줄 20까지 (높이 51 안)
  const [max1, min1, max2, min2] = withChoices ? [14, 11, 10.5, 8.5] : [22, 15, 20, 11];
  if (one >= min1) return { size: Math.min(max1, one), lines: 1 };
  return { size: Math.max(min2, Math.min(max2, Math.floor(((2 * width) / len) * 10) / 10)), lines: 2 };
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
