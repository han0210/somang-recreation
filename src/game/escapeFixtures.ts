/**
 * Stage 3(사라진 종착역) 테스트 전용 대본. 모든 내용은 가상이며 실제 교회·멤버 정보가 아니다.
 * 12단계 흐름: 이동 → 장애물1 → 챕터1 조사 → 해결 → 이동 → 장애물2 → 챕터2 조사 → 해결 → 이동 → 장애물3 → 챕터3 조사 → 엔딩
 */
import { STAGES } from './config';
import { TEST_CONFIG } from './testFixtures';
import type { EscapeScript } from './escapeTypes';
import { P } from './testFixtures';
import type { GameContext, Question, StageMeta } from './types';

export const TEST_SCRIPT: EscapeScript = {
  id: 'test-script',
  title: '테스트 대본',
  steps: [
    { id: 's01', kind: 'travel', title: '출발', narration: '열차가 출발한다.' },
    { id: 's02', kind: 'obstacle', chapterId: 'ch1', title: '장애물1', narration: '신호가 멈췄다.' },
    { id: 's03', kind: 'investigation', chapterId: 'ch1', title: '챕터1', narration: '역을 조사한다.' },
    { id: 's04', kind: 'resolution', chapterId: 'ch1', title: '해결1', narration: '신호 복구.' },
    { id: 's05', kind: 'travel', title: '이동', narration: '다시 출발.' },
    { id: 's06', kind: 'obstacle', chapterId: 'ch2', title: '장애물2', narration: '터널이 막혔다.' },
    { id: 's07', kind: 'investigation', chapterId: 'ch2', title: '챕터2', narration: '터널을 조사한다.' },
    { id: 's08', kind: 'resolution', chapterId: 'ch2', title: '해결2', narration: '터널이 열렸다.' },
    { id: 's09', kind: 'travel', title: '이동', narration: '종착역으로.' },
    { id: 's10', kind: 'obstacle', chapterId: 'ch3', title: '장애물3', narration: '종착역이 봉인됐다.' },
    { id: 's11', kind: 'investigation', chapterId: 'ch3', title: '챕터3', narration: '모든 단서를 잇는다.' },
    { id: 's12', kind: 'ending', title: '도착', narration: '종착역에 도착했다.' },
  ],
  chapters: [
    { id: 'ch1', order: 1, title: '챕터1', obstacle: '고장 난 신호', difficultyLabel: '초급~중급' },
    { id: 'ch2', order: 2, title: '챕터2', obstacle: '봉인된 터널', difficultyLabel: '중급~상급' },
    { id: 'ch3', order: 3, title: '챕터3', obstacle: '봉인된 종착역', difficultyLabel: '상급~최상급' },
  ],
  objects: [
    { id: 'o-clock', chapterId: 'ch1', label: '시계', evidenceIds: ['e-clock'] },
    { id: 'o-note', chapterId: 'ch1', label: '수첩', evidenceIds: ['e-note', 'e-sign'] },
    { id: 'o-photo', chapterId: 'ch2', label: '사진', evidenceIds: ['e-photo'] },
    { id: 'o-map', chapterId: 'ch3', label: '지도', evidenceIds: ['e-map'] },
  ],
  evidence: [
    { id: 'e-clock', chapterId: 'ch1', objectId: 'o-clock', title: '멈춘 시계', content: '9시 15분', origin: 'story' },
    { id: 'e-note', chapterId: 'ch1', objectId: 'o-note', title: '수첩', content: '시계를 믿어라', origin: 'story' },
    { id: 'e-sign', chapterId: 'ch1', objectId: 'o-note', title: '찢어진 쪽지', content: '네 자리', origin: 'story' },
    { id: 'e-photo', chapterId: 'ch2', objectId: 'o-photo', title: '사진', content: '[임시] 행사 사진', origin: 'placeholder' },
    { id: 'e-poster', chapterId: 'ch2', title: '포스터', content: '순서를 지켜라', origin: 'story' },
    { id: 'e-map', chapterId: 'ch3', objectId: 'o-map', title: '노선도', content: '세 구간', origin: 'story' },
  ],
  puzzles: [
    {
      id: 'p1', chapterId: 'ch1', type: 'code', title: '신호 암호', prompt: '네 자리 암호는?',
      evidenceIds: ['e-clock', 'e-note'], acceptedAnswers: ['0915'],
      hints: ['시계를 보세요', '수첩이 시계를 가리킵니다', '시각을 숫자로'], solutionPath: ['수첩→시계', '9:15→0915'],
    },
    {
      id: 'p2a', chapterId: 'ch2', type: 'ordering', title: '사진 순서', prompt: '순서는?',
      evidenceIds: ['e-photo', 'e-sign'], acceptedAnswers: ['B-A-C'], major: false,
      hints: ['날짜를 보세요'], solutionPath: ['날짜 비교', '정렬', '쪽지 확인'],
    },
    {
      id: 'p2b', chapterId: 'ch2', type: 'sequence', title: '문양', prompt: '문양 순서는?', requiresPuzzleIds: ['p2a'],
      evidenceIds: ['e-poster'], acceptedAnswers: ['△○□☆'],
      hints: ['포스터', '사진 순서와 연결', '첫 문양은 △'], solutionPath: ['1', '2', '3'],
    },
    {
      id: 'p3', chapterId: 'ch3', type: 'deduction', title: '마지막 장치', prompt: '종착역의 이름은?',
      evidenceIds: ['e-map', 'e-clock', 'e-photo'], acceptedAnswers: ['소망역', '소망 역'],
      hints: ['노선도', '시계와 사진', '세 단서를 합치세요'], solutionPath: ['1', '2', '3', '4', '5'],
    },
  ],
};

/** Stage 3을 escape 모드로 둔 컨텍스트. 1·2스테이지는 순차형 문제 1개씩 */
export const ESCAPE_STAGES: StageMeta[] = STAGES.map((s) => (s.id === 3 ? { ...s, mode: 'escape' as const } : s));
const QE: Question[] = [
  { id: 'a1', stageId: 1, kind: 'text', prompt: '문제1', answer: '하나', difficulty: 'easy' },
  { id: 'a2', stageId: 2, kind: 'text', prompt: '문제2', answer: '둘', difficulty: 'normal' },
];
export const ctxEscape: GameContext = {
  participants: P, questions: QE, stages: ESCAPE_STAGES, config: TEST_CONFIG, escape: TEST_SCRIPT,
};
