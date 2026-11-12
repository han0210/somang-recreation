export const GEAR_TEETH = { large: 24, small: 12 } as const;
export const RECORDS = [
  { id: 'A', code: '1213', moves: [1, 2, 1, 3] },
  { id: 'B', code: '1121', moves: [-1, -1, -2, -1] },
] as const;
export const EXPECTED_POSITIONS = [[1, 3, 4, 7], [6, 5, 3, 2]] as const;
export type VaultState = {
  large: number;
  small: number;
  record: 0 | 1 | 2;
  checkpoint: number;
  segment: number[];
  latches: boolean[];
  unlocked: boolean;
  rotationCount: number;
  lastError: string;
  debugReason: string;
};
export const initialVaultState = (): VaultState => ({ large: 0, small: 0, record: 0, checkpoint: 0, segment: [], latches: [false, false, false, false, false, false, false, false], unlocked: false, rotationCount: 0, lastError: '', debugReason: '' });
export const mod = (n: number, m: number) => ((n % m) + m) % m;
export function undoSnapshot(current: VaultState, history: VaultState[]) {
  return history.length ? { state: history[history.length - 1]!, history: history.slice(0, -1) } : { state: current, history };
}

export function rotate(s: VaultState, delta: -1 | 1): VaultState {
  if (s.unlocked) return s;
  return { ...s, large: mod(s.large + delta, 24), small: mod(s.small - delta, 12), segment: [...s.segment, delta], rotationCount: s.rotationCount + 1, lastError: '', debugReason: '' };
}

export function confirm(s: VaultState): VaultState {
  if (s.unlocked) return { ...s, lastError: '금고가 이미 열렸습니다.' };
  if (s.record > 1) return { ...s, lastError: '확인할 체크포인트가 없습니다.' };
  const recordIndex = s.record as 0 | 1;
  const moves = RECORDS[recordIndex].moves;
  const expected = moves[s.checkpoint]!;
  const idx = s.record * 4 + s.checkpoint;
  const pathOk = s.segment.length === Math.abs(expected) && s.segment.every((x) => x === Math.sign(expected));
  const expectedPos = EXPECTED_POSITIONS[recordIndex][s.checkpoint]!;
  const posOk = s.large === expectedPos && s.small === mod(-s.large, 12);
  if (!pathOk || !posOk) {
    const reason = !s.segment.length ? '회전 구간이 비어 있습니다.' : !pathOk ? `이 구간은 ${Math.abs(expected)}톱니 ${expected > 0 ? '시계' : '반시계'} 방향의 연속 이동이어야 합니다.` : '기어 위치가 체크포인트와 맞지 않습니다.';
    const prefix = `체크포인트 ${s.record === 0 ? 'A' : 'B'}-${s.checkpoint + 1} 실패`;
    return { ...s, segment: [], lastError: `${prefix}: 이 구간은 승인되지 않았습니다. 위치는 유지되고 측정 구간만 초기화됩니다.`, debugReason: `${prefix}: ${reason}` };
  }
  const latches = [...s.latches]; latches[idx] = true;
  const checkpoint = s.checkpoint + 1;
  const doneRecord = checkpoint === 4;
  const record = (doneRecord ? s.record + 1 : s.record) as 0 | 1 | 2;
  const unlocked = record === 2;
  const message = unlocked ? '두 기록이 순서대로 승인되었습니다. 중앙 금고가 열립니다.' : doneRecord ? '기록 A 잠금핀이 체결되었습니다. 기어 위치를 유지한 채 기록 B가 활성화됩니다.' : `체크포인트 ${s.record === 0 ? 'A' : 'B'}-${s.checkpoint + 1} 잠금핀이 체결되었습니다.`;
  return { ...s, record, checkpoint: doneRecord ? 0 : checkpoint, segment: [], latches, unlocked, lastError: message, debugReason: '' };
}

export function isReversalCorrect(a: VaultState) {
  const f = rotate(a, 1), back = rotate(f, -1);
  return f.large === 1 && f.small === 10 && back.large === a.large && back.small === a.small;
}
