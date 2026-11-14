/**
 * 승인 캐릭터 걷기 시트 (파일럿: 김하선, 2026-11-10).
 * 프레임 고르기·방향 기억·좌우 반전·불러오기 실패 대비는 순수 함수로 결정적으로 검사한다.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WALKER_FRAMES } from '../art/chibiWalker';
import { decodePng } from './pngDecode.testutil';
import {
  analyzeWalkSheet, characterRenderMode, drawWalkFrame, isSafeWalkSpritePath, resolveFacing, WALK_FRAME_COUNT,
  WALK_FRAME_MS, walkFrameIndex, walkSpriteFor, walkUnitScale, type WalkDrawContext,
} from './walkSprites';

const SHEET = '/assets/characters/test/kim-ha-seon-walk-v02-128x128x6.png';
const PROJECT = 'design-references/characters/animations/kim-ha-seon/kim-ha-seon-walk-v02-128x128x6.png';

/** frameW×frameH 프레임 n개 시트. paint(frame,x,y)→alpha */
function sheet(n: number, fw: number, fh: number, paint: (f: number, x: number, y: number) => number) {
  const w = n * fw;
  const rgba = new Uint8ClampedArray(w * fh * 4);
  for (let f = 0; f < n; f++) for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) rgba[(y * w + f * fw + x) * 4 + 3] = paint(f, x, y);
  return { rgba, width: w, height: fh };
}

describe('isSafeWalkSpritePath', () => {
  it('public/assets/characters 아래 PNG만 허용', () => {
    expect(isSafeWalkSpritePath(SHEET)).toBe(true);
    for (const bad of ['https://evil.example/w.png', '//evil.example/w.png', '/assets/characters/../w.png', '/assets/lobby/w.png', 'assets/characters/w.png', '/assets/characters/w.gif', '/assets/characters/w.png?x=1', 7, undefined, null]) {
      expect(isSafeWalkSpritePath(bad)).toBe(false);
    }
  });
});

describe('analyzeWalkSheet', () => {
  it('384×64 시트 = 64×64 프레임 6개, 머리 위 줄은 모든 프레임의 최소, 발 줄은 최대', () => {
    const s = sheet(6, 64, 64, (f, _x, y) => (y >= 6 + (f === 2 ? 1 : 0) && y <= 62 ? 255 : 0));
    expect(analyzeWalkSheet(s.rgba, s.width, s.height)).toEqual({
      frameWidth: 64, frameHeight: 64, frameCount: 6, topRow: 6, footRow: 62, frameFootRows: [62, 62, 62, 62, 62, 62],
    });
  });
  it('프레임 수가 6이 아니면(가로가 세로의 6배가 아니면) 거부', () => {
    const s = sheet(4, 64, 64, () => 255);
    expect(() => analyzeWalkSheet(s.rgba, s.width, s.height)).toThrow();
  });
  it('발 기준선이 프레임마다 1픽셀 넘게 다르면 거부 (미끄러짐·떠 보임 방지)', () => {
    const s = sheet(6, 64, 64, (f, _x, y) => (y >= 6 && y <= (f === 3 ? 60 : 62) ? 255 : 0));
    expect(() => analyzeWalkSheet(s.rgba, s.width, s.height)).toThrow(/기준선/);
  });
  it('비어 있는 프레임이 있으면 거부', () => {
    const s = sheet(6, 64, 64, (f) => (f === 5 ? 0 : 255));
    expect(() => analyzeWalkSheet(s.rgba, s.width, s.height)).toThrow();
  });
});

describe('walkUnitScale (128 기준)', () => {
  it('128 프레임은 기본 배율(2)에서 1배, 64 프레임은 2배 → 화면 크기는 같다', () => {
    expect(walkUnitScale(128, 2)).toBe(1);
    expect(walkUnitScale(64, 2)).toBe(2);
    expect(128 * walkUnitScale(128, 2)).toBe(64 * walkUnitScale(64, 2));
  });
});

