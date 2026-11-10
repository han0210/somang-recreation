import { describe, expect, it } from 'vitest';
import { TEST_ROOM } from '../game/photoRoomFixtures';
import { room1PreviewView } from './room1PreviewState';

describe('ROOM 1 디자인 미리보기 상태 (서버 무관)', () => {
  it('처음: ROOM 1 화면, 가면 모두 가려짐, 오류 없음', () => {
    const { view, errors } = room1PreviewView(TEST_ROOM, { kind: 'start' });
    expect(errors).toEqual([]);
    expect(view.escape!.photoRoom).not.toBeNull();
  });
  it('모든 단계를 오류 없이 만든다 (가면 n개 · 오답 · 비밀번호 · 문 열림)', () => {
    for (const step of [{ kind: 'wrongMask' }, { kind: 'masks', solved: 3 }, { kind: 'masks', solved: 5 }, { kind: 'wrongPassword' }, { kind: 'open' }] as const) {
      expect(room1PreviewView(TEST_ROOM, step).errors).toEqual([]);
    }
  });
  it('가면 n개를 맞추면 그만큼 풀림, 문 열림이면 비밀번호까지 풀림', () => {
    const solved = (v: ReturnType<typeof room1PreviewView>) => v.view.escape!.solvedPuzzleIds;
    expect(solved(room1PreviewView(TEST_ROOM, { kind: 'masks', solved: 2 }))).toHaveLength(2);
    expect(solved(room1PreviewView(TEST_ROOM, { kind: 'open' }))).toContain('room1-password');
  });
  it('순위판·힌트 미리보기: 가면 4개면 힌트 2개 공개, 정답자 EXP가 순위에 반영', () => {
    const { view, errors } = room1PreviewView(TEST_ROOM, { kind: 'masks', solved: 4 });
    expect(errors).toEqual([]);
    expect(view.escape!.photoRoom!.hints.filter((h) => h.revealed).map((h) => h.no)).toEqual([1, 3]);
    expect(view.ranking[0]!.points).toBeGreaterThan(0);
  });
  it('순위판 TOP 5가 처음부터 5줄 (미리보기 참가자 5명 이상 점수)', () => {
    const { view, errors } = room1PreviewView(TEST_ROOM, { kind: 'start' });
    expect(errors).toEqual([]);
    expect(view.ranking.length).toBeGreaterThanOrEqual(5);
  });
});
