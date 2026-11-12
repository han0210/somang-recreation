import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PublicFinalRoom } from '../game/finalRoom';
import { room3PreviewEngine, room3PreviewView, ROOM3_PREVIEW_STEPS } from '../dev/room3PreviewState';
import { ROOM3_ASSETS } from './room3Assets';
import {
  barText, blocksHeight, cellCenter, circuitHeading, estimateLines, fitFontSize, junctions, keyBox, KEYPAD, nodeBox, nodeSkin, ROOM3_ART, routeSegments, slotBox,
} from './room3Layout';

const at = (label: string): PublicFinalRoom => {
  const step = ROOM3_PREVIEW_STEPS.find((s) => s.label === label)!;
  return room3PreviewView(room3PreviewEngine(step.commands, 0, step.waiting).engine).escape!.finalRoom!;
};

/** PNG 크기 (IHDR) */
const pngSize = (url: string) => { const buf = readFileSync(`public${url}`); return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }; };

describe('ROOM 3 v4 배치 (1920 × 1080 기준)', () => {
  it('승인 그림 자리 = HANDOFF 표, 그림 파일 크기와 같다', () => {
    expect(ROOM3_ART).toEqual({
      background: { x: 0, y: 0, w: 1920, h: 1080 }, title: { x: 480, y: 35, w: 960, h: 115 }, matrixPanel: { x: 126, y: 176, w: 965, h: 775 },
      lattice: { x: 303, y: 283, w: 552, h: 523 }, briefing: { x: 1120, y: 176, w: 674, h: 775 },
    });
    if (!existsSync(`public${ROOM3_ASSETS.background}`)) return;
    expect(pngSize(ROOM3_ASSETS.background)).toEqual({ w: 1920, h: 1080 });
    expect(pngSize(ROOM3_ASSETS.title)).toEqual({ w: 960, h: 115 });
    expect(pngSize(ROOM3_ASSETS.matrixPanel)).toEqual({ w: 965, h: 775 });
    expect(pngSize(ROOM3_ASSETS.lattice)).toEqual({ w: 552, h: 523 });
    expect(pngSize(ROOM3_ASSETS.briefing)).toEqual({ w: 674, h: 775 });
    for (const u of Object.values(ROOM3_ASSETS.nodes).flatMap((x) => Object.values(x))) expect(pngSize(u)).toEqual({ w: 68, h: 68 });
    for (const u of Object.values(ROOM3_ASSETS.slot)) expect(pngSize(u)).toEqual({ w: 111, h: 54 });
    for (const u of Object.values(ROOM3_ASSETS.key)) expect(pngSize(u)).toEqual({ w: 159, h: 41 });
  });
  it('칸 가운데 365 + 107 × 열, 336 + 107 × 행 · 노드 68 × 68 가운데 맞춤 · 격자 그림 안', () => {
    expect(cellCenter([0, 0])).toEqual({ x: 365, y: 336 });
    expect(cellCenter([4, 4])).toEqual({ x: 793, y: 764 });
    expect(nodeBox([2, 1])).toEqual({ x: 472 - 34, y: 550 - 34, w: 68, h: 68 });
    const L = ROOM3_ART.lattice;
    for (const cell of [[0, 0], [4, 4]] as const) {
      const n = nodeBox(cell);
      expect(n.x).toBeGreaterThanOrEqual(L.x); expect(n.y).toBeGreaterThanOrEqual(L.y);
      expect(n.x + n.w).toBeLessThanOrEqual(L.x + L.w); expect(n.y + n.h).toBeLessThanOrEqual(L.y + L.h);
    }
  });
  it('네 자리 칸 (1208 + 126 i, 556) · 키 (1208 + 171 열, 628 + 49 행), 모두 브리핑 판 안, 겹치지 않음', () => {
    expect([0, 1, 2, 3].map((i) => slotBox(i).x)).toEqual([1208, 1334, 1460, 1586]);
    expect(slotBox(0).y).toBe(556);
    expect(keyBox(2, 3)).toEqual({ x: 1550, y: 775, w: 159, h: 41 });
    expect(KEYPAD.map((k) => k.key)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'confirm']);
    const B = ROOM3_ART.briefing;
    for (const box of [...[0, 1, 2, 3].map(slotBox), ...KEYPAD.map((k) => keyBox(k.col, k.row))]) {
      expect(box.x).toBeGreaterThan(B.x); expect(box.x + box.w).toBeLessThan(B.x + B.w);
      expect(box.y).toBeGreaterThan(B.y); expect(box.y + box.h).toBeLessThan(B.y + B.h);
    }
    expect(slotBox(0).y + 54).toBeLessThan(keyBox(0, 0).y);
  });
});

