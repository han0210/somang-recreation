import { describe, expect, it } from 'vitest';
import { ROOM3_PREVIEW_STEPS, room3PreviewEngine, room3PreviewView } from './room3PreviewState';

describe('ROOM 3 미리보기 단계', () => {
  it.each(ROOM3_PREVIEW_STEPS.map((s) => [s.label, s.commands] as const))('%s: 명령이 모두 통과하고 ROOM 3 화면이 있다', (_label, commands) => {
    const { engine, errors } = room3PreviewEngine(commands);
    expect(errors).toEqual([]);
    expect(room3PreviewView(engine).escape?.finalRoom).not.toBeNull();
  });
  it('성공 단계에서만 초대장', () => {
    const at = (label: string) => room3PreviewView(room3PreviewEngine(ROOM3_PREVIEW_STEPS.find((s) => s.label === label)!.commands).engine).escape!.finalRoom!;
    expect(at('HOPE 성공·초대장').invitation).not.toBeNull();
    expect(at('HOPE 오답 뒤')).toMatchObject({ invitation: null, hope: { inner: 6, outer: 7, attempt: 1, lastWrong: { inner: 7, outer: 1 } } });
  });
});