describe('walkFrameIndex (기존 chibiWalker와 같은 6프레임 구조)', () => {
  it('구조가 기존 걷는 캐릭터와 같다', () => {
    expect(WALK_FRAME_COUNT).toBe(WALKER_FRAMES);
    expect(WALK_FRAME_MS).toBe(120);
  });
  it('움직이는 동안 2→3→4→5를 120ms마다 반복', () => {
    expect([0, 120, 240, 360, 480].map((t) => walkFrameIndex(true, t, 0))).toEqual([2, 3, 4, 5, 2]);
  });
  it('멈추면 0(대기), 가끔 1(눈 깜빡임)', () => {
    const frames = new Set<number>();
    for (let t = 0; t < 9000; t += 20) frames.add(walkFrameIndex(false, t, 3));
    expect([...frames].sort()).toEqual([0, 1]);
    expect(walkFrameIndex(false, 1000, 0)).toBe(0);
    expect(walkFrameIndex(false, 4210, 0)).toBe(1);
  });
});

describe('resolveFacing (마지막 방향 기억)', () => {
  it('오른쪽 이동 → 오른쪽, 왼쪽 이동 → 왼쪽', () => {
    expect(resolveFacing(undefined, 1)).toBe(1);
    expect(resolveFacing(1, -1)).toBe(-1);
  });
  it('멈추면 마지막으로 움직인 방향을 그대로 본다', () => {
    let f = resolveFacing(undefined, 1);
    f = resolveFacing(f, 0);
    expect(f).toBe(1);
    f = resolveFacing(f, -1);
    f = resolveFacing(f, 0);
    f = resolveFacing(f, 0);
    expect(f).toBe(-1);
  });
  it('한 번도 움직이지 않았으면 시트 기준 방향(오른쪽)', () => {
    expect(resolveFacing(undefined, 0)).toBe(1);
  });
});

/** 그리기 호출 기록용 가짜 컨텍스트 */
function recorder() {
  const calls: Array<{ op: string; args: number[]; smoothing: boolean }> = [];
  const ctx: WalkDrawContext & { calls: typeof calls } = {
    calls,
    imageSmoothingEnabled: true,
    globalAlpha: 1,
    save() { calls.push({ op: 'save', args: [], smoothing: this.imageSmoothingEnabled }); },
    restore() { calls.push({ op: 'restore', args: [], smoothing: this.imageSmoothingEnabled }); },
    setTransform(...a: number[]) { calls.push({ op: 'setTransform', args: a, smoothing: this.imageSmoothingEnabled }); },
    translate(...a: number[]) { calls.push({ op: 'translate', args: a, smoothing: this.imageSmoothingEnabled }); },
    scale(...a: number[]) { calls.push({ op: 'scale', args: a, smoothing: this.imageSmoothingEnabled }); },
    drawImage(_img: unknown, ...a: number[]) { calls.push({ op: 'drawImage', args: a, smoothing: this.imageSmoothingEnabled }); },
  };
  return ctx;
}
const SPRITE = { image: {} as CanvasImageSource, frameWidth: 64, frameHeight: 64, frameCount: 6, topRow: 6, footRow: 62, frameFootRows: [62, 62, 62, 62, 62, 62] };

