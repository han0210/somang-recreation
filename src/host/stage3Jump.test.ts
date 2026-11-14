import { describe, expect, it } from 'vitest';
import { advanceStage3, stage3JumpTarget } from './stage3Jump';

// 공식 대본과 같은 모양 (private/stage3-story.json): s01 … s12
const STEPS = [
  { kind: 'travel' }, { kind: 'obstacle', chapterId: 'ch1' }, { kind: 'investigation', chapterId: 'ch1' }, { kind: 'resolution', chapterId: 'ch1' },
  { kind: 'travel' }, { kind: 'obstacle', chapterId: 'ch2' }, { kind: 'investigation', chapterId: 'ch2' }, { kind: 'resolution', chapterId: 'ch2' },
  { kind: 'travel' }, { kind: 'obstacle', chapterId: 'ch3' }, { kind: 'investigation', chapterId: 'ch3' }, { kind: 'ending' },
] as const;
const go = (from: number) => stage3JumpTarget(STEPS, from, ['ch3']);

describe('Stage 3 「다음」 한 번에 갈 단계 (방 완료 → 문 닫힘 → 다음 방에서 문 열림)', () => {
  it('Stage 3 도착 → ROOM 1', () => expect(go(0)).toBe(2));
  it('ROOM 1 → ROOM 2 (해결·이동·장애물 건너뜀)', () => expect(go(2)).toBe(6));
  it('ROOM 2 → ROOM 3 미션 안내판 (대기 장애물 단계에서 멈춤)', () => expect(go(6)).toBe(9));
  it('ROOM 3 미션 안내판 → ROOM 3 시작', () => expect(go(9)).toBe(10));
  it('ROOM 3 → 엔딩 광장', () => expect(go(10)).toBe(11));
  it('사이 단계에 멈춰 있으면(예: 예전 진행·중간 실패) 다음 방까지', () => {
    expect(go(1)).toBe(2);
    expect(go(3)).toBe(6);
    expect(go(4)).toBe(6);
    expect(go(7)).toBe(9);
  });
  it('엔딩에서는 갈 곳이 없다', () => expect(go(11)).toBeNull());
  it('대기 챕터가 없으면 ROOM 3도 조사 단계에서 멈춘다', () => expect(stage3JumpTarget(STEPS, 6, [])).toBe(10));
});

describe('advanceStage3 (한 칸씩 순서대로, 거절되면 멈춤)', () => {
  const ok = { ok: true, event: {} } as never;
  it('사이 단계를 하나씩 보낸다', async () => {
    const sent: number[] = [];
    const r = await advanceStage3((cmd) => { sent.push((cmd as { toStep: number }).toStep); return ok; }, 2, 6);
    expect(sent).toEqual([3, 4, 5, 6]);
    expect(r).toBe(ok);
  });
  it('거절되면 뒤 명령은 보내지 않는다', async () => {
    const sent: number[] = [];
    const r = await advanceStage3((cmd) => {
      const to = (cmd as { toStep: number }).toStep;
      sent.push(to);
      return to === 4 ? { ok: false, error: '거절' } : ok;
    }, 2, 6);
    expect(sent).toEqual([3, 4]);
    expect(r).toEqual({ ok: false, error: '거절' });
  });
});