describe('ROOM 3 v4 상태 → 그림 (대기 · 진행 · 복구)', () => {
  it('대기: 모든 노드 idle, 막대 모두 잠김, 밝은 길·이음점 없음', () => {
    const v = at('대기 (시작 전)');
    expect(v.phase).toBe('waiting');
    expect(v.circuits.map((c) => nodeSkin(v.phase, c))).toEqual(['idle', 'idle']);
    expect(v.circuits.map((c) => barText(v, c))).toEqual([{ count: '0 / 4 잠김', state: 'locked' }, { count: '0 / 4 잠김', state: 'locked' }]);
    expect(junctions(v).filter((j) => j.lit)).toEqual([]);
  });
  it('진행(A): A lit · B idle, 「인증 대기」, 오답 뒤 「인증 실패」(진행 그대로)', () => {
    const v = at('처음');
    expect(v.phase).toBe('active');
    expect(v.circuits.map((c) => nodeSkin(v.phase, c))).toEqual(['lit', 'idle']);
    expect(barText(v, v.circuits[0]!)).toEqual({ count: '0 / 4 인증 대기', state: 'wait' });
    const w = at('A 오답');
    expect(barText(w, w.circuits[0]!)).toEqual({ count: '0 / 4 인증 실패', state: 'fail' });
  });
  it('A 복구 뒤: A 「4 / 4 복구」, B 인증 대기, A 구간 이음점만 흰색', () => {
    const v = at('A 복구 · B 활성');
    expect(v.circuits.map((c) => barText(v, c).count)).toEqual(['4 / 4 복구', '0 / 4 인증 대기']);
    expect(junctions(v).filter((j) => j.lit).map((j) => j.cell)).toEqual([[0, 2], [1, 2]]);
  });
  it('완료: 모두 lit, 두 구간 모두 밝음 (시안 v4 완료: 흰 이음점 3개), 길은 입력에서 출력까지 이어짐', () => {
    const v = at('완료 · 초대장');
    expect(v.phase).toBe('restored');
    expect(v.circuits.map((c) => nodeSkin(v.phase, c))).toEqual(['lit', 'lit']);
    expect(junctions(v).filter((j) => j.lit).map((j) => j.cell)).toEqual([[0, 2], [1, 2], [3, 2]]);
    const segs = routeSegments(v);
    expect(segs[0]!.cells[0]).toEqual(v.grid.input);
    expect(segs[1]!.cells.at(-1)).toEqual(v.grid.output);
    expect(segs[0]!.cells.at(-1)).toEqual(segs[1]!.cells[0]);
  });
});

describe('긴 한글 문장 맞추기', () => {
  it('줄 수 어림: 짧은 문장 1줄, 긴 문장은 여러 줄, 글자가 클수록 줄이 늘어남', () => {
    expect(estimateLines('넷째 숫자는 3입니다.', 26, 600)).toBe(1);
    const long = '두 개의 2진수를 10진수로 변환한 뒤, 순서대로 연결하여 네 자리 목적지 코드를 완성하세요.';
    expect(estimateLines(long, 26, 600)).toBeGreaterThanOrEqual(2);
    expect(estimateLines(long, 18, 600)).toBeLessThanOrEqual(estimateLines(long, 26, 600));
  });
  it('상자에 들어가는 가장 큰 크기를 고르고, 고른 크기의 높이는 상자 안', () => {
    const box = { w: 604, h: 236 };
    const five = ['코드는 숫자 1, 2, 3만 사용합니다.', '첫째 숫자와 셋째 숫자는 같습니다.', '둘째 숫자는 첫째 숫자보다 1 큽니다.', '넷째 숫자는 3입니다.', '네 숫자를 모두 더하면 7입니다.'].map((text) => ({ text }));
    const fs = fitFontSize(five, box);
    expect(fs).toBeGreaterThanOrEqual(24);
    expect(blocksHeight(five, fs, box.w)).toBeLessThanOrEqual(box.h);
    const heavy = [...five, { text: '첫째 숫자를 □라고 하면 둘째는 □+1, 셋째는 □, 넷째는 3입니다. 네 숫자를 더하는 식을 세워 보세요.' }, { text: '첫째 숫자는 1입니다. 나머지 조건으로 둘째와 셋째 숫자를 채워 보세요.' }];
    expect(fitFontSize(heavy, box)).toBeLessThan(fs);
  });
  it('회로 제목: 「보안 회로 A — 잠긴 제어 장치」 → 「회로 A · 잠긴 제어 장치」, 접두어 없는 제목은 그대로', () => {
    expect(circuitHeading({ label: 'A', title: '보안 회로 A — 잠긴 제어 장치' })).toBe('회로 A · 잠긴 제어 장치');
    expect(circuitHeading({ label: 'B', title: '최종 목적지 설정' })).toBe('회로 B · 최종 목적지 설정');
  });
});
