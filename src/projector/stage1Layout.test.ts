import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { officialContent } from '../data/officialRoster';
import { createGameEngine, type GameEngine } from '../game/engine';
import { toPublicView } from '../game/publicView';
import { type PuzzleDefinition, STAGE1_ACTIVE_DEFINITION, withStage1Crossword } from '../game/stage1Crossword';
import type { GameContext } from '../game/types';
import type { PublicCrossword } from '../game/publicView';
import { SOMANG_EXPRESS_SCALE } from '../art/somangExpressV2';
import { STAGE1_ASSETS, STAGE1_ORIGINAL_PATH_BACKGROUND } from './stage1Assets';
import {
  boardRect, boardTiles, cellPixels, fitBoard, clueFontSize, detectSolveFeedback, feedbackBadgeRect, promptFont, type Rect, SIDE_MAX, splitSides,
  STAGE1_ARRIVAL, STAGE1_COMPLETE, STAGE1_TRAIN_RAIL_Y, STAGE1_V3, TILE_STATES, tileFrameX, TOWER_CHARACTER, towerCharacterClip, towerCharacterRect, TOWER_HEADER, TOWER_IMAGE, towerImageRect, towerSlots,
} from './stage1Layout';

const DEF_PATH = STAGE1_ACTIVE_DEFINITION; // 게임에 쓰는 승인된 21개 판 (콘텐츠 도구와 같은 상수)
const HAS_DEF = existsSync(DEF_PATH);

const inside = (a: Rect, b: Rect) => a.x >= b.x - 1e-9 && a.y >= b.y - 1e-9 && a.x + a.w <= b.x + b.w + 1e-9 && a.y + a.h <= b.y + b.h + 1e-9;
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const SCREEN: Rect = { x: 0, y: 0, w: 960, h: 540 };