describe('drawWalkFrame (좌우 반전은 실행 중 Canvas scale(-1, 1)만)', () => {
  it('오른쪽: 시트 프레임 그대로 (반전 없음), 정수배·발 기준선 맞춤', () => {
    const ctx = recorder();
    drawWalkFrame(ctx, SPRITE, 3, 1, { cx: 500, baseline: 900, n: 3, alpha: 1 });
    const draw = ctx.calls.find((c) => c.op === 'drawImage')!;
    expect(draw.args).toEqual([3 * 64, 0, 64, 64, 500 - 96, 900 - 63 * 3, 192, 192]);
    expect(ctx.calls.some((c) => c.op === 'scale')).toBe(false);
  });
  it('왼쪽: 같은 프레임(같은 원본 영역)을 가로로만 뒤집는다', () => {
    const right = recorder();
    const left = recorder();
    drawWalkFrame(right, SPRITE, 4, 1, { cx: 500, baseline: 900, n: 2, alpha: 1 });
    drawWalkFrame(left, SPRITE, 4, -1, { cx: 500, baseline: 900, n: 2, alpha: 1 });
    const r = right.calls.find((c) => c.op === 'drawImage')!.args;
    const l = left.calls.find((c) => c.op === 'drawImage')!.args;
    expect(l.slice(0, 4)).toEqual(r.slice(0, 4)); // 같은 프레임
    expect(left.calls.filter((c) => c.op === 'scale').map((c) => c.args)).toEqual([[-1, 1]]);
    expect(left.calls.find((c) => c.op === 'translate')!.args).toEqual([500, 0]);
    expect(l[4]).toBe(-64); // 가운데 기준으로 대칭 → 발 위치·이름표 x 그대로
    expect(l[5]).toBe(r[5]); // 세로 위치 같음
  });
  it('그릴 때 이미지 보간(smoothing)은 항상 꺼져 있다', () => {
    for (const facing of [1, -1] as const) {
      const ctx = recorder();
      drawWalkFrame(ctx, SPRITE, 2, facing, { cx: 10, baseline: 100, n: 1, alpha: 0.5 });
      expect(ctx.calls.find((c) => c.op === 'drawImage')!.smoothing).toBe(false);
    }
  });
});

describe('characterRenderMode (불러오기 실패 대비 순서)', () => {
  it('걷기 시트 → Idle PNG → 기존 캐릭터', () => {
    expect(characterRenderMode(true, true)).toBe('walk');
    expect(characterRenderMode(false, true)).toBe('idle');
    expect(characterRenderMode(false, false)).toBe('chibi');
  });
  it('허용되지 않은 경로·브라우저가 아닌 환경(불러오기 불가)에서는 null → 다음 순서로', () => {
    expect(walkSpriteFor('https://evil.example/w.png')).toBeNull();
    expect(walkSpriteFor(undefined)).toBeNull();
    expect(walkSpriteFor(SHEET)).toBeNull();
  });
});

