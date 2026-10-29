import type { GameConfig, StageMeta } from './types';

/** EXP·레벨 수치 (잠정안). 바꾸면 이후 지급분부터 적용되고, 이미 지급된 EXP는 이벤트에 고정된다. */
export const DEFAULT_CONFIG: GameConfig = {
  expByDifficulty: { easy: 50, normal: 75, hard: 100 },
  expPerLevel: 100,
  timerDefaultMs: 30_000, // D4: 정보 표시용 타이머 기본 30초
};

export const STAGES: StageMeta[] = [
  { id: 1, title: '기도의 숲', subtitle: '기도 부탁 영혼 이름 맞히기' },
  { id: 2, title: '기억의 도서관', subtitle: '청년회 추억 퀴즈' },
  { id: 3, title: '최후의 성', subtitle: '퀴즈 보스전' },
];