describe('승인 시안 배치 (layout.json ÷ 2 = 게임 좌표 960 × 540)', () => {
  const MANIFEST = 'public/assets/stage1/approved-concept-v1/layout.json';
  const half = ([x, y, w, h]: number[]): Rect => ({ x: x! / 2, y: y! / 2, w: w! / 2, h: h! / 2 });
  it('활성 판 12 × 9: 판 자리(tileGrid 456 × 264) 안 가운데, 정사각형 칸 29 (1920에서 58px, 1366에서 41.3px, 1280에서 38.7px)', () => {
    expect(fitBoard(12, 9)).toEqual({ x: 306, y: 186.5, cell: 29 });
    expect(boardRect()).toEqual({ x: 306, y: 186.5, w: 348, h: 261 });
    expect(cellPixels(1920)).toBe(58);
    expect(cellPixels(1366)).toBeCloseTo(41.26, 2);
    expect(cellPixels(1280)).toBeCloseTo(38.67, 2);
    const b = boardRect(), a = STAGE1_V3.board;
    expect(b.x - a.x).toBeCloseTo(a.x + a.w - b.x - b.w, 9); // 가로 가운데
    expect(b.y - a.y).toBeCloseTo(a.y + a.h - b.y - b.h, 9); // 세로 가운데
    expect(fitBoard(19, 11).cell).toBe(24); // 예전 19 × 11 판도 그대로 들어간다 (자리 = tileGrid)
  });
  it('완료 화면 판도 자리 안 가운데 (12 × 9 → 칸 20 = 1920에서 40px)', () => {
    const b = fitBoard(12, 9, STAGE1_COMPLETE.board);
    expect(b.cell).toBe(20);
    expect(inside({ x: b.x, y: b.y, w: 12 * b.cell, h: 9 * b.cell }, STAGE1_COMPLETE.frameBacking)).toBe(true);
  });
  it.skipIf(!existsSync(MANIFEST))('그림 자리는 layout.json 그대로 (틀·탑·문제판·진행도·안내·그림자·도착·완료)', () => {
    const m = JSON.parse(readFileSync(MANIFEST, 'utf8'));
    const L = STAGE1_V3;
    expect(STAGE1_V3.board).toEqual(half(m.crossword.tileGrid));
    expect(L.boardOpening).toEqual(half(m.crossword.boardOpening));
    expect(L.frame).toEqual(half(m.crossword.frame.rect));
    expect(L.towerLeft).toEqual(half(m.crossword.towers[0].rect));
    expect(L.towerRight).toEqual(half(m.crossword.towers[1].rect));
    expect([L.teamLeft, L.teamRight]).toEqual(m.crossword.teamPlaques.map(half));
    expect(L.question).toEqual(half(m.crossword.question.rect));
    expect(L.progress).toEqual(half(m.crossword.progress.rect));
    expect(L.legend).toEqual(half(m.crossword.legend.rect));
    expect(L.stageTitle).toEqual(half(m.common.title.rect));
    expect([...L.contactShadows]).toEqual(m.crossword.contactShadows.map((c: { rect: number[] }) => half(c.rect)));
    const A = STAGE1_ARRIVAL;
    // 브리핑 판은 2026-11-11 결정으로 좌우만 화면 가운데 → 높이(y)·크기는 layout.json 그대로
    expect([A.mission.y, A.mission.w, A.mission.h]).toEqual([half(m.arrival.mission.rect).y, half(m.arrival.mission.rect).w, half(m.arrival.mission.rect).h]);
    // 열차는 2026-11-13 배율 승인: 로비와 같은 공통 배율 0.68 (1142.4 × 178.16). 그림자는 layout.json의 열차 대비 비율(700/742, 높이 24) 그대로
    expect(A.train.w * 2).toBeCloseTo(1680 * SOMANG_EXPRESS_SCALE, 9);
    expect(A.train.h * 2).toBeCloseTo(262 * SOMANG_EXPRESS_SCALE, 9);
    expect(A.trainShadow.w / A.train.w).toBeCloseTo(half(m.arrival.contactShadow.rect).w / half(m.arrival.train.rect).w, 9);
    expect(A.trainShadow.h).toBe(half(m.arrival.contactShadow.rect).h);
    // 봉인(덩굴·「봉인」 판)도 자리만 옮겼다 → 크기는 layout.json 그대로
    expect([A.vineLeft.w, A.vineLeft.h, A.vineRight.w, A.vineRight.h, A.seal.w, A.seal.h]).toEqual(
      [m.arrival.vines[0].rect, m.arrival.vines[1].rect, m.arrival.seal.rect].flatMap((r: number[]) => [r[2]! / 2, r[3]! / 2]));
    const C = STAGE1_COMPLETE;
    expect([C.frame, C.frameBacking, C.message, C.progress]).toEqual(
      [m.complete.frame.rect, m.complete.frameBacking, m.complete.message.rect, m.complete.progress.rect].map(half));
    expect(C.board).toEqual(half(m.complete.tileGrid));
  });
  it('탑 바닥과 석재 틀 바닥이 같은 높이 (1920 화면 1px 이내, y ≈ 976), 바닥 그림자가 그 아래에 걸친다', () => {
    const L = STAGE1_V3;
    const bottom = (r: Rect) => (r.y + r.h) * 2;
    const tl = towerImageRect(L.towerLeft);
    const tr = towerImageRect(L.towerRight);
    for (const t of [tl, tr]) expect(Math.abs(bottom(t) - bottom(L.frame))).toBeLessThanOrEqual(1);
    expect(bottom(L.frame)).toBeCloseTo(975, 0);
    for (const [shadow, base] of [[L.contactShadows[0], tl], [L.contactShadows[1], tr], [L.contactShadows[2], L.frame]] as const) {
      expect(shadow.y * 2).toBeLessThanOrEqual(bottom(base));
      expect((shadow.y + shadow.h) * 2).toBeGreaterThan(bottom(base));
    }
  });
  it('판 자리(tileGrid)는 틀의 뚫린 자리(판 바탕) 안 가장자리 2px, 판은 그 안 (판 바탕·칸은 틀 위에 그려 잘리지 않는다)', () => {
    const L = STAGE1_V3;
    expect(inside(L.board, L.boardOpening)).toBe(true);
    expect((L.board.x - L.boardOpening.x) * 2).toBe(2);
    expect((L.boardOpening.x + L.boardOpening.w - L.board.x - L.board.w) * 2).toBe(2);
    expect(inside(boardRect(), L.board)).toBe(true);
    expect(inside(boardRect(), L.frame)).toBe(true);
  });
  it('모든 영역이 화면 안, 글자 자리는 판 그림 안, 안내 판은 판 아래', () => {
    const L = STAGE1_V3;
    for (const r of [L.stageTitle, L.progress, L.question, L.towerLeft, L.towerRight, L.frame, L.legend, boardRect(), ...L.contactShadows]) expect(inside(r, SCREEN)).toBe(true);
    expect(L.legend.y).toBeGreaterThanOrEqual(boardRect().y + boardRect().h);
    expect(inside(L.progressBar, L.progress) && inside(L.progressText, L.progress)).toBe(true);
    for (const r of [L.clueRow, L.cluePrompt]) expect(inside(r, L.question)).toBe(true);
    // 보기 한 줄은 문제판 바로 밑(석재 틀 윗부분 위), 판 위쪽 — 문제판·판·탑·안내 판과 겹치지 않음
    const ch = { x: L.choices.x, y: L.choices.y, w: L.choices.w, h: L.choices.h };
    expect(ch.y).toBeGreaterThanOrEqual(L.question.y + L.question.h);
    expect(ch.y + ch.h).toBeLessThanOrEqual(boardRect().y);
    expect(overlaps(ch, L.legend)).toBe(false);
    expect(overlaps(ch, boardRect()) || overlaps(ch, towerImageRect(L.towerLeft)) || overlaps(ch, towerImageRect(L.towerRight))).toBe(false);
    expect(inside(STAGE1_ARRIVAL.missionText, STAGE1_ARRIVAL.mission)).toBe(true);
  });
  it('도착 (2026-11-11): 열차는 숲길 입구 가운데 돌 아치 바로 앞에 멈추고, 봉인은 그 열차 가운데에 덩굴 두 쪽이 붙어 있다', () => {
    const A = STAGE1_ARRIVAL;
    // 아치 안쪽 통로 (forest-path.png 실측: 왼쪽 기둥 안쪽 x ≈ 770, 오른쪽 기둥 안쪽 x ≈ 1150 → 가운데 960, 숲길 바닥 y ≈ 940)
    const ARCH_CX = 960 / 2;
    const ARCH = { x: 770 / 2, y: 470 / 2, w: 380 / 2, h: 470 / 2 };
    expect(Math.abs(A.train.x + A.train.w / 2 - ARCH_CX)).toBeLessThanOrEqual(1);
    expect((A.trainShadow.x - A.train.x) / A.train.w).toBeCloseTo((38 - 28) / 742, 9); // layout.json에서 열차와 맞춘 간격 비율 그대로
    expect(A.trainShadow.y * 2).toBeCloseTo(STAGE1_TRAIN_RAIL_Y - 14, 9); // 바퀴 줄 14px 위에서 시작 (예전 974 → 960과 같은 간격)
    expect(Math.abs(A.seal.x + A.seal.w / 2 - ARCH_CX)).toBeLessThanOrEqual(1);
    for (const r of [A.train, A.vineLeft, A.vineRight, A.seal]) expect(overlaps(r, ARCH)).toBe(true); // 숲길 입구를 막아 선다
    expect(overlaps(A.train, A.mission)).toBe(false); // 브리핑 판과 겹치지 않음
    const trainCx = A.train.x + A.train.w / 2;
    const trainCy = A.train.y + A.train.h / 2;
    expect(A.vineLeft.x + A.vineLeft.w).toBe(A.vineRight.x); // 두 쪽이 맞닿음
    expect(Math.abs(A.vineRight.x - trainCx)).toBeLessThanOrEqual(1);
    expect(Math.abs(A.seal.x + A.seal.w / 2 - trainCx)).toBeLessThanOrEqual(1);
    expect(Math.abs(A.seal.y + A.seal.h / 2 - trainCy)).toBeLessThanOrEqual(1);
    // 덩굴 그림 맨 아래 가로대(그림 안 y 289–310)가 열차 그림자 아래로 떠 보이지 않게: 덩굴 아래끝 ≤ 그림자 아래끝
    expect(A.vineLeft.y + A.vineLeft.h).toBeLessThanOrEqual(A.trainShadow.y + A.trainShadow.h);
    expect(A.vineRight.y + A.vineRight.h).toBeLessThanOrEqual(A.trainShadow.y + A.trainShadow.h);
    // 완료 화면: 완료 열차 가운데에 맞춘 같은 덩굴이 열리며 사라진다
    // 브리핑 판: 좌우만 화면(960) 가운데, 높이는 승인 배치 그대로(1920 y 130), 열차·봉인과 겹치지 않음, 글자 영역은 판 안
    expect(Math.abs(A.mission.x + A.mission.w / 2 - 480)).toBeLessThanOrEqual(1);
    expect(A.mission.y).toBe(130 / 2);
    for (const r of [A.train, A.seal]) expect(overlaps(A.mission, r)).toBe(false);
    expect(inside(A.missionText, A.mission)).toBe(true);
    const C = STAGE1_COMPLETE;
    // 완료 연출 열차는 도착(봉인된) 열차와 같은 자리·크기에서 덩굴이 열리고 출발한다
    expect([C.train, C.trainShadow, C.vineLeft, C.vineRight]).toEqual([A.train, A.trainShadow, A.vineLeft, A.vineRight]);
    for (const r of [C.frame, C.message]) expect(overlaps(C.train, r)).toBe(false);
    expect(Math.abs(C.vineRight.x - (C.train.x + C.train.w / 2))).toBeLessThanOrEqual(1);
    expect([C.vineLeft.w, C.vineLeft.h]).toEqual([A.vineLeft.w, A.vineLeft.h]);
    expect(C.vineLeft.y + C.vineLeft.h).toBeLessThanOrEqual(C.trainShadow.y + C.trainShadow.h);
    expect(inside(STAGE1_COMPLETE.messageText, STAGE1_COMPLETE.message)).toBe(true);
    expect(inside(STAGE1_COMPLETE.board, STAGE1_COMPLETE.frameBacking)).toBe(true);
  });
  it('겹치면 안 되는 영역: 탑 ↔ 문제판·판·틀·안내, 문제판 ↔ 판, 제목 ↔ 진행도', () => {
    const L = STAGE1_V3;
    for (const t of [towerImageRect(L.towerLeft), towerImageRect(L.towerRight)]) {
      for (const r of [L.question, boardRect(), L.frame, L.legend]) expect(overlaps(t, r)).toBe(false);
    }
    expect(overlaps(L.question, boardRect())).toBe(false);
    expect(overlaps(L.stageTitle, L.progress)).toBe(false);
  });
  it('문제 문장 (보기 있음): 짧으면 한 줄 11–14, 승인 문장 길이(약 50자)는 두 줄 8.5–10.5 (두 줄이 첫 줄 높이 24 안)', () => {
    const w = STAGE1_V3.clueRow.w - 74;
    expect(promptFont('하나님께서 야곱에게 새로 주신 이름은?', w, true)).toEqual({ size: 14, lines: 1 });
    const long = promptFont('하나님께 악인의 형통함과 불의에 관해 질문하고, 의인이 믿음으로 살 것을 전한 선지자는?', w, true);
    expect(long.lines).toBe(2);
    expect(long.size).toBeGreaterThanOrEqual(8.5);
    expect(long.size).toBeLessThanOrEqual(10.5);
    expect(long.size * 1.08 * 2).toBeLessThanOrEqual(STAGE1_V3.clueRow.h);
    expect(promptFont('가'.repeat(200), w, true)).toEqual({ size: 8.5, lines: 2 });
    expect(promptFont('짧은 문제', STAGE1_V3.cluePrompt.w, false)).toEqual({ size: 22, lines: 1 });
    // 문제판 = 문제 문장만: 승인 문장 길이(약 50자)도 두 줄 16 이상(1920에서 32px), 두 줄이 문장 칸 높이 안
    const big = promptFont('하나님께 악인의 형통함과 불의에 관해 질문하고, 의인이 믿음으로 살 것을 전한 선지자는?', STAGE1_V3.cluePrompt.w, false);
    expect(big.size).toBeGreaterThanOrEqual(16);
    expect(big.size * 1.08 * big.lines).toBeLessThanOrEqual(STAGE1_V3.cluePrompt.h);
  });
  it('기존 문제 글자 크기 계산(clueFontSize)은 그대로', () => {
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

describe('직사각형 판: 칸 상태 (v3 우선순위)', () => {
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
  it('실제 판: 12 × 9 = 108칸 (활성 52 · 비활성 56), 처음엔 글자 없음, 하박국 선택 시 3칸 선택', () => {
    const c = content();
    const e = playing(c);
    const v = toPublicView(e.state, c);
    const tiles = boardTiles(v.crossword!, null);
    expect(tiles).toHaveLength(108);
    expect(tiles.filter((t) => t.active)).toHaveLength(52);
    expect(tiles.filter((t) => !t.active)).toHaveLength(56);
    expect(tiles.some((t) => t.letter)).toBe(false);
    e.dispatch({ type: 'SELECT_QUESTION', questionId: 's1-B06' });
    const sel = boardTiles(toPublicView(e.state, c).crossword!, 's1-B06');
    const b06 = def.placements.find((p) => p.id === 'B06')!; // 하박국 (좌표는 활성 정의에서)
    const b06Cells = [0, 1, 2].map((k) => (b06.direction === 'across' ? `${b06.start.row},${b06.start.col + k}` : `${b06.start.row + k},${b06.start.col}`));
    expect(sel.filter((t) => t.state === 'selected').map((t) => `${t.row},${t.col}`)).toEqual(b06Cells);
    // 박재윤을 먼저 풀면 하박국의 「박」은 교차 공개
    e.dispatch({ type: 'SOLVE_CLUE', questionId: 's1-B06', participantId: null });
    e.dispatch({ type: 'SELECT_QUESTION', questionId: 's1-P12' });
    e.dispatch({ type: 'SOLVE_CLUE', questionId: 's1-P12', participantId: null });
    const after = boardTiles(toPublicView(e.state, c).crossword!, null);
    expect(after.filter((t) => t.state === 'solved').length).toBe(5); // 3 + 3 − 교차 1
    const bak = def.intersections.find((i) => i.answerIds.join() === 'B06,P12')!;
    expect(after.find((t) => t.row === bak.row && t.col === bak.col)!.letter).toBe('박');
  });
});

describe('레일 배경 (2026-11-12 승인 railwayRevision)', () => {
  const MANIFEST = 'public/assets/stage1/approved-concept-v1/layout.json';
  it('도착·완료는 레일이 그려진 숲길 배경, 십자말 진행은 기존 crossword-forest 배경, 원래 숲길 그림도 남겨 둠', () => {
    expect(STAGE1_ASSETS.pathBackground).toBe('/assets/stage1/approved-concept-v1/stage1-forest-background-with-railway.png');
    expect(STAGE1_ASSETS.background).toBe('/assets/stage1/approved-concept-v1/crossword-forest.png');
    expect(STAGE1_ORIGINAL_PATH_BACKGROUND).toBe('/assets/stage1/approved-concept-v1/forest-path.png');
  });
  it.skipIf(!existsSync(MANIFEST))('layout.json railwayRevision과 같은 배경·정차 자리', () => {
    const r = JSON.parse(readFileSync(MANIFEST, 'utf8')).railwayRevision;
    expect(STAGE1_ASSETS.pathBackground).toBe(r.background.url);
    const t = STAGE1_ARRIVAL.train;
    // 2026-11-13 배율 승인: 공통 배율 0.68, 화면 가로 가운데 (예전 정차 가운데 x = trainStop 가운데와 같음)
    expect(t.x * 2 + t.w).toBeCloseTo(r.trainStop[0] + r.trainStop[2] / 2, 9);
  });
  it('바퀴(소망호 v2 그림 262행 중 261행)가 앞쪽 레일 윗면 y 1005에 닿는다 (배경 실측: 뒤쪽 레일 973–974, 앞쪽 1004–1006) — 도착·완료 모두', () => {
    expect(STAGE1_TRAIN_RAIL_Y).toBe(1005);
    for (const t of [STAGE1_ARRIVAL.train, STAGE1_COMPLETE.train]) {
      const wheelBottom1920 = t.y * 2 + (261 / 262) * t.h * 2;
      expect(Math.abs(wheelBottom1920 - 1005)).toBeLessThanOrEqual(0.5);
    }
  });
});
