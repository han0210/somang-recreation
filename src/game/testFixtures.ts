import { DEFAULT_CONFIG, STAGES } from './config';
import type { GameConfig, GameContext, Participant, Question, StageMeta } from './types';

/** 테스트용 점수 표 (난이도별 다른 점수: 엔진의 난이도 계산 경로를 계속 검증). 게임 기본값은 모두 100 */
export const TEST_CONFIG: GameConfig = { ...DEFAULT_CONFIG, expByDifficulty: { easy: 50, normal: 75, hard: 100 } };

/** 테스트 전용 최소 데이터 (실존 인물 아님) */
const avatar = { skin: 0, hairStyle: 'short', hairColor: 0, glasses: 'none', shirt: 0 } as const;

export const P: Participant[] = [
  { id: 'p1', name: '김하늘', seat: 0, avatar },
  { id: 'p2', name: '이바다', seat: 1, avatar },
  { id: 'p3', name: '박구름', seat: 2, avatar },
];

export const Q: Question[] = [
  { id: 'q1', stageId: 1, kind: 'name', prompt: '이름 맞히기', answer: '최은혜', difficulty: 'easy' },
  { id: 'q2', stageId: 2, kind: 'text', prompt: '추억 문제', answer: '수련회', difficulty: 'normal', hints: ['여름', '강원도'] },
  { id: 'q3', stageId: 3, kind: 'text', prompt: '보스 문제1', answer: 'A', difficulty: 'hard' },
  { id: 'q4', stageId: 3, kind: 'text', prompt: '보스 문제2', answer: 'B', difficulty: 'hard' },
];

export const ctx: GameContext = { participants: P, questions: Q, stages: STAGES, config: TEST_CONFIG };

/**
 * 선택형(크로스워드식) 스테이지 테스트용 데이터.
 * 스테이지1을 select 모드로 두고, 스테이지마다 문제를 2~3개씩 둔다.
 */
export const SELECT_STAGES: StageMeta[] = STAGES.map((s) => (s.id === 1 ? { ...s, mode: 'select' as const } : s));

export const QS: Question[] = [
  { id: 'c1', stageId: 1, kind: 'text', prompt: '가로 1번 힌트', answer: '소망', difficulty: 'easy' },
  { id: 'c2', stageId: 1, kind: 'text', prompt: '세로 2번 힌트', answer: '망원경', difficulty: 'normal' },
  { id: 'c3', stageId: 1, kind: 'text', prompt: '가로 3번 힌트', answer: '기도', difficulty: 'hard' },
  { id: 's2a', stageId: 2, kind: 'text', prompt: '추억 문제1', answer: '수련회', difficulty: 'easy' },
  { id: 's2b', stageId: 2, kind: 'text', prompt: '추억 문제2', answer: '체육대회', difficulty: 'normal' },
  { id: 's3a', stageId: 3, kind: 'text', prompt: '마지막 문제', answer: 'X', difficulty: 'hard' },
];

export const ctxSelect: GameContext = { participants: P, questions: QS, stages: SELECT_STAGES, config: TEST_CONFIG };
