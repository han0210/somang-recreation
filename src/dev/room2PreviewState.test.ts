import { describe, expect, it } from 'vitest';
import { ROOM2_PREVIEW_STEPS, room2PreviewEngine, room2PreviewMech, room2PreviewView } from './room2PreviewState';

const room = (cmds = ROOM2_PREVIEW_STEPS[0]!.commands) => {
  const { engine, errors } = room2PreviewEngine(cmds);
  return { engine, errors, r: room2PreviewView(engine).escape!.seasonsRoom! };
};

describe('ROOM 2 디자인 미리보기 상태 (서버 무관)', () => {
  it('모든 단계를 오류 없이 만든다', () => {
    for (const s of ROOM2_PREVIEW_STEPS) expect(room2PreviewEngine(s.commands).errors, s.label).toEqual([]);
  });
  it('단계별 화면: A 처음 → 사진, B → 메달, B 해결 = ROOM 2 완료 (2026-11-14: Puzzle C 단계 없음)', () => {
    const at = (label: string) => room(ROOM2_PREVIEW_STEPS.find((s) => s.label === label)!.commands).r;
    expect(at('A 처음').view).toBe('photos');
    expect(at('A 사진 선택').selectedSlot).toBe(1);
    expect(at('B 처음').view).toBe('medallions');
    expect(at('B 해결 = ROOM 2 완료')).toMatchObject({ medallionsSolved: true, completed: true, view: 'medallions' });
    expect(ROOM2_PREVIEW_STEPS.some((s) => s.label.startsWith('C '))).toBe(false);
  });
  it('미리보기 공개 상태에 사진 계절·정답이 없다 (사진은 로컬 키만)', () => {
    const json = JSON.stringify(room().r.photos) + JSON.stringify(room().r.rings);
    expect(room().r.photos.every((p) => !('season' in p))).toBe(true);
    expect(json).not.toContain('1213');
    expect(room().r.photos.every((p) => p.url?.startsWith('local:room2-test-'))).toBe(true);
  });
  it('조작은 같은 엔진 규칙: 메달 한 번 = 시계 방향 90°, 사진 두 장 = 맞바꾸기', () => {
    const b = room(ROOM2_PREVIEW_STEPS.find((s) => s.label === 'B 처음')!.commands);
    const before = b.r.medallions.map((m) => m.angle);
    expect(b.engine.dispatch(room2PreviewMech({ kind: 'medallion', index: 2 })).ok).toBe(true);
    const after = room2PreviewView(b.engine).escape!.seasonsRoom!.medallions.map((m) => m.angle);
    expect(after[2]).toBe((before[2]! + 90) % 360);
    expect(after.filter((_, i) => i !== 2)).toEqual(before.filter((_, i) => i !== 2));
    const a = room();
    const ids = a.r.photos.map((p) => p.id);
    a.engine.dispatch(room2PreviewMech({ kind: 'photo', slot: 0 }));
    a.engine.dispatch(room2PreviewMech({ kind: 'photo', slot: 3 }));
    expect(room2PreviewView(a.engine).escape!.seasonsRoom!.photos.map((p) => p.id)).toEqual([ids[3], ids[1], ids[2], ids[0]]);
  });
});
