/**
 * Stage 1 크로스워드(낱말퀴즈) 판 — 순수 로직 (화면·네트워크와 무관).
 *
 * 앱은 퍼즐을 만들지 않는다(자동 생성 금지, RULES.md 9). 사람이 확정한 퍼즐 데이터를 여기서 검증하고,
 * 공개된 낱말로부터 보이는 칸을 계산할 뿐이다.
 *
 * 규칙 (FR-028)
 * - 한 칸에 완성형 한글 음절 하나 (가–힣)
 * - 교차 칸은 같은 음절이어야 하고, 같은 방향의 두 낱말이 칸을 겹칠 수 없다
 * - 의도하지 않은 인접 금지: 판에 생기는 길이 2 이상의 가로·세로 줄은 정확히 등록된 낱말과 같아야 한다
 * - 기본: 모든 낱말은 교차로 이어진 하나의 덩어리.
 *   승인된 Stage 1 판(2026-11-03)은 같은 화면의 독립 묶음(클러스터) 6개 → { allowClusters: true }로 검사하고,
 *   그때도 다른 낱말과 하나도 교차하지 않는 고립 낱말은 거부한다.
 * - 번호는 일반 크로스워드 방식: 낱말이 시작하는 칸에 위→아래, 왼→오른 순서로 1부터 (가로·세로가 같은 칸에서 시작하면 같은 번호)
 */

import type { CrosswordDirection, Question, StageMeta } from './types';

export type { CrosswordDirection };

export interface CrosswordEntry {
  id: string; // 엔진 문제 ID와 같다 (지급·중복 방지·Undo 단위)
  number: number;
  direction: CrosswordDirection;
  row: number; // 0부터, 시작 칸
  col: number;
  answer: string;
}

export interface CrosswordPuzzle {
  rows: number;
  cols: number;
  entries: CrosswordEntry[];
}

export interface Cell { row: number; col: number }

const SYLLABLE = /^[가-힣]+$/u;
const key = (r: number, c: number) => `${r},${c}`;

/** 낱말이 차지하는 칸 (시작 칸부터 순서대로) */
export function cellsOf(e: Pick<CrosswordEntry, 'row' | 'col' | 'direction' | 'answer'>): Cell[] {
  const [dr, dc] = e.direction === 'across' ? [0, 1] : [1, 0];
  return [...e.answer].map((_, i) => ({ row: e.row + dr * i, col: e.col + dc * i }));
}

/** 칸 → 음절 (모든 낱말 기준. 운영자·검증 전용: 공개 화면에는 쓰지 않는다) */
export function solutionGrid(p: CrosswordPuzzle): Map<string, string> {
  const grid = new Map<string, string>();
  for (const e of p.entries) cellsOf(e).forEach((c, i) => grid.set(key(c.row, c.col), [...e.answer][i]!));
  return grid;
}

/** 일반 크로스워드 번호 매기기: 낱말이 시작하는 칸에 읽는 순서대로 1, 2, 3 … */
export function computeNumbers(p: Pick<CrosswordPuzzle, 'entries'>): Map<string, number> {
  const starts = [...new Set(p.entries.map((e) => key(e.row, e.col)))]
    .map((k) => k.split(',').map(Number) as [number, number])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return new Map(starts.map(([r, c], i) => [key(r, c), i + 1]));
}

/**
 * 퍼즐 데이터 검증. 문제가 없으면 빈 배열.
 * 행사 전에 테스트로 돌리고, 데이터를 바꾸면 반드시 다시 통과해야 한다.
 */
export interface ValidateOptions {
  /** 독립 묶음 여러 개 허용 (고립 낱말은 여전히 거부) */
  allowClusters?: boolean;
}

