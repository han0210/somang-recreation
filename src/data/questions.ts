/**
 * 데모용 문제 (가상 내용). 실제 문제는 행사 전에 이 파일(또는 이후 관리 화면)로 등록한다.
 * Stage 1은 데모 십자말(가상)이다. 판 크기는 config.ts의 STAGES[0].board.
 */
import type { CrosswordDirection, Difficulty, Question } from '../game/types';

/** [ID, 번호, 방향, 행, 열, 정답, 문제, 난이도, 보기 4개] — 판 4열 × 7행, 묶음 2개 */
const DEMO_CROSSWORD: Array<[string, number, CrosswordDirection, number, number, string, string, Difficulty, string[]]> = [
  ['s1-d1', 1, 'across', 0, 0, '다윗', '물맷돌로 골리앗을 이긴 소년은? (데모)', 'easy', ['사울', '다윗', '요셉', '이삭']],
  ['s1-d2', 1, 'down', 0, 0, '다니엘', '사자 굴에서 지켜진 선지자는? (데모)', 'normal', ['에스겔', '사무엘', '이사야', '다니엘']],
  ['s1-d3', 2, 'across', 2, 0, '엘리야', '갈멜산에서 불의 응답을 받은 선지자는? (데모)', 'normal', ['엘리야', '엘리사', '오바댜', '스바냐']],
  ['s1-d4', 3, 'down', 2, 2, '야곱', '형 에서의 장자권을 얻은 동생은? (데모)', 'easy', ['이삭', '요셉', '야곱', '에서']],
  ['s1-d5', 4, 'across', 5, 0, '모세', '홍해 앞에서 지팡이를 든 지도자는? (데모)', 'easy', ['아론', '모세', '갈렙', '노아']],
  ['s1-d6', 5, 'down', 5, 1, '세례', '요단강에서 요한이 베푼 것은? (데모)', 'normal', ['성찬', '할례', '안식', '세례']],
];

export const DEMO_QUESTIONS: Question[] = [
  // Stage 1 데모 십자말 (가상 문제, 성경 낱말만). 실제 판은 비공개 콘텐츠로 서버에 등록한다 (stage1Crossword.ts)
  ...DEMO_CROSSWORD.map(([id, number, direction, row, col, answer, prompt, difficulty, choices]) => ({
    id, stageId: 1 as const, kind: 'crossword' as const, prompt, answer, difficulty, points: 100,
    crossword: { number, direction, row, col }, choices,
  })),
  { id: 's2-q1', stageId: 2, kind: 'text', difficulty: 'easy', prompt: '올해 여름 수련회 장소는 어디였을까요? (데모)', answer: '강원도 평창', hints: ['산이 많은 곳', '동계올림픽'], choices: ['충남 태안', '강원도 평창', '경기 가평', '전북 무주'] },
  { id: 's2-q2', stageId: 2, kind: 'text', difficulty: 'normal', prompt: '봄 소풍 때 가장 많이 먹은 간식은? (데모)', answer: '떡볶이', hints: ['빨간색', '분식'], choices: ['김밥', '순대', '떡볶이', '어묵'] },
  { id: 's2-q3', stageId: 2, kind: 'text', difficulty: 'hard', prompt: '청년회 단체 사진에서 맨 앞줄 가운데에 앉은 사람은? (데모)', answer: '회장님', hints: ['임원'], choices: ['총무님', '서기님', '부회장님', '회장님'] },
  { id: 's3-q1', stageId: 3, kind: 'text', difficulty: 'normal', prompt: '보스의 첫 번째 질문! 올해 청년회 표어는?', answer: '함께 걷는 길' },
  { id: 's3-q2', stageId: 3, kind: 'text', difficulty: 'hard', prompt: '보스의 두 번째 질문! 올해 청년회 모임은 총 몇 번?', answer: '24번' },
  { id: 's3-q3', stageId: 3, kind: 'text', difficulty: 'hard', prompt: '마지막 일격! 소망부 이름의 뜻은?', answer: '소망을 품은 공동체' },
];
