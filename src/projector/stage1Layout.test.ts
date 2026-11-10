import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { officialContent } from '../data/officialRoster';
import { createGameEngine, type GameEngine } from '../game/engine';
import { toPublicView } from '../game/publicView';
import { type PuzzleDefinition, STAGE1_ACTIVE_DEFINITION, withStage1Crossword } from '../game/stage1Crossword';
import type { GameContext } from '../game/types';
import type { PublicCrossword } from '../game/publicView';
import {
  boardRect, boardTiles, cellPixels, clueFontSize, detectSolveFeedback, feedbackBadgeRect, type Rect, SIDE_MAX, splitSides,
  STAGE1_V3, TILE_STATES, tileFrameX, TOWER_CHARACTER, towerCharacterClip, towerCharacterRect, TOWER_HEADER, TOWER_IMAGE, towerImageRect, towerSlots,
} from './stage1Layout';

const DEF_PATH = STAGE1_ACTIVE_DEFINITION; // 게임에 쓰는 승인된 21개 판 (콘텐츠 도구와 같은 상수)
const HAS_DEF = existsSync(DEF_PATH);

const inside = (a: Rect, b: Rect) => a.x >= b.x - 1e-9 && a.y >= b.y - 1e-9 && a.x + a.w <= b.x + b.w + 1e-9 && a.y + a.h <= b.y + b.h + 1e-9;
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const SCREEN: Rect = { x: 0, y: 0, w: 960, h: 540 };

describe('v3 배치 (게임 좌표 960 × 540 = 1920 × 1080 ÷ 2)', () => {
  it('판 19 × 11 = 456 × 264, 칸은 정사각형 24 (1920×1080에서 48px, 1366×768에서 34.15px ≥ 34)', () => {
    expect(boardRect()).toEqual({ x: 252, y: 202, w: 456, h: 264 });
    expect(cellPixels(1920)).toBe(48);
    expect(cellPixels(1366)).toBeCloseTo(34.15, 2);
    expect(Math.floor(cellPixels(1366))).toBeGreaterThanOrEqual(34);
  });
  it('모든 영역이 화면 안에 있고, 판은 석재 틀 안, 안내는 판 아래 (시안처럼 틀 아래 석재에 걸침)', () => {
    const L = STAGE1_V3;
    for (const r of [L.brand, L.stageTitle, L.progress, L.question, L.towerLeft, L.towerRight, L.frame, L.legend, boardRect()]) expect(inside(r, SCREEN)).toBe(true);
    expect(inside(boardRect(), L.frame)).toBe(true);
    expect(L.legend.x >= L.frame.x && L.legend.x + L.legend.w <= L.frame.x + L.frame.w).toBe(true);
    expect(L.legend.y).toBeGreaterThanOrEqual(boardRect().y + boardRect().h);
    expect(inside(L.progressBar, L.progress)).toBe(true);
    expect(inside({ ...L.clueRow }, L.question)).toBe(true);
    expect(inside({ x: L.choices.x, y: L.choices.y, w: L.choices.w, h: L.choices.h }, L.question)).toBe(true);
  });
  it('겹치면 안 되는 영역: 탑 ↔ 문제판·판·틀, 문제판 ↔ 판, 머리 영역끼리', () => {
    const L = STAGE1_V3;
    for (const t of [towerImageRect(L.towerLeft), towerImageRect(L.towerRight)]) {
      for (const r of [L.question, boardRect(), L.frame, L.legend]) expect(overlaps(t, r)).toBe(false);
    }
    expect(overlaps(L.question, boardRect())).toBe(false);
    expect(overlaps(L.brand, L.stageTitle) || overlaps(L.stageTitle, L.progress)).toBe(false);
  });
  it('문제 문장: 승인 문장 길이(최대 약 50자)도 7.5–9.5 사이 글자 크기', () => {
    expect(clueFontSize('하나님께 악인의 형통함과 불의에 관해 질문하고, 의인이 믿음으로 살 것을 전한 선지자는?')).toBeGreaterThanOrEqual(9);
    expect(clueFontSize('가'.repeat(80))).toBe(7.5);
    expect(clueFontSize('짧은 문제')).toBe(9.5);
  });
});

