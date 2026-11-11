import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { officialContent } from '../data/officialRoster';
import { createGameEngine } from '../game/engine';
import { toPublicView } from '../game/publicView';
import { type PuzzleDefinition, STAGE1_ACTIVE_DEFINITION, withStage1Crossword } from '../game/stage1Crossword';
import { boardTiles } from '../projector/stage1Layout';
import BOARD from './stage1PreviewBoard.json';
import { previewCrossword, STAGE1_PREVIEW_SELECTED, STAGE1_PREVIEW_STEPS } from './stage1PreviewState';

describe('STAGE 1 미리보기 상태', () => {
  it('판 모양 파일에는 정답·문제 문장이 없다', () => {
    const json = JSON.stringify(BOARD);
    for (const key of ['answer', 'clue', 'associatedMember', 'solutionGrid']) expect(json).not.toContain(`"${key}"`);
  });
  it.skipIf(!existsSync(STAGE1_ACTIVE_DEFINITION))('판 모양(번호·방향·위치·길이)이 활성 21개 판과 같다', () => {
    const def = JSON.parse(readFileSync(STAGE1_ACTIVE_DEFINITION, 'utf8')) as PuzzleDefinition;
    const c = withStage1Crossword(officialContent(), def).content;
    const e = createGameEngine(c);
    e.dispatch({ type: 'START_GAME' });
    e.dispatch({ type: 'BEGIN_STAGE' });
    const real = toPublicView(e.state, c).crossword!;
    const shape = (xw: { rows: number; cols: number; entries: { number: number; direction: string; row: number; col: number; length: number }[] }) =>
      ({ rows: xw.rows, cols: xw.cols, entries: xw.entries.map((x) => `${x.number}${x.direction}@${x.row},${x.col}+${x.length}`).sort() });
    expect(shape(previewCrossword([]))).toEqual(shape(real));
    expect(real.total).toBe(21);
    expect(previewCrossword([]).cells.map((x) => [x.row, x.col, x.number])).toEqual(real.cells.map((x) => [x.row, x.col, x.number]));
  });
  it('12 × 9 = 108칸, 활성 52칸, 교차하는 칸 글자가 같다', () => {
    const all = previewCrossword(BOARD.entries.map((e) => e.id));
    expect(boardTiles(all, null)).toHaveLength(108);
    expect(all.cells).toHaveLength(52);
    expect(all.cells.every((c) => c.letter)).toBe(true);
  });
  it('문제 선택 단계: 선택한 낱말에 교차 공개 칸이 있고, 보기 4개', () => {
    const step = STAGE1_PREVIEW_STEPS.find((s) => s.label === '진행 · 문제 선택')!;
    const tiles = boardTiles(step.view.crossword!, STAGE1_PREVIEW_SELECTED.id);
    expect(tiles.some((t) => t.state === 'crossing')).toBe(true);
    expect(tiles.some((t) => t.state === 'selected')).toBe(true);
    expect(step.view.question?.choices).toHaveLength(4);
  });
});
