import { describe, expect, it } from 'vitest';
import { completionPhase, REVEAL_MS } from './roomCompletion';

describe('방 완료 연출 순서: 완성 비밀번호 → 문 열림 → 끝', () => {
  const DOOR = 3200;
  it('처음 REVEAL_MS 동안은 완성 비밀번호', () => {
    expect(completionPhase(1000, 1000, DOOR)).toEqual({ phase: 'reveal', nextChangeMs: REVEAL_MS });
    expect(completionPhase(1000, 1000 + REVEAL_MS - 1, DOOR).phase).toBe('reveal');
  });
  it('그다음 문 시간 동안 문 열림', () => {
    expect(completionPhase(1000, 1000 + REVEAL_MS, DOOR)).toEqual({ phase: 'door', nextChangeMs: DOOR });
    expect(completionPhase(1000, 1000 + REVEAL_MS + DOOR - 1, DOOR).phase).toBe('door');
  });
  it('끝나면 null (열린 뒤 화면)', () => {
    expect(completionPhase(1000, 1000 + REVEAL_MS + DOOR, DOOR)).toEqual({ phase: null, nextChangeMs: null });
  });
});
