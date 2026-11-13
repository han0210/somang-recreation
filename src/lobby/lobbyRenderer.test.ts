import { describe, expect, it } from 'vitest';
import { GROUND_Y, INITIAL_GROUND_Y, transitScene, WORLD_H, WORLD_W } from './geometry';
import { seatOf } from '../art/somangExpressV2';
import { backingScale, idlePixelSize, layoutTags, PHONE_VIEW_H, phoneCameraLeft, phoneView, SEAT_AVATAR_H, SEAT_HEAD_TOP, seatedIn } from './lobbyRenderer';
import { INITIAL_SCENE } from './geometry';

describe('휴대폰 카메라', () => {
  it('내 캐릭터를 가운데에 두되 월드 밖은 보이지 않는다', () => {
    expect(phoneCameraLeft(480, 400)).toBe(280);
    expect(phoneCameraLeft(10, 400)).toBe(0);
    expect(phoneCameraLeft(950, 400)).toBe(WORLD_W - 400);
  });
  it('가로 화면 비율에 맞춰 창 폭을 정하고, 포털 간판부터 돌길까지 보이는 높이를 쓴다', () => {
    // 단계 사이 로비 (기존 그림·기존 기준선)
    const v = phoneView(844, 390, transitScene(2, 'X')); // iPhone 13 가로
    expect(v.viewH).toBe(PHONE_VIEW_H);
    expect(v.viewW).toBe(Math.round((PHONE_VIEW_H * 844) / 390));
    expect(v.top).toBeLessThan(GROUND_Y - 150); // 캐릭터·이름표 위 여유
    // 이전(높이 250)보다 가로로 15~25% 넓게
    const before = Math.round((250 * 844) / 390);
    expect(v.viewW / before).toBeGreaterThan(1.15);
    expect(v.viewW / before).toBeLessThan(1.25);
    expect(v.top + v.viewH).toBeGreaterThan(GROUND_Y + 20); // 발 아래 돌길
    expect(phoneView(2000, 300).viewW).toBe(WORLD_W);
  });
  it('처음 로비(주황색 지붕 소망역): 더 낮은 승강장 기준선(903 ÷ 2)에 맞춰 보이고, 월드 아래로 넘치지 않는다', () => {
    const v = phoneView(844, 390); // 기본 = 처음 로비
    expect(v.top).toBe(INITIAL_GROUND_Y - 236);
    expect(v.top).toBeLessThan(INITIAL_GROUND_Y - 150); // 캐릭터·이름표·객차 문 위 여유
    expect(v.top + v.viewH).toBeGreaterThan(INITIAL_GROUND_Y + 20); // 발 아래 승강장
    expect(v.top + v.viewH).toBeLessThanOrEqual(WORLD_H);
  });
});

describe('이름표 줄 배치', () => {
  it('떨어져 있으면 모두 한 줄', () => {
    const rows = layoutTags([{ id: 'a', x: 100, w: 40 }, { id: 'b', x: 200, w: 40 }]);
    expect([...rows.values()]).toEqual([0, 0]);
  });
  it('붙어 있으면 위 줄로 올려 겹치지 않는다 (최대 3줄)', () => {
    const tags = Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, x: 100 + i * 15, w: 44 }));
    const rows = layoutTags(tags);
    for (let i = 0; i < tags.length; i++) for (let j = i + 1; j < tags.length; j++) {
      const a = tags[i]!;
      const b = tags[j]!;
      const overlap = Math.abs(a.x - b.x) < (a.w + b.w) / 2;
      if (overlap && Math.abs(i - j) < 3) expect(rows.get(a.id)).not.toBe(rows.get(b.id));
    }
    expect(Math.max(...rows.values())).toBeLessThanOrEqual(2);
  });
  it('20명이 시작 위치에 서 있으면 이름표가 서로 겹치지 않는다', async () => {
    const { spawnX } = await import('./geometry');
    const tags = Array.from({ length: 20 }, (_, seat) => ({ id: `s${seat}`, x: spawnX(seat), w: 46 }));
    const rows = layoutTags(tags);
    const byRow = new Map<number, typeof tags>();
    for (const t of tags) byRow.set(rows.get(t.id)!, [...(byRow.get(rows.get(t.id)!) ?? []), t]);
    for (const list of byRow.values()) {
      const sorted = [...list].sort((a, b) => a.x - b.x);
      for (let i = 1; i < sorted.length; i++) expect(sorted[i]!.x - sorted[i - 1]!.x).toBeGreaterThanOrEqual(46);
    }
  });
});

describe('기기 픽셀 해상도 (이중 리샘플링 방지)', () => {
  it('캔버스 실제 픽셀 = CSS 크기 × devicePixelRatio', () => {
    expect(backingScale(1920, 1080, 1, 1672, 941)).toEqual({ w: 1920, h: 1081, s: 1920 / 1672 }); // 프로젝터
    const phone = backingScale(750, 342, 3, 1146, 523); // iPhone 13 가로
    expect(phone.w).toBe(2250);
    expect(phone.s).toBeCloseTo(2250 / 1146);
  });
  it('화면 크기를 모르면 예전처럼 에셋 해상도', () => {
    expect(backingScale(0, 0, 2, 1672, 941)).toEqual({ w: 1672, h: 941, s: 1 });
  });
  it('Idle PNG 1픽셀 = 정수 기기 픽셀 (가장 가까운 정수, 키우지 않음)', () => {
    expect(idlePixelSize(2, 1920 / 1672)).toBe(2); // 프로젝터 2.30 → 2
    expect(idlePixelSize(2, 2250 / 1146)).toBe(4); // iPhone 13 3.93 → 4
    expect(idlePixelSize(2, 1)).toBe(2);
    expect(idlePixelSize(0.1, 1)).toBe(1);
  });
});

describe('창가 자리 (처음 로비, 소망호 v2)', () => {
  const avatar = {} as never;
  const people = Array.from({ length: 20 }, (_, i) => ({ id: `p${i + 1}`, boarded: i % 3 !== 2, avatar }));
  it('처음 로비에서만, 탑승한 사람을 명단 순서대로 (계단을 오르는 중인 사람은 연출 뒤에 앉음)', () => {
    const seated = seatedIn(INITIAL_SCENE, { participants: people }, [{ id: 'p2' }]);
    expect(seated.map((p) => p.id)).toEqual(people.filter((p) => p.boarded && p.id !== 'p2').map((p) => p.id));
    expect(seatedIn(transitScene(2, 'X'), { participants: people })).toEqual([]);
  });
  it('20명이 모두 탑승해도 명단에서 빠지지 않는다 — 보이는 자리는 16개 (17–20번째는 자리 없음, 탑승은 그대로)', () => {
    const all = seatedIn(INITIAL_SCENE, { participants: people.map((p) => ({ ...p, boarded: true })) });
    expect(all).toHaveLength(20);
    expect(all.map((_, k) => seatOf(k) !== null)).toEqual([...Array(16).fill(true), ...Array(4).fill(false)]);
  });
  it('창 안 크기: 머리가 창 윗변 아래에서 시작하고, 창(높이 61)보다 커서 아래는 창틀에 가려진다', () => {
    expect(SEAT_HEAD_TOP).toBeGreaterThan(0);
    expect(SEAT_HEAD_TOP + SEAT_AVATAR_H).toBeGreaterThan(61);
  });
});