describe('참가자 탑 10칸 (승인 그림의 아치·이름판 실측 위치)', () => {
  const slots = towerSlots();
  it('2열 × 5줄 = 10칸, 좌석 순서는 위→아래·왼쪽→오른쪽, 모두 그림 안', () => {
    expect(slots).toHaveLength(SIDE_MAX);
    expect(slots.map((s) => s.column)).toEqual([0, 1, 0, 1, 0, 1, 0, 1, 0, 1]);
    const img: Rect = { x: 0, y: 0, w: TOWER_IMAGE.w, h: TOWER_IMAGE.h };
    for (const s of slots) {
      expect(inside(s.arch, img) && inside(s.plate, img)).toBe(true);
      expect(s.plate.y).toBeGreaterThanOrEqual(s.arch.y + s.arch.h); // 이름판은 아치 바로 아래
      expect(s.plate.y - (s.arch.y + s.arch.h)).toBeLessThan(8);
      expect(overlaps(s.arch, TOWER_HEADER)).toBe(false);
    }
    for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) {
      expect(overlaps(slots[i]!.arch, slots[j]!.arch) || overlaps(slots[i]!.plate, slots[j]!.plate)).toBe(false);
    }
  });
  it('캐릭터: 64px 스프라이트 2배 = 1920 화면 128px (Stage 2와 같은 크기, 사용자 확정), 아치 창문 안에서 상반신만 보이게 자른다', () => {
    const scale = towerImageRect(STAGE1_V3.towerLeft).w / TOWER_IMAGE.w; // 탑 그림 1px → 게임 좌표
    for (const slot of slots) {
      const r = towerCharacterRect(slot);
      const clip = towerCharacterClip(slot);
      expect(r.w * scale * 2).toBeCloseTo(128, 6); // 게임 좌표 × 2 = 1920 화면 px
      expect(r.h).toBeCloseTo(r.w, 9);
      expect(r.x + r.w / 2).toBeCloseTo(slot.arch.x + slot.arch.w / 2, 9); // 아치 가운데
      // 머리 꼭대기(스프라이트 위 여백 6/64)가 창문 위쪽 선 바로 아래(1920 화면 4px)에 온다
      expect((clip.y - (r.y + (r.h * TOWER_CHARACTER.headInset) / 64)) * scale * 2).toBeCloseTo(-4, 6);
      expect(clip).toEqual({ ...slot.arch, h: slot.arch.h - 12 }); // 보이는 범위는 그대로 아치 창문
    }
    // 오른쪽 탑도 같은 배율
    expect(towerImageRect(STAGE1_V3.towerRight).w).toBeCloseTo(towerImageRect(STAGE1_V3.towerLeft).w, 9);
  });
  it('이름판 폭: 1366×768에서도 이름 글자(9 게임 좌표 ≈ 12.8px) 3자가 들어간다', () => {
    const s = towerImageRect(STAGE1_V3.towerLeft).w / TOWER_IMAGE.w;
    for (const slot of slots) expect(slot.plate.w * s).toBeGreaterThanOrEqual(3 * 9 + 6);
  });
  it('+점수 배지: 화면 안, 자기 칸(캐릭터·이름판)·다른 참가자 칸·문제판·판을 가리지 않는다 (양쪽 탑, 10칸 모두)', () => {
    for (const area of [STAGE1_V3.towerLeft, STAGE1_V3.towerRight]) {
      const img = towerImageRect(area);
      const s = img.w / TOWER_IMAGE.w;
      const toScreen = (r: Rect): Rect => ({ x: img.x + r.x * s, y: img.y + r.y * s, w: r.w * s, h: r.h * s });
      for (const slot of slots) {
        const b = feedbackBadgeRect(area, slot);
        expect(inside(b, SCREEN)).toBe(true);
        for (const other of slots) {
          expect(overlaps(b, toScreen(other.arch))).toBe(false);
          expect(overlaps(b, toScreen(other.plate))).toBe(false);
        }
        for (const r of [STAGE1_V3.question, boardRect(), STAGE1_V3.legend]) expect(overlaps(b, r)).toBe(false);
      }
    }
  });
});

