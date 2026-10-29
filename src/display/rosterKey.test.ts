import { describe, expect, it } from 'vitest';
import { waitingView } from '../sync/publicChannel';
import { rosterKey } from './rosterKey';

describe('rosterKey', () => {
  it('명단(참가자 ID·좌석)이 같으면 같은 키, 바뀌면 다른 키', () => {
    const empty = waitingView();
    const a = { ...empty, participants: [{ id: 'p1', seat: 0 }, { id: 'p2', seat: 1 }] } as unknown as typeof empty;
    const b = { ...a, phase: 'playing' } as typeof empty; // 진행 상태만 바뀜
    const c = { ...empty, participants: [{ id: 'p1', seat: 0 }] } as unknown as typeof empty;
    expect(rosterKey(empty)).toBe('');
    expect(rosterKey(a)).toBe(rosterKey(b));
    expect(rosterKey(a)).not.toBe(rosterKey(c));
  });
});
