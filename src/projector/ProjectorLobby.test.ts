import { describe, expect, it } from 'vitest';
import { BOARDING_DOOR_X as PORTAL_X } from '../lobby/geometry'; // 처음 로비 탑승 자리 = 객차 문 (2026-11-12)
import { detectEntries } from './ProjectorLobby';

const avatar = { skin: 0, hairStyle: 'short', hairColor: 0, glasses: 'none', shirt: 0 } as const;
const view = (boarded: string[]) => ({
  participants: ['p1', 'p2', 'p3'].map((id) => ({ id, name: id, avatar, boarded: boarded.includes(id) })),
}) as never;

describe('프로젝터 입장 연출 감지', () => {
  it('새로 입장한 사람만, 로비에 있던 위치에서 시작', () => {
    const r = detectEntries(new Set(['p1']), view(['p1', 'p2']), new Map([['p2', 300]]), 5);
    expect(r.started).toEqual([expect.objectContaining({ id: 'p2', fromX: 300, startedAt: 5 })]);
    expect([...r.boarded]).toEqual(['p1', 'p2']);
  });
  it('여러 명이 동시에 입장해도 각각 연출', () => {
    const r = detectEntries(new Set(), view(['p1', 'p2', 'p3']), new Map(), 1);
    expect(r.started.map((e) => e.id)).toEqual(['p1', 'p2', 'p3']);
    expect(r.started.every((e) => e.fromX === PORTAL_X)).toBe(true);
  });
  it('입장 취소(UNBOARD) 후 재입장도 다시 연출', () => {
    const afterUndo = detectEntries(new Set(['p1']), view([]), new Map(), 1);
    const again = detectEntries(afterUndo.boarded, view(['p1']), new Map(), 2);
    expect(again.started.map((e) => e.id)).toEqual(['p1']);
  });
});