describe('209칸 직사각형 판: 칸 상태 (v3 우선순위)', () => {
  // 3 × 4 작은 판: A 가로 (0,0)–(0,2), B 세로 (0,1)–(2,1), 나머지는 비활성
  const xw = (solved: string[], letters: Record<string, string>): PublicCrossword => ({
    rows: 3, cols: 4, solved: solved.length, total: 2,
    entries: [
      { id: 'A', number: 1, direction: 'across', row: 0, col: 0, length: 3, cluster: 1, solved: solved.includes('A'), solvedBy: null },
      { id: 'B', number: 2, direction: 'down', row: 0, col: 1, length: 3, cluster: 1, solved: solved.includes('B'), solvedBy: null },
    ],
    cells: [[0, 0, 1], [0, 1, 2], [0, 2, null], [1, 1, null], [2, 1, null]].map(([row, col, number]) => ({ row: row as number, col: col as number, number: number as number | null, letter: letters[`${row},${col}`] ?? null })),
  });
  const at = (tiles: ReturnType<typeof boardTiles>, row: number, col: number) => tiles.find((t) => t.row === row && t.col === col)!;
  it('모든 위치를 빠짐없이(행 우선), 낱말이 없는 위치는 비활성·글자 없음', () => {
    const tiles = boardTiles(xw([], {}), null);
    expect(tiles).toHaveLength(12);
    expect(tiles.map((t) => `${t.row},${t.col}`)).toEqual(Array.from({ length: 12 }, (_, i) => `${Math.floor(i / 4)},${i % 4}`));
    expect(tiles.filter((t) => !t.active).every((t) => t.state === 'inactive' && t.letter === null && t.number === null)).toBe(true);
    expect(tiles.filter((t) => t.active).map((t) => t.state)).toEqual(['unsolved', 'unsolved', 'unsolved', 'unsolved', 'unsolved']);
  });
  it('선택 → 선택 칸, 다른 낱말로 공개된 교차 글자는 교차 공개, 풀린 칸은 해결, 방금 푼 칸은 방금 해결', () => {
    const solvedA = xw(['A'], { '0,0': '가', '0,1': '나', '0,2': '다' });
    const tiles = boardTiles(solvedA, 'B');
    expect(at(tiles, 0, 1).state).toBe('crossing'); // B의 첫 칸은 A로 공개됨
    expect(at(tiles, 1, 1).state).toBe('selected');
    expect(at(tiles, 0, 0).state).toBe('solved');
    expect(at(tiles, 0, 1).letter).toBe('나');
    expect(at(tiles, 1, 1).letter).toBeNull(); // 공개 상태에 없는 글자는 만들지 않는다
    const fresh = boardTiles(solvedA, 'B', 'A');
    expect([at(fresh, 0, 0), at(fresh, 0, 1), at(fresh, 0, 2)].map((t) => t.state)).toEqual(['newlySolved', 'newlySolved', 'newlySolved']);
    expect(at(boardTiles(solvedA, 'A'), 0, 0).state).toBe('solved'); // 이미 풀린 낱말을 선택해도 해결 우선
  });
  it('모두 풀리면 활성 칸 전체가 완료 상태, 비활성은 그대로', () => {
    const tiles = boardTiles(xw(['A', 'B'], { '0,0': '가', '0,1': '나', '0,2': '다', '1,1': '라', '2,1': '마' }), null);
    expect(tiles.filter((t) => t.active).every((t) => t.state === 'completed')).toBe(true);
    expect(tiles.filter((t) => !t.active).every((t) => t.state === 'inactive')).toBe(true);
  });
  it('타일 그림 프레임: 7종, 왼쪽부터 v3 명세 순서', () => {
    expect([...TILE_STATES]).toEqual(['inactive', 'unsolved', 'selected', 'crossing', 'solved', 'newlySolved', 'completed']);
    expect(TILE_STATES.map(tileFrameX)).toEqual(['0%', `${100 / 6}%`, `${200 / 6}%`, '50%', `${400 / 6}%`, `${500 / 6}%`, '100%']);
  });
});