const PILOT_SHEETS = [
  { name: '김하선 walk v02', sheet: SHEET, project: PROJECT },
  { name: '이혜진 walk v01', sheet: '/assets/characters/test/lee-hye-jin-walk-v01-128x128x6.png', project: 'design-references/characters/animations/lee-hye-jin/lee-hye-jin-walk-v01-128x128x6.png' },
  { name: '이혜진 walk v02 (새 승인본)', sheet: '/assets/characters/test/lee-hye-jin-walk-v02-128x128x6.png', project: 'design-references/characters/animations/lee-hye-jin/lee-hye-jin-walk-v02-128x128x6.png' },
  // v03: 문워크 수정 + 면적평균 64색(cast-b128-p64-avg-v2). forwardStep: 지나가는 자세의 든 발이 앞으로 가는지 검사
  { name: '김하선 walk v04 (64색 면적평균)', sheet: '/assets/characters/test/kim-ha-seon-walk-v04-128x128x6.png', project: 'design-references/characters/animations/kim-ha-seon/kim-ha-seon-walk-v04-128x128x6.png', maxColors: 64, forwardStep: true },
  // 유영훈 v01: 승인 그림의 눈이 이미 웃는 감은 눈(∩)이라 깜빡임 프레임이 대기와 같다 (blinkSame)
  { name: '유영훈 walk v01 (64색 면적평균)', sheet: '/assets/characters/test/yoo-young-hoon-walk-v01-128x128x6.png', project: 'design-references/characters/animations/yoo-young-hoon/yoo-young-hoon-walk-v01-128x128x6.png', maxColors: 64, forwardStep: true, blinkSame: true },
  { name: '김의종 walk v01 (64색 면적평균)', sheet: '/assets/characters/test/kim-ui-jong-walk-v01-128x128x6.png', project: 'design-references/characters/animations/kim-ui-jong/kim-ui-jong-walk-v01-128x128x6.png', maxColors: 64, forwardStep: true },
  { name: '유영훈 walk v02 (발 정렬)', sheet: '/assets/characters/test/yoo-young-hoon-walk-v02-128x128x6.png', project: 'design-references/characters/animations/yoo-young-hoon/yoo-young-hoon-walk-v02-128x128x6.png', maxColors: 64, forwardStep: true, blinkSame: true },
  { name: '김의종 walk v02 (발 정렬)', sheet: '/assets/characters/test/kim-ui-jong-walk-v02-128x128x6.png', project: 'design-references/characters/animations/kim-ui-jong/kim-ui-jong-walk-v02-128x128x6.png', maxColors: 64, forwardStep: true },
  { name: '박예은 walk v01 (64색 면적평균)', sheet: '/assets/characters/test/park-ye-eun-walk-v01-128x128x6.png', project: 'design-references/characters/animations/park-ye-eun/park-ye-eun-walk-v01-128x128x6.png', maxColors: 64, forwardStep: true },
  { name: '이혜진 walk v03 (64색·문워크 수정)', sheet: '/assets/characters/test/lee-hye-jin-walk-v03-128x128x6.png', project: 'design-references/characters/animations/lee-hye-jin/lee-hye-jin-walk-v03-128x128x6.png', maxColors: 64, forwardStep: true },
  { name: '이혜진 walk v04 (핑크 트위드)', sheet: '/assets/characters/test/lee-hye-jin-walk-v04-128x128x6.png', project: 'design-references/characters/animations/lee-hye-jin/lee-hye-jin-walk-v04-128x128x6.png', maxColors: 64, forwardStep: true },
  // 2026-11-13 남은 승인 캐릭터 9명 (공통 생성기 scripts/pipeline/walk_sheet.py, cast-b128-p64-avg-v2)
  { name: '반예선 walk v01 (64색 면적평균)', sheet: '/assets/characters/test/ban-ye-seon-walk-v01-128x128x6.png', project: 'design-references/characters/animations/ban-ye-seon/ban-ye-seon-walk-v01-128x128x6.png', maxColors: 64, forwardStep: true },
  { name: '노태열 walk v01 (64색 면적평균)', sheet: '/assets/characters/test/noh-tae-yeol-walk-v01-128x128x6.png', project: 'design-references/characters/animations/noh-tae-yeol/noh-tae-yeol-walk-v01-128x128x6.png', maxColors: 64, forwardStep: true },
  { name: '노태열 walk v02 (발 정렬)', sheet: '/assets/characters/test/noh-tae-yeol-walk-v02-128x128x6.png', project: 'design-references/characters/animations/noh-tae-yeol/noh-tae-yeol-walk-v02-128x128x6.png', maxColors: 64, forwardStep: true },
  { name: '백창대 walk v01 (64색 면적평균)', sheet: '/assets/characters/test/baek-chang-dae-walk-v01-128x128x6.png', project: 'design-references/characters/animations/baek-chang-dae/baek-chang-dae-walk-v01-128x128x6.png', maxColors: 64, forwardStep: true },
  { name: '백창대 walk v02 (발 정렬)', sheet: '/assets/characters/test/baek-chang-dae-walk-v02-128x128x6.png', project: 'design-references/characters/animations/baek-chang-dae/baek-chang-dae-walk-v02-128x128x6.png', maxColors: 64, forwardStep: true },
  { name: '안우리 walk v01 (64색 면적평균)', sheet: '/assets/characters/test/ahn-woo-ri-walk-v01-128x128x6.png', project: 'design-references/characters/animations/ahn-woo-ri/ahn-woo-ri-walk-v01-128x128x6.png', maxColors: 64, forwardStep: true },
  // 안우리 v02: 검정 오픈 가디건 승인본(approved/안우리-v01.png, 2026-11-14) 기준 — 2026-11-14 사용자 승인
  { name: '안우리 walk v02 (검정 가디건)', sheet: '/assets/characters/test/ahn-woo-ri-walk-v02-128x128x6.png', project: 'design-references/characters/animations/ahn-woo-ri/ahn-woo-ri-walk-v02-128x128x6.png', maxColors: 64, forwardStep: true },
  { name: '이차영 walk v01 (64색 면적평균)', sheet: '/assets/characters/test/lee-cha-young-walk-v01-128x128x6.png', project: 'design-references/characters/animations/lee-cha-young/lee-cha-young-walk-v01-128x128x6.png', maxColors: 64, forwardStep: true },
  // 이차영 v02: 발끝 방향 수정 승인본(approved/이차영-v03.png, 2026-11-13) 기준
  { name: '이차영 walk v02 (발끝 방향 수정본)', sheet: '/assets/characters/test/lee-cha-young-walk-v02-128x128x6.png', project: 'design-references/characters/animations/lee-cha-young/lee-cha-young-walk-v02-128x128x6.png', maxColors: 64, forwardStep: true },
  { name: '정병관 walk v01 (64색 면적평균)', sheet: '/assets/characters/test/jung-byung-kwan-walk-v01-128x128x6.png', project: 'design-references/characters/animations/jung-byung-kwan/jung-byung-kwan-walk-v01-128x128x6.png', maxColors: 64, forwardStep: true },
  { name: '정병관 walk v02 (발 정렬)', sheet: '/assets/characters/test/jung-byung-kwan-walk-v02-128x128x6.png', project: 'design-references/characters/animations/jung-byung-kwan/jung-byung-kwan-walk-v02-128x128x6.png', maxColors: 64, forwardStep: true },
  { name: '정의찬 walk v01 (64색 면적평균)', sheet: '/assets/characters/test/jung-eui-chan-walk-v01-128x128x6.png', project: 'design-references/characters/animations/jung-eui-chan/jung-eui-chan-walk-v01-128x128x6.png', maxColors: 64, forwardStep: true },
  { name: '정의찬 walk v02 (발 정렬)', sheet: '/assets/characters/test/jung-eui-chan-walk-v02-128x128x6.png', project: 'design-references/characters/animations/jung-eui-chan/jung-eui-chan-walk-v02-128x128x6.png', maxColors: 64, forwardStep: true },
  { name: '양은하 walk v01 (64색 면적평균)', sheet: '/assets/characters/test/yang-eun-ha-walk-v01-128x128x6.png', project: 'design-references/characters/animations/yang-eun-ha/yang-eun-ha-walk-v01-128x128x6.png', maxColors: 64, forwardStep: true },
  { name: '윤소정 walk v01 (64색 면적평균)', sheet: '/assets/characters/test/yoon-so-jung-walk-v01-128x128x6.png', project: 'design-references/characters/animations/yoon-so-jung/yoon-so-jung-walk-v01-128x128x6.png', maxColors: 64, forwardStep: true },
  // 2026-11-14 박유빈·류수정·안준혁 (공통 생성기, cast-b128-p64-avg-v2)
  { name: '박유빈 walk v01 (64색 면적평균)', sheet: '/assets/characters/test/park-yu-bin-walk-v01-128x128x6.png', project: 'design-references/characters/animations/park-yu-bin/park-yu-bin-walk-v01-128x128x6.png', maxColors: 64, forwardStep: true },
  { name: '류수정 walk v01 (64색 면적평균)', sheet: '/assets/characters/test/ryu-su-jeong-walk-v01-128x128x6.png', project: 'design-references/characters/animations/ryu-su-jeong/ryu-su-jeong-walk-v01-128x128x6.png', maxColors: 64, forwardStep: true, plantedSlack: 1 }, // 앞쪽 부츠 바닥이 승인 그림에서 124줄
  { name: '안준혁 walk v01 (64색 면적평균)', sheet: '/assets/characters/test/ahn-jun-hyuk-walk-v01-128x128x6.png', project: 'design-references/characters/animations/ahn-jun-hyuk/ahn-jun-hyuk-walk-v01-128x128x6.png', maxColors: 64, forwardStep: true },
  { name: '최현근 walk v01 (64색 면적평균)', sheet: '/assets/characters/test/choi-hyun-geun-walk-v01-128x128x6.png', project: 'design-references/characters/animations/choi-hyun-geun/choi-hyun-geun-walk-v01-128x128x6.png', maxColors: 64, forwardStep: true },
  // 2026-11-14 남원빈 (approved/남원빈.png = person-025 v01) — 2026-11-14 사용자 승인
  { name: '남원빈 walk v01 (64색 면적평균)', sheet: '/assets/characters/test/nam-won-bin-walk-v01-128x128x6.png', project: 'design-references/characters/animations/nam-won-bin/nam-won-bin-walk-v01-128x128x6.png', maxColors: 64, forwardStep: true },
  // 2026-11-14 김예훈 (approved/김예훈.png = person-028 v01, 반투명 알파는 128 후보·시트에서만 0/255) — 2026-11-14 사용자 승인
  { name: '김예훈 walk v01 (64색 면적평균)', sheet: '/assets/characters/test/kim-ye-hoon-walk-v01-128x128x6.png', project: 'design-references/characters/animations/kim-ye-hoon/kim-ye-hoon-walk-v01-128x128x6.png', maxColors: 64, forwardStep: true },
];

