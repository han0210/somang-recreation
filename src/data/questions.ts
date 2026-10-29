/**
 * 데모용 문제 (가상 내용). 실제 문제는 행사 전에 이 파일(또는 이후 관리 화면)로 등록한다.
 * 스테이지1 이름 문제의 정답 이름은 마스킹 규칙(3글자 중 2글자 무작위 가림)이 자동 적용된다.
 */
import type { Question } from '../game/types';

export const DEMO_QUESTIONS: Question[] = [
  { id: 's1-q1', stageId: 1, kind: 'name', difficulty: 'easy', prompt: '새 직장에 잘 적응하도록 기도 부탁한 영혼은?', answer: '최은혜' },
  { id: 's1-q2', stageId: 1, kind: 'name', difficulty: 'normal', prompt: '가족의 건강을 위해 기도 부탁한 영혼은?', answer: '박소망' },
  { id: 's1-q3', stageId: 1, kind: 'name', difficulty: 'hard', prompt: '시험 합격을 위해 기도 부탁한 영혼은?', answer: '정믿음' },
  { id: 's2-q1', stageId: 2, kind: 'text', difficulty: 'easy', prompt: '올해 여름 수련회 장소는 어디였을까요?', answer: '강원도 평창', hints: ['산이 많은 곳', '동계올림픽'] },
  { id: 's2-q2', stageId: 2, kind: 'text', difficulty: 'normal', prompt: '봄 소풍 때 가장 많이 먹은 간식은?', answer: '떡볶이', hints: ['빨간색', '분식'] },
  { id: 's2-q3', stageId: 2, kind: 'text', difficulty: 'hard', prompt: '청년회 단체 사진에서 맨 앞줄 가운데에 앉은 사람은?', answer: '회장님', hints: ['임원'] },
  { id: 's3-q1', stageId: 3, kind: 'text', difficulty: 'normal', prompt: '보스의 첫 번째 질문! 올해 청년회 표어는?', answer: '함께 걷는 길' },
  { id: 's3-q2', stageId: 3, kind: 'text', difficulty: 'hard', prompt: '보스의 두 번째 질문! 올해 청년회 모임은 총 몇 번?', answer: '24번' },
  { id: 's3-q3', stageId: 3, kind: 'text', difficulty: 'hard', prompt: '마지막 일격! 소망부 이름의 뜻은?', answer: '소망을 품은 공동체' },
];