export function validateCrossword(p: CrosswordPuzzle, options: ValidateOptions = {}): string[] {
  const errors: string[] = [];
  if (!Number.isInteger(p.rows) || !Number.isInteger(p.cols) || p.rows < 2 || p.cols < 2) errors.push('판 크기가 올바르지 않습니다.');
  const ids = new Set<string>();
  for (const e of p.entries) {
    if (ids.has(e.id)) errors.push(`낱말 ID 중복: ${e.id}`);
    ids.add(e.id);
    if (!SYLLABLE.test(e.answer) || [...e.answer].length < 2) errors.push(`${e.id}: 정답은 공백 없는 한글 음절 2자 이상이어야 합니다.`);
    for (const c of cellsOf(e)) {
      if (c.row < 0 || c.col < 0 || c.row >= p.rows || c.col >= p.cols) { errors.push(`${e.id}: 판 밖으로 나갑니다.`); break; }
    }
  }
  if (errors.length) return errors;

  // 교차·겹침 검사
  const owner = new Map<string, { ch: string; across?: string; down?: string }>();
  for (const e of p.entries) {
    cellsOf(e).forEach((c, i) => {
      const k = key(c.row, c.col);
      const ch = [...e.answer][i]!;
      const cur = owner.get(k) ?? { ch };
      if (cur.ch !== ch) errors.push(`${e.id}: (${c.row},${c.col}) 교차 음절 충돌 ${cur.ch} ≠ ${ch}`);
      if (cur[e.direction]) errors.push(`${e.id}: 같은 방향 낱말 ${cur[e.direction]}와 칸이 겹칩니다.`);
      cur[e.direction] = e.id;
      owner.set(k, cur);
    });
  }
  if (errors.length) return errors;

  // 의도하지 않은 인접: 판의 모든 가로·세로 줄(길이 2 이상)이 등록된 낱말과 정확히 같아야 한다
  const filled = (r: number, c: number) => owner.has(key(r, c));
  const runs = new Set<string>();
  for (const dir of ['across', 'down'] as const) {
    const [dr, dc] = dir === 'across' ? [0, 1] : [1, 0];
    for (const k of owner.keys()) {
      const [r, c] = k.split(',').map(Number) as [number, number];
      if (filled(r - dr, c - dc)) continue; // 줄의 시작이 아님
      let len = 0;
      while (filled(r + dr * len, c + dc * len)) len++;
      if (len >= 2) runs.add(`${dir}:${r},${c}:${len}`);
    }
  }
  const declared = new Set(p.entries.map((e) => `${e.direction}:${e.row},${e.col}:${[...e.answer].length}`));
  for (const run of runs) if (!declared.has(run)) errors.push(`의도하지 않은 낱말이 생깁니다: ${run}`);
  for (const d of declared) if (!runs.has(d)) errors.push(`낱말이 다른 칸과 붙어 길이가 달라집니다: ${d}`);

  // 하나의 덩어리인가 (교차 칸을 통해 연결). 묶음 허용이면 고립 낱말만 거부
  if (options.allowClusters) {
    for (const e of p.entries) {
      const crosses = cellsOf(e).some((c) => { const o = owner.get(key(c.row, c.col))!; return !!o.across && !!o.down; });
      if (!crosses) errors.push(`${e.id}: 다른 낱말과 교차하지 않는 고립 낱말입니다.`);
    }
  } else if (p.entries.length > 0) {
    const byCell = new Map<string, string[]>();
    for (const e of p.entries) for (const c of cellsOf(e)) byCell.set(key(c.row, c.col), [...(byCell.get(key(c.row, c.col)) ?? []), e.id]);
    const seen = new Set([p.entries[0]!.id]);
    const queue = [p.entries[0]!];
    while (queue.length) {
      const e = queue.shift()!;
      for (const c of cellsOf(e)) for (const id of byCell.get(key(c.row, c.col)) ?? []) {
        if (!seen.has(id)) { seen.add(id); queue.push(p.entries.find((x) => x.id === id)!); }
      }
    }
    if (seen.size !== p.entries.length) errors.push(`낱말이 하나로 연결되지 않습니다 (${seen.size}/${p.entries.length}개만 연결).`);
  }

  // 번호: 일반 크로스워드 규칙과 일치, 같은 번호·방향 중복 없음
  const numbers = computeNumbers(p);
  const numDir = new Set<string>();
  for (const e of p.entries) {
    const expected = numbers.get(key(e.row, e.col));
    if (e.number !== expected) errors.push(`${e.id}: 번호 ${e.number} → ${expected}이어야 합니다.`);
    const nd = `${e.number}:${e.direction}`;
    if (numDir.has(nd)) errors.push(`번호·방향 중복: ${nd}`);
    numDir.add(nd);
  }
  return errors;
}

