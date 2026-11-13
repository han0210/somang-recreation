import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { doorSill, effectBox, LEGACY_TRAIN, patchBox, placeTrain, seatOf, stairsBox, SX2, SX2_BASE } from './somangExpressV2';

const DIR = `public${SX2_BASE}`;
const manifest = existsSync(`${DIR}manifest.json`) ? JSON.parse(readFileSync(`${DIR}manifest.json`, 'utf8')) : null;
const pngSize = (url: string) => { const b = readFileSync(`public${url}`); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

describe('소망호 classic v2 — manifest.json 대조', () => {
  it('크기·바퀴 행·글자 포함·문·창·등·효과·계단 값이 manifest와 같다', () => {
    if (!manifest) return;
    expect([SX2.w, SX2.h]).toEqual(manifest.size);
    expect(SX2.wheelContactY).toBe(manifest.wheelContactY);
    expect(manifest.orientation).toBe('right');
    expect(manifest.letteringBaked).toBe(true);
    expect(`${SX2_BASE}${manifest.base}`).toBe(SX2.body);
    for (const d of manifest.doors) {
      const mine = SX2.doors[d.id as 'rear' | 'front'];
      expect([d.id, [...mine.anchor], [...mine.rect]]).toEqual([d.id, d.anchor, d.closed.rect]);
      expect(d.open.rect).toEqual(d.closed.rect);
      expect(mine.open).toBe(`${SX2_BASE}${d.open.file}`);
      expect(mine.closed).toBe(`${SX2_BASE}${d.closed.file}`);
    }
    expect(SX2.windows.map((w) => [[...w.rect], w.seats.map((s) => [...s])])).toEqual(manifest.windows.map((w: { rect: number[]; previewSeats: number[][] }) => [w.rect, w.previewSeats]));
    for (const k of ['marker', 'main'] as const) {
      expect([...SX2.lights[k].rect]).toEqual(manifest.lighting[k].on.rect);
      expect(manifest.lighting[k].off.rect).toEqual(manifest.lighting[k].on.rect);
    }
    for (const k of ['bloom', 'warning'] as const) {
      const e = manifest.effects[k];
      expect([[...SX2.effects[k].size], [...SX2.effects[k].anchor], [...SX2.effects[k].mount]]).toEqual([e.size, e.anchor, e.mount]);
    }
    const r = manifest.effects.repair;
    expect([[...SX2.effects.repair.size], SX2.effects.repair.frames, [...SX2.effects.repair.anchor], [...SX2.effects.repair.mount]]).toEqual([r.frameSize, r.frames, r.anchor, r.mount]);
    expect([[...SX2.steps.size], [...SX2.steps.topAnchor], [...SX2.steps.bottomAnchor], SX2.steps.treads]).toEqual([manifest.steps.size, manifest.steps.topAnchor, manifest.steps.bottomAnchor, manifest.steps.treads]);
    expect(SX2.previewCapacity).toBe(manifest.windowLayers.previewCapacity);
  });
  it('PNG 크기: 몸체·창 가림·유리 1520 × 262, 계단 88 × 104, 불꽃 4칸 336 × 60, 예전 그림은 되돌리기용으로 그대로', () => {
    if (!manifest) return;
    expect(pngSize(SX2.body)).toEqual([1520, 262]);
    expect(pngSize(SX2.windowClip)).toEqual([1520, 262]);
    expect(pngSize(SX2.windowGlass)).toEqual([1520, 262]);
    expect(pngSize(SX2.steps.url)).toEqual([88, 104]);
    expect(pngSize(SX2.effects.repair.url)).toEqual([336, 60]);
    expect(pngSize(SX2.effects.bloom.url)).toEqual([212, 132]);
    expect(pngSize(SX2.effects.warning.url)).toEqual([36, 20]);
    for (const d of Object.values(SX2.doors)) { expect(pngSize(d.open)).toEqual([d.rect[2], d.rect[3]]); expect(pngSize(d.closed)).toEqual([d.rect[2], d.rect[3]]); }
    for (const l of Object.values(SX2.lights)) { expect(pngSize(l.on)).toEqual([l.rect[2], l.rect[3]]); expect(pngSize(l.off)).toEqual([l.rect[2], l.rect[3]]); }
    expect(pngSize(LEGACY_TRAIN.url)).toEqual([LEGACY_TRAIN.w, LEGACY_TRAIN.h]);
  });
});

describe('배치 계산', () => {
  it('scale = 표시 폭 / 1520, 높이 = 262 × scale, top = 레일 − 261 × scale → 바퀴가 레일에 닿는다', () => {
    const t = placeTrain(862, 1010, 855);
    expect(t.scale).toBeCloseTo(862 / 1520, 12);
    expect(t.h).toBeCloseTo(262 * t.scale, 9);
    expect(t.y + 261 * t.scale).toBeCloseTo(855, 9);
    expect(t.w / t.h).toBeCloseTo(1520 / 262, 9);
  });
  it('사각형·효과는 같은 원점·배율', () => {
    const t = placeTrain(760, 100, 500);
    expect(patchBox(t, [10, 20, 30, 40])).toEqual({ x: 105, y: t.y + 10, w: 15, h: 20 });
    const w = effectBox(t, 'warning');
    expect(w.x).toBeCloseTo(100 + (1415 - 18) / 2, 9);
    expect(w.y).toBeCloseTo(t.y + (211 - 10) / 2, 9);
    expect([w.w, w.h]).toEqual([18, 10]);
  });
  it('계단: 위는 문턱, 아래는 걷는 줄, 가운데는 문 기준점, 폭은 열차 배율', () => {
    const t = placeTrain(862, 1010, 855);
    const sill = doorSill(t, 'rear');
    const s = stairsBox(t, 'rear', 903);
    expect(s.y).toBeCloseTo(sill.y, 9);
    expect(s.y + s.h).toBeCloseTo(903, 9);
    expect(s.x + s.w / 2).toBeCloseTo(sill.x, 9);
    expect(s.w).toBeCloseTo(88 * t.scale, 9);
  });
  it('창 자리: 뒤 객차 1번 창부터 두 명씩, 16명까지, 17번째부터는 자리 없음', () => {
    expect(seatOf(0)).toMatchObject({ window: 0, seat: [200, 133] });
    expect(seatOf(1)).toMatchObject({ window: 0, seat: [260, 133] });
    expect(seatOf(15)).toMatchObject({ window: 7, seat: [1361, 133] });
    for (const k of [16, 17, 18, 19]) expect(seatOf(k)).toBeNull();
    for (let k = 0; k < 16; k++) {
      const s = seatOf(k)!;
      expect(s.seat[0]).toBeGreaterThan(s.rect[0]); expect(s.seat[0]).toBeLessThan(s.rect[0] + s.rect[2]);
      expect(s.seat[1]).toBeGreaterThan(s.rect[1]); expect(s.seat[1]).toBeLessThanOrEqual(s.rect[1] + s.rect[3]);
    }
  });
});
