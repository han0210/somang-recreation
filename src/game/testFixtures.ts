import { DEFAULT_CONFIG, STAGES } from './config';
import type { GameContext, Participant, Question } from './types';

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

export const ctx: GameContext = { participants: P, questions: Q, stages: STAGES, config: DEFAULT_CONFIG };