describe.skipIf(!HAS_DEF)('참가자 좌우 배치·정답 연출 (공식 명단, 실제 판)', () => {
  const def = (HAS_DEF ? JSON.parse(readFileSync(DEF_PATH, 'utf8')) : null) as PuzzleDefinition;
  const content = (): GameContext => withStage1Crossword(officialContent(), def).content;
  function playing(c: GameContext): GameEngine {
    const e = createGameEngine(c);
    for (const p of c.participants) e.dispatch({ type: 'BOARD', participantId: p.id });
    e.dispatch({ type: 'START_GAME' });
    e.dispatch({ type: 'BEGIN_STAGE' });
    return e;
  }

  it('왼쪽 형제·오른쪽 자매, 각 최대 10명, 입장한 사람만 (운영자는 명단에 없음)', () => {
    const c = content();
    const e = createGameEngine(c);
    for (const id of ['b01', 'b02', 's03', 's10']) e.dispatch({ type: 'BOARD', participantId: id });
    const { left, right } = splitSides(toPublicView(e.state, c).participants);
    expect(left.map((p) => p.id)).toEqual(['b01', 'b02']);
    expect(right.map((p) => p.id)).toEqual(['s03', 's10']);
    const all = splitSides(toPublicView(playing(c).state, c).participants);
    expect(all.left).toHaveLength(SIDE_MAX);
    expect(all.right).toHaveLength(SIDE_MAX);
    expect(all.left.every((p) => p.group === 'brother') && all.right.every((p) => p.group === 'sister')).toBe(true);
  });

  it('새로 풀린 낱말만 연출: 정답자 이름 + 서버가 기록한 +100', () => {
    const c = content();
    const e = playing(c);
    e.dispatch({ type: 'SELECT_QUESTION', questionId: 's1-B01' });
    const before = toPublicView(e.state, c);
    e.dispatch({ type: 'SOLVE_CLUE', questionId: 's1-B01', participantId: 'b02' });
    const after = toPublicView(e.state, c);
    expect(detectSolveFeedback(before, after)).toEqual([{ key: 's1-B01:b02', entryId: 's1-B01', participantId: 'b02', name: '김의종', points: 100 }]);
    // 같은 상태가 다시 와도(재전송·새로고침 갱신) 새 연출 없음
    expect(detectSolveFeedback(after, after)).toEqual([]);
  });

  it('처음 연 화면·재접속(직전 상태 없음)은 연출하지 않는다', () => {
    const c = content();
    const e = playing(c);
    e.dispatch({ type: 'SELECT_QUESTION', questionId: 's1-B01' });
    e.dispatch({ type: 'SOLVE_CLUE', questionId: 's1-B01', participantId: 'b02' });
    expect(detectSolveFeedback(null, toPublicView(e.state, c))).toEqual([]);
  });

  it('점수 없이 공개는 이름·점수 없이, 나중에 지급되면 그때 한 번 더 (점수는 서버 값)', () => {
    const c = content();
    const e = playing(c);
    e.dispatch({ type: 'SELECT_QUESTION', questionId: 's1-B02' });
    const v0 = toPublicView(e.state, c);
    e.dispatch({ type: 'SOLVE_CLUE', questionId: 's1-B02', participantId: null });
    const v1 = toPublicView(e.state, c);
    expect(detectSolveFeedback(v0, v1)).toEqual([{ key: 's1-B02:-', entryId: 's1-B02', participantId: null, name: null, points: null }]);
    e.dispatch({ type: 'GRANT_EXP', participantId: 's05' });
    const v2 = toPublicView(e.state, c);
    expect(detectSolveFeedback(v1, v2)).toMatchObject([{ entryId: 's1-B02', participantId: 's05', points: 100 }]);
  });

  it('Undo(지급 취소)·공개 되돌리기는 정답 연출을 만들지 않는다', () => {
    const c = content();
    const e = playing(c);
    e.dispatch({ type: 'SELECT_QUESTION', questionId: 's1-B03' });
    e.dispatch({ type: 'SOLVE_CLUE', questionId: 's1-B03', participantId: 'b02' });
    const v1 = toPublicView(e.state, c);
    e.dispatch({ type: 'REVOKE_GRANT', grantId: e.state.grants[0]!.id });
    const v2 = toPublicView(e.state, c);
    e.dispatch({ type: 'HIDE_ANSWER', questionId: 's1-B03' });
    const v3 = toPublicView(e.state, c);
    expect([...detectSolveFeedback(v1, v2), ...detectSolveFeedback(v2, v3)]).toEqual([]);
  });
  it('실제 판: 19 × 11 = 209칸 (활성 52 · 비활성 157), 처음엔 글자 없음, 하박국 선택 시 3칸 선택', () => {
    const c = content();
    const e = playing(c);
    const v = toPublicView(e.state, c);
    const tiles = boardTiles(v.crossword!, null);
    expect(tiles).toHaveLength(209);
    expect(tiles.filter((t) => t.active)).toHaveLength(52);
    expect(tiles.filter((t) => !t.active)).toHaveLength(157);
    expect(tiles.some((t) => t.letter)).toBe(false);
    e.dispatch({ type: 'SELECT_QUESTION', questionId: 's1-B06' });
    const sel = boardTiles(toPublicView(e.state, c).crossword!, 's1-B06');
    expect(sel.filter((t) => t.state === 'selected').map((t) => `${t.row},${t.col}`)).toEqual(['7,16', '7,17', '7,18']);
    // 박재윤을 먼저 풀면 하박국의 「박」은 교차 공개
    e.dispatch({ type: 'SOLVE_CLUE', questionId: 's1-B06', participantId: null });
    e.dispatch({ type: 'SELECT_QUESTION', questionId: 's1-P12' });
    e.dispatch({ type: 'SOLVE_CLUE', questionId: 's1-P12', participantId: null });
    const after = boardTiles(toPublicView(e.state, c).crossword!, null);
    expect(after.filter((t) => t.state === 'solved').length).toBe(5); // 3 + 3 − 교차 1
    expect(after.find((t) => t.row === 7 && t.col === 17)!.letter).toBe('박');
  });
});
