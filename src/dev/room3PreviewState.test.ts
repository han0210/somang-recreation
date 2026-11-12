import { describe, expect, it } from 'vitest';
import { ROOM3_PREVIEW_STEPS, room3PreviewEngine, room3PreviewView } from './room3PreviewState';

describe('ROOM 3 미리보기 단계', () => {
  it.each(ROOM3_PREVIEW_STEPS.map((s) => [s.label, s.commands, !!s.waiting] as const))('%s: 명령이 모두 통과하고 ROOM 3 화면이 있다', (_label, commands, waiting) => {
    const { engine, errors } = room3PreviewEngine(commands, 0, waiting);
    expect(errors).toEqual([]);
    const esc = room3PreviewView(engine).escape;
    // 엔딩 광장 진입 단계는 ROOM 3 대신 광장 (초대장은 광장 현수막으로 이어짐)
    if (_label === '엔딩 광장 진입') expect(esc?.plaza?.invitation).not.toBeNull();
    else expect(esc?.finalRoom).not.toBeNull();
  });
  it('완료 단계에서만 초대장, 그 전 단계는 진행이 맞다 (정답 코드는 공개 상태에 없음)', () => {
    const at = (label: string) => { const st = ROOM3_PREVIEW_STEPS.find((s) => s.label === label)!; return room3PreviewView(room3PreviewEngine(st.commands, 0, st.waiting).engine).escape!.finalRoom!; };
    expect(at('완료 · 초대장')).toMatchObject({ solved: true });
    expect(at('완료 · 초대장').invitation).not.toBeNull();
    for (const s of ROOM3_PREVIEW_STEPS.filter((x) => x.label !== '완료 · 초대장' && x.label !== '엔딩 광장 진입')) expect(at(s.label).invitation).toBeNull();
    expect(at('A 오답').circuits[0]).toMatchObject({ active: true, restored: false, wrongCount: 1 });
    expect(at('A 힌트 1').circuits[0]!.hints[0]).toMatchObject({ by: ['p1', 'p2'] });
    expect(at('B 힌트 2개').circuits[1]!.hints.every((h) => h.text)).toBe(true);
    expect(at('B 오답').circuits.map((c) => c.restored)).toEqual([true, false]);
    for (const s of ROOM3_PREVIEW_STEPS.filter((x) => x.label !== '엔딩 광장 진입')) { const j = JSON.stringify(at(s.label)); expect(j).not.toContain('1213'); expect(j).not.toContain('1121'); }
  });
});