describe.each(PILOT_SHEETS as Array<{ name: string; sheet: string; project: string; maxColors?: number; forwardStep?: boolean; blinkSame?: boolean; plantedSlack?: number }>)('파일럿 시트 파일 ($name, 128 기준)', ({ sheet: SHEET, project: PROJECT, maxColors = 40, forwardStep = false, blinkSame = false, plantedSlack = 0 }) => {
  const file = `public${SHEET}`;
  const F = 128;
  it('프로젝트 파생본과 공개 테스트 복사본은 같은 바이트', () => {
    expect(existsSync(file)).toBe(true);
    if (existsSync(PROJECT)) expect(readFileSync(file).equals(readFileSync(PROJECT))).toBe(true);
  });
  const png = decodePng(file);
  const info = analyzeWalkSheet(png.rgba, png.width, png.height);
  const alphaAt = (i: number, x: number, y: number) => png.rgba[(y * png.width + i * F + x) * 4 + 3]!;
  const frame = (i: number) => {
    const out: number[] = [];
    for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) {
      const k = (y * png.width + i * F + x) * 4;
      out.push(png.rgba[k]!, png.rgba[k + 1]!, png.rgba[k + 2]!, png.rgba[k + 3]!);
    }
    return out.join(',');
  };
  it('768×128 투명 PNG, 128×128 6프레임, 발 줄 125 · 높이 116줄 이하 (cast-b128-p40-v1)', () => {
    expect([png.width, png.height]).toEqual([768, 128]);
    expect([info.frameWidth, info.frameHeight, info.frameCount]).toEqual([128, 128, 6]);
    expect(info.footRow).toBe(125);
    expect(info.footRow - info.topRow + 1).toBeLessThanOrEqual(116 + 1); // 상체 1px 흔들림 포함
    expect(alphaAt(0, 0, 0)).toBe(0);
  });
  it(`색은 ${maxColors}색 이하, 알파는 0/255만`, () => {
    const colors = new Set<string>();
    const alphas = new Set<number>();
    for (let i = 0; i < png.width * png.height; i++) {
      const a = png.rgba[i * 4 + 3]!;
      alphas.add(a);
      if (a) colors.add(`${png.rgba[i * 4]},${png.rgba[i * 4 + 1]},${png.rgba[i * 4 + 2]}`);
    }
    expect(colors.size).toBeLessThanOrEqual(maxColors);
    expect([...alphas].sort((a, b) => a - b)).toEqual([0, 255]);
  });
  it('발 기준선 차이 1픽셀 이하, 위아래 흔들림 1픽셀 이하', () => {
    expect(Math.max(...info.frameFootRows) - Math.min(...info.frameFootRows)).toBeLessThanOrEqual(1);
    const tops = [0, 1, 2, 3, 4, 5].map((i) => {
      for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) if (alphaAt(i, x, y) >= 128) return y;
      return -1;
    });
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(1);
  });
  it('잘린 곳 없음: 프레임 가장자리 1픽셀은 모두 투명', () => {
    for (let i = 0; i < 6; i++) for (let k = 0; k < F; k++) {
      for (const [x, y] of [[k, 0], [k, F - 1], [0, k], [F - 1, k]] as const) expect(alphaAt(i, x, y)).toBe(0);
    }
  });
  it.runIf(forwardStep)('앞으로 걷기(문워크 아님): 지나가는 자세(3·5)에서 든 발은 뒤에서 앞으로 가고, 디딘 발은 뒤로 밀린다', () => {
    // 발 줄(발 기준선 위 4줄까지: 디딤 때 1px 내려온 치마 단·바지 단은 빼고)의 왼쪽 끝 = 발 A의 바깥 끝, 오른쪽 끝 = 발 B의 바깥 끝 (두 발이 가운데서 겹쳐도 바깥 끝은 각 발 것).
    // 바깥 끝에서 6열 안의 가장 아래 줄이 발 기준선보다 위면 그 발을 든 것. 시트는 오른쪽(+x)을 본다.
    const feet = (i: number) => {
      let minX = F, maxX = -1;
      for (let y = info.footRow - 4; y < F; y++) for (let x = 0; x < F; x++) if (alphaAt(i, x, y) >= 128) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
      const bottom = (x0: number, x1: number) => {
        let b = -1;
        for (let y = info.footRow - 4; y < F; y++) for (let x = x0; x <= x1; x++) if (alphaAt(i, x, y) >= 128) b = Math.max(b, y);
        return b;
      };
      return [{ edge: minX, bottom: bottom(minX, minX + 5) }, { edge: maxX, bottom: bottom(maxX - 5, maxX) }];
    };
    for (const [pass, prev, next] of [[3, 2, 4], [5, 4, 2]] as const) {
      const now = feet(pass);
      // 든 발 = 더 높이 있는 발. 디딘 발은 발 기준선에 닿는다 (plantedSlack: 승인 그림에서 한쪽 신발 바닥이 원근으로 그만큼 높은 경우)
      const lifted = now[0]!.bottom <= now[1]!.bottom ? 0 : 1;
      expect(now[lifted]!.bottom).toBeLessThan(now[1 - lifted]!.bottom);
      expect(now[1 - lifted]!.bottom).toBeGreaterThanOrEqual(info.footRow - plantedSlack);
      expect(now[1 - lifted]!.bottom).toBeLessThanOrEqual(info.footRow);
      expect(feet(next)[lifted]!.edge).toBeGreaterThan(feet(prev)[lifted]!.edge);          // 든 발: 앞으로
      expect(feet(next)[1 - lifted]!.edge).toBeLessThan(feet(prev)[1 - lifted]!.edge);    // 디딘 발: 뒤로
    }
  });
  it(blinkSame ? '걷기 프레임 2–5는 서로 다르고, 깜빡임(1)은 대기(0)와 같다 (감은 눈 그림)' : '걷기 프레임 2–5는 서로 다르고, 대기(0)와 깜빡임(1)도 구별된다', () => {
    expect(new Set([2, 3, 4, 5].map(frame)).size).toBe(4);
    if (blinkSame) expect(frame(0)).toBe(frame(1));
    else expect(frame(0)).not.toBe(frame(1));
  });
});
