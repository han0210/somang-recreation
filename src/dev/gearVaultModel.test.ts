import { describe, expect, it } from 'vitest';
import { confirm, EXPECTED_POSITIONS, initialVaultState, mod, RECORDS, rotate, type VaultState, undoSnapshot } from './gearVaultModel';

const performRecord = (s: VaultState, record: 0 | 1): VaultState => {
  let state = s;
  for (const move of RECORDS[record].moves) {
    for (let i = 0; i < Math.abs(move); i++) state = rotate(state, move > 0 ? 1 : -1);
    state = confirm(state);
  }
  return state;
};
const solve = () => performRecord(performRecord(initialVaultState(), 0), 1);

describe('isolated two-gear vault playtest model', () => {
  it('uses the 24:12 ratio: one large tooth is 15°, one small tooth counter-rotates 30°', () => {
    const s = rotate(initialVaultState(), 1);
    expect(s.large).toBe(1); expect(s.small).toBe(11);
    expect(s.large * 15).toBe(15); expect(mod(-s.large, 12)).toBe(s.small);
  });
  it('reversing one step restores both gear positions exactly', () => {
    const start = initialVaultState(), after = rotate(start, 1), back = rotate(after, -1);
    expect([after.large, after.small]).toEqual([1, 11]);
    expect([back.large, back.small]).toEqual([start.large, start.small]);
  });
  it('one full large-gear revolution returns both gears to their initial phase', () => {
    let s = initialVaultState(); for (let i = 0; i < 24; i++) s = rotate(s, 1);
    expect([s.large, s.small]).toEqual([0, 0]);
  });
  it('accepts Record A at cumulative positions 1, 3, 4, 7 and latches each confirmation', () => {
    let s = initialVaultState(); const positions: number[] = [];
    for (const move of RECORDS[0].moves) { for (let i = 0; i < move; i++) s = rotate(s, 1); s = confirm(s); positions.push(s.large); }
    expect(positions).toEqual(EXPECTED_POSITIONS[0]); expect(s.latches.slice(0, 4)).toEqual([true, true, true, true]); expect(s.record).toBe(1);
  });
  it('accepts Record B at cumulative positions 6, 5, 3, 2 without repositioning after A', () => {
    let s = performRecord(initialVaultState(), 0); const positions: number[] = [];
    for (const move of RECORDS[1].moves) { for (let i = 0; i < Math.abs(move); i++) s = rotate(s, -1); s = confirm(s); positions.push(s.large); }
    expect(positions).toEqual(EXPECTED_POSITIONS[1]); expect(s.large).toBe(2); expect(s.small).toBe(10); expect(s.unlocked).toBe(true);
  });
  it('completes both records and only then opens invitation state', () => {
    const s = solve(); expect(s.unlocked).toBe(true); expect(s.latches.every(Boolean)).toBe(true); expect(s.record).toBe(2);
  });
  it('rejects wrong digit order even when the same total movement is used', () => {
    let s = initialVaultState(); s = rotate(s, 1); s = confirm(s); // expected +1
    s = rotate(s, 1); s = confirm(s); // +1 segment, expected +2
    expect(s.checkpoint).toBe(1); expect(s.latches[1]).toBe(false); expect(s.lastError).toContain('실패');
  });
  it('does not reveal expected moves to participants while debug keeps the rejection reason', () => {
    const s = confirm(rotate(initialVaultState(), -1));
    expect(s.lastError).not.toMatch(/[+−-]?1톱니/);
    expect(s.debugReason).toContain('시계 방향');
  });
  it('rejects the wrong direction', () => {
    let s = rotate(initialVaultState(), -1); s = confirm(s);
    expect(s.checkpoint).toBe(0); expect(s.latches[0]).toBe(false);
  });
  it('rejects skipped checkpoints and empty confirmations', () => {
    const empty = confirm(initialVaultState()); expect(empty.checkpoint).toBe(0); expect(empty.debugReason).toContain('비어');
    let s = initialVaultState(); for (let i = 0; i < 3; i++) s = rotate(s, 1); s = confirm(s);
    expect(s.checkpoint).toBe(0); expect(s.latches[0]).toBe(false);
  });
  it('cannot bypass Record A by directly reaching final position 2 and confirming', () => {
    let s = initialVaultState(); s = rotate(s, 1); s = rotate(s, 1); s = confirm(s);
    expect(s.large).toBe(2); expect(s.record).toBe(0); expect(s.latches.every((v) => !v)).toBe(true);
  });
  it('undo restores exact prior gear and checkpoint state; reset clears all state', () => {
    const start = initialVaultState(), moved = rotate(start, 1), result = undoSnapshot(moved, [start]);
    expect(result.state).toEqual(start); expect(result.history).toEqual([]);
    const reset = initialVaultState(); expect(reset).toEqual(start); expect([moved.large, moved.small]).toEqual([1, 11]);
  });
  it('rejects any reversal within a segment but still physically returns the gears', () => {
    let s = rotate(initialVaultState(), 1); s = rotate(s, -1);
    expect([s.large, s.small]).toEqual([0, 0]); s = confirm(s);
    expect(s.checkpoint).toBe(0); expect(s.debugReason).toContain('연속 이동');
  });
  it('exhaustively finds exactly one accepted input segment for each checkpoint among all paths up to six moves', () => {
    let prefix = initialVaultState();
    for (let record = 0; record < 2; record++) {
      const recordIndex = record as 0 | 1;
      for (let checkpoint = 0; checkpoint < 4; checkpoint++) {
        const expected = RECORDS[recordIndex].moves[checkpoint]!;
        const accepted: number[][] = [];
        for (let length = 0; length <= 6; length++) {
          const total = 2 ** length;
          for (let mask = 0; mask < total; mask++) {
            const path = Array.from({ length }, (_, i) => (mask & (1 << i)) ? 1 : -1);
            let candidate = prefix;
            for (const step of path) candidate = rotate(candidate, step);
            candidate = confirm(candidate);
            if (candidate.checkpoint !== prefix.checkpoint || candidate.record !== prefix.record) accepted.push(path);
          }
        }
        expect(accepted).toEqual([Array.from({ length: Math.abs(expected) }, () => Math.sign(expected))]);
        for (let i = 0; i < Math.abs(expected); i++) prefix = rotate(prefix, expected > 0 ? 1 : -1);
        prefix = confirm(prefix);
      }
    }
  });
  it('has no alternate accepted sequence under segment validation; final state is (large 2, small 10)', () => {
    const expected = RECORDS.flatMap((r) => [...r.moves]);
    expect(expected).toEqual([1, 2, 1, 3, -1, -1, -2, -1]);
    const s = solve(); expect([s.large, s.small]).toEqual([2, 10]);
    expect(s.rotationCount).toBe(12); // Every accepted segment requires exactly its code digit in physical tooth inputs.
  });
});
