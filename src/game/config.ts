import type { GameConfig, StageMeta } from './types';

/**
 * 점수 설정 (2026-11-03): 정답 1건 = 100점 (난이도와 무관). 레벨은 쓰지 않는다.
 * Stage 1의 100점은 확정(문제별 points로도 고정). Stage 2 등 다른 스테이지에 같은 100점을 쓰는 것은
 * 주최 측 승인 전 임시값이다 (승인 시 이 표만 바꾸면 이후 지급부터 적용된다).
 * 바꾸면 이후 지급분부터 적용되고, 이미 지급된 점수는 이벤트에 기록된 값 그대로 다시 계산된다.
 */
export const DEFAULT_CONFIG: GameConfig = {
  expByDifficulty: { easy: 100, normal: 100, hard: 100 },
  expPerLevel: 100,
  timerDefaultMs: 30_000, // D4: 정보 표시용 타이머 기본 30초
};

export const STAGES: StageMeta[] = [
  { id: 1, title: 'CROSSWORD', subtitle: '기도 부탁 영혼 이름 맞히기' },
  { id: 2, title: 'SPEED QUIZ', subtitle: '청년회 추억 퀴즈' },
  { id: 3, title: 'ESCAPE ROOM', subtitle: '퀴즈 보스전' },
];