/**
 * 공개된 낱말로부터 보이는 칸 (FR-030, FR-036).
 * 교차 칸은 그 칸을 지나는 낱말 중 하나라도 공개되면 보인다 → 다른 낱말을 맞히면 교차 글자가 미리 드러난다.
 * 공개를 되돌리면(HIDE) 남은 공개 낱말로 다시 계산되므로 공유 글자는 그대로 남는다.
 */
export function visibleLetters(p: CrosswordPuzzle, revealedIds: readonly string[]): Map<string, string> {
  const shown = new Set(revealedIds);
  const out = new Map<string, string>();
  for (const e of p.entries) {
    if (!shown.has(e.id)) continue;
    cellsOf(e).forEach((c, i) => out.set(key(c.row, c.col), [...e.answer][i]!));
  }
  return out;
}

/**
 * 연결 가능성의 상한 (설계 점검용).
 * 교차 칸 하나는 두 낱말이 같은 음절을 하나씩 내어 만든다. 음절 s가 전체 낱말에 n번 나오면
 * 그 음절로 만들 수 있는 교차는 최대 ⌊n/2⌋개. 낱말 N개를 하나로 잇는 데는 교차가 최소 N−1개 필요하다.
 * 상한 < N−1이면 어떤 배치로도 하나의 판을 만들 수 없다.
 */
export function maxCrossings(answers: readonly string[]): number {
  const count = new Map<string, number>();
  for (const a of answers) for (const ch of a) count.set(ch, (count.get(ch) ?? 0) + 1);
  let total = 0;
  for (const n of count.values()) total += Math.floor(n / 2);
  return total;
}

/** 교차 칸 목록 (가로·세로 낱말이 함께 지나는 칸) */
export function crossingCells(p: CrosswordPuzzle): Array<Cell & { syllable: string; ids: string[] }> {
  const byCell = new Map<string, { row: number; col: number; syllable: string; ids: string[] }>();
  for (const e of p.entries) {
    cellsOf(e).forEach((c, i) => {
      const k = key(c.row, c.col);
      const cur = byCell.get(k) ?? { ...c, syllable: [...e.answer][i]!, ids: [] };
      cur.ids.push(e.id);
      byCell.set(k, cur);
    });
  }
  return [...byCell.values()].filter((c) => c.ids.length > 1).sort((a, b) => a.row - b.row || a.col - b.col);
}

/** 교차로 이어진 묶음 (각 묶음은 낱말 ID 목록, 판 위 첫 칸 순서) */
export function clustersOf(p: CrosswordPuzzle): string[][] {
  const parent = new Map(p.entries.map((e) => [e.id, e.id]));
  const find = (x: string): string => (parent.get(x) === x ? x : find(parent.get(x)!));
  for (const c of crossingCells(p)) for (const id of c.ids.slice(1)) parent.set(find(id), find(c.ids[0]!));
  const groups = new Map<string, string[]>();
  for (const e of p.entries) groups.set(find(e.id), [...(groups.get(find(e.id)) ?? []), e.id]);
  return [...groups.values()];
}

/** 게임 콘텐츠의 crossword 스테이지 문제 → 판 (공개 화면 계산·서버 검증용) */
export function puzzleFromQuestions(stage: StageMeta, questions: readonly Question[]): CrosswordPuzzle | null {
  if (stage.mode !== 'crossword' || !stage.board) return null;
  return {
    rows: stage.board.rows,
    cols: stage.board.cols,
    entries: questions.filter((q) => q.stageId === stage.id && q.kind === 'crossword' && q.crossword).map((q) => ({
      id: q.id, number: q.crossword!.number, direction: q.crossword!.direction, row: q.crossword!.row, col: q.crossword!.col, answer: q.answer,
    })),
  };
}
