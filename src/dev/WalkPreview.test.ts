import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodePng } from '../lobby/assets/pngDecode.testutil';
import { kimWalkState, walkFrameSource } from './WalkPreview';

const PROJECT_SHEET = 'design-references/characters/animations/kim-ha-seon/kim-ha-seon-walk-v01-1024x1024.png';
const PUBLIC_SHEET = 'public/assets/characters/test/kim-ha-seon-walk-v01-1024x1024.png';

describe('김하선 WALK 4프레임 단독 테스트', () => {
  it('2×2 시트를 좌상→우상→좌하→우하 순서로 읽는다', () => {
    expect([0, 1, 2, 3].map(walkFrameSource)).toEqual([
      { sx: 0, sy: 0 },
      { sx: 512, sy: 0 },
      { sx: 0, sy: 512 },
      { sx: 512, sy: 512 },
    ]);
  });

  it('오른쪽 이동 뒤 같은 프레임을 가로 반전해 왼쪽으로 돌아온다', () => {
    expect(kimWalkState(0).facing).toBe(1);
    expect(kimWalkState(1000).x).toBeGreaterThan(kimWalkState(0).x);
    expect(kimWalkState(2000).facing).toBe(-1);
    expect(kimWalkState(3000).x).toBeLessThan(kimWalkState(2000).x);
    expect(kimWalkState(4000).x).toBe(kimWalkState(0).x);
  });

  it('보행 프레임은 140ms마다 1→2→3→4 순서로 반복한다', () => {
    expect([0, 140, 280, 420, 560].map((t) => kimWalkState(t).frame)).toEqual([0, 1, 2, 3, 0]);
  });

  it('프로젝트 시트와 공개 테스트 복사본은 같은 바이트다', () => {
    expect(existsSync(PROJECT_SHEET)).toBe(true);
    expect(existsSync(PUBLIC_SHEET)).toBe(true);
    expect(readFileSync(PROJECT_SHEET).equals(readFileSync(PUBLIC_SHEET))).toBe(true);
  });

  it('1024×1024 RGBA, 4개 셀, 동일 발 기준선, 투명 가장자리다', () => {
    const png = decodePng(PROJECT_SHEET);
    expect([png.width, png.height]).toEqual([1024, 1024]);
    const baselines: number[] = [];
    const frames: string[] = [];
    const alphas = new Set<number>();
    for (let f = 0; f < 4; f++) {
      const ox = (f % 2) * 512;
      const oy = Math.floor(f / 2) * 512;
      let bottom = -1;
      let visible = 0;
      const bytes: number[] = [];
      for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
        const k = ((oy + y) * png.width + ox + x) * 4;
        const a = png.rgba[k + 3]!;
        alphas.add(a);
        bytes.push(png.rgba[k]!, png.rgba[k + 1]!, png.rgba[k + 2]!, a);
        if (a) { visible++; bottom = y; }
      }
      expect(visible).toBeGreaterThan(0);
      for (let k = 0; k < 512; k++) for (const [x, y] of [[k, 0], [k, 511], [0, k], [511, k]] as const) {
        expect(png.rgba[((oy + y) * png.width + ox + x) * 4 + 3]).toBe(0);
      }
      baselines.push(bottom);
      frames.push(bytes.join(','));
    }
    expect(new Set(baselines)).toEqual(new Set([473]));
    expect(new Set(frames).size).toBe(4);
    expect([...alphas].sort((a, b) => a - b)).toEqual([0, 255]);
  });
});
