import { describe, expect, it } from 'vitest';
import { introTotalMs, STAGE1_BLACKOUT, STAGE1_INTRO, STAGE2_INTRO, stage1BlackoutTotalMs, stage1Intro, stage1IntroTotalMs, stageIntro } from './stage1Intro';

const T = STAGE1_INTRO;
const B = STAGE1_BLACKOUT;

describe('STAGE 1 도착·전환 연출 단계 (화면 표시용, 권한 없음)', () => {
  it('브리핑: 열차 이동 → 정차 → 봉인 → 브리핑 판 순서, 봉인은 정차 뒤', () => {
    const at = (ms: number) => stage1Intro({ stagePhase: 'briefing', enterAnchor: 1000, beginAnchor: null }, 1000 + ms)!.phase;
    expect(at(0)).toBe('trainApproaching');
    expect(at(T.trainMs - 1)).toBe('trainApproaching');
    expect(at(T.trainMs)).toBe('trainStopped');
    expect(T.sealAtMs).toBeGreaterThan(T.trainMs);
    expect(at(T.sealAtMs)).toBe('sealActivating');
    expect(T.briefingAtMs).toBeGreaterThanOrEqual(T.sealAtMs + T.sealMs);
    expect(at(T.briefingAtMs)).toBe('briefing');
    // 시간이 아무리 지나도 브리핑은 스스로 닫히지 않는다 (운영자 「게임 시작」만)
    expect(at(10 * 60 * 1000)).toBe('briefing');
  });

  it('다음 단계까지 남은 시간을 알려 주고, 브리핑에 머무를 때는 null', () => {
    const s = stage1Intro({ stagePhase: 'briefing', enterAnchor: 0, beginAnchor: null }, 1000)!;
    expect(s.elapsedMs).toBe(1000);
    expect(s.nextChangeMs).toBe(T.trainMs - 1000);
    expect(stage1Intro({ stagePhase: 'briefing', enterAnchor: 0, beginAnchor: null }, stage1IntroTotalMs())!.nextChangeMs).toBeNull();
  });

  it('새로 연 화면·재접속: 기준 시각이 없거나 오래 전이면 처음부터 다시 틀지 않는다', () => {
    expect(stage1Intro({ stagePhase: 'briefing', enterAnchor: null, beginAnchor: null }, 5)!.phase).toBe('briefing');
    expect(stage1Intro({ stagePhase: 'playing', enterAnchor: 0, beginAnchor: null }, 5)!.phase).toBe('crosswordActive');
    expect(stage1Intro({ stagePhase: 'playing', enterAnchor: 0, beginAnchor: 0 }, 60_000)!.phase).toBe('crosswordActive');
    // 도착 도중 새로고침: 같은 지점에서 이어 간다 (처음부터 아님)
    expect(stage1Intro({ stagePhase: 'briefing', enterAnchor: 0, beginAnchor: null }, T.sealAtMs + 10)).toMatchObject({ phase: 'sealActivating', elapsedMs: T.sealAtMs + 10 });
  });

  it('시계 차이로 기준 시각이 미래여도 0부터 (음수 없음)', () => {
    expect(stage1Intro({ stagePhase: 'briefing', enterAnchor: 5000, beginAnchor: null }, 1000)).toMatchObject({ phase: 'trainApproaching', elapsedMs: 0 });
    expect(stage1Intro({ stagePhase: 'playing', enterAnchor: 0, beginAnchor: 5000 }, 1000)).toMatchObject({ phase: 'blackoutOut', elapsedMs: 0 });
  });

  it('게임 시작 뒤: 검게 닫힘(브리핑 위) → 검은 화면에서 십자말로 바뀜 → 밝아짐 → 십자말, 전체 0.5–0.8초', () => {
    const at = (ms: number) => stage1Intro({ stagePhase: 'playing', enterAnchor: 0, beginAnchor: 100 }, 100 + ms)!.phase;
    expect(at(0)).toBe('blackoutOut');
    expect(at(B.outMs - 1)).toBe('blackoutOut');
    expect(at(B.outMs)).toBe('blackoutIn');
    expect(at(stage1BlackoutTotalMs() - 1)).toBe('blackoutIn');
    expect(at(stage1BlackoutTotalMs())).toBe('crosswordActive');
    expect(stage1BlackoutTotalMs()).toBeGreaterThanOrEqual(500);
    expect(stage1BlackoutTotalMs()).toBeLessThanOrEqual(800);
  });

  it('브리핑·진행이 아닌 단계(완료·단계 사이 로비)에서는 연출 없음 → 완료 연출을 덮지 않는다', () => {
    expect(stage1Intro({ stagePhase: 'cleared', enterAnchor: 0, beginAnchor: 0 }, 1)).toBeNull();
    expect(stage1Intro({ stagePhase: 'transit', enterAnchor: 0, beginAnchor: 0 }, 1)).toBeNull();
    expect(stage1Intro({ stagePhase: null, enterAnchor: 0, beginAnchor: 0 }, 1)).toBeNull();
  });
});

describe('STAGE 2 도착 (Stage 1과 같은 단계 계산, 스테이지별 시간)', () => {
  const at = (ms: number) => stageIntro({ stagePhase: 'briefing', enterAnchor: 0, beginAnchor: null }, ms, STAGE2_INTRO)!.phase;
  it('열차 이동 → 정차 → 도서관 입구 연출 → 브리핑 (브리핑은 정차 뒤), 운영자 시작 전에는 브리핑에 머무름', () => {
    expect(at(0)).toBe('trainApproaching');
    expect(at(STAGE2_INTRO.trainMs)).toBe('trainStopped');
    expect(at(STAGE2_INTRO.sealAtMs)).toBe('entrance');
    expect(STAGE2_INTRO.briefingAtMs).toBeGreaterThanOrEqual(STAGE2_INTRO.sealAtMs + STAGE2_INTRO.sealMs);
    expect(at(STAGE2_INTRO.briefingAtMs)).toBe('briefing');
    expect(at(10 * 60_000)).toBe('briefing');
    expect(introTotalMs(STAGE2_INTRO)).toBe(STAGE2_INTRO.briefingAtMs + STAGE2_INTRO.briefingFadeMs);
  });
  it('검은 화면 전환은 Stage 1과 같다', () => {
    const b = (ms: number) => stageIntro({ stagePhase: 'playing', enterAnchor: 0, beginAnchor: 0 }, ms, STAGE2_INTRO)!.phase;
    expect([b(0), b(STAGE1_BLACKOUT.outMs), b(stage1BlackoutTotalMs())]).toEqual(['blackoutOut', 'blackoutIn', 'crosswordActive']);
  });
  it('Stage 1 단계 이름·시간은 그대로', () => {
    expect(stage1Intro({ stagePhase: 'briefing', enterAnchor: 0, beginAnchor: null }, STAGE1_INTRO.sealAtMs)!.phase).toBe('sealActivating');
    expect(stage1IntroTotalMs()).toBe(introTotalMs(STAGE1_INTRO));
  });
});
