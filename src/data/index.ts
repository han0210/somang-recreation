import { DEFAULT_CONFIG, STAGES } from '../game/config';
import type { GameContext, StageMeta } from '../game/types';
import { DEMO_PARTICIPANTS } from './participants';
import { DEMO_QUESTIONS } from './questions';

/** 데모 Stage 1: 십자말 (가상 낱말 6개, 4열 × 7행) + 미션 브리핑 */
const DEMO_STAGE1: StageMeta = {
  id: 1, title: 'CROSSWORD', subtitle: '함께 푸는 기도의 십자말', mode: 'crossword', board: { rows: 7, cols: 4 },
  briefing: { headline: '막혀버린 숲길!', lines: ['구원열차가 장애물에 막혀 멈췄습니다.', '6개의 낱말퀴즈를 모두 완성해 길을 열어주세요!'] },
};

/**
 * Stage 2 기억의 도서관: 순서대로 진행하는 4지선다 퀴즈쇼 + 미션 브리핑 (문구는 LOBBY_GAME_FLOW.md 1.6 그대로).
 * 마지막 문제의 정답 공개 후 「다음」을 누르면 기억의 문이 열리고 단계 사이 로비로 이동한다 (engine NEXT_QUESTION clears).
 */
const DEMO_STAGE2: StageMeta = {
  id: 2, title: 'SPEED QUIZ', subtitle: '청년회 추억 퀴즈', mode: 'sequence',
  briefing: { headline: '잠겨버린 기억의 문', lines: ['구원열차가 거대한 도서관의 닫힌 문 앞에 멈췄습니다.', '소망부의 추억이 담긴 퀴즈를 풀어 기억의 문을 열어주세요!'] },
};

/** 현재 게임에서 사용하는 정적 데이터 묶음 */
export const GAME_CONTEXT: GameContext = {
  participants: DEMO_PARTICIPANTS,
  questions: DEMO_QUESTIONS,
  stages: STAGES.map((s) => (s.id === 1 ? DEMO_STAGE1 : s.id === 2 ? DEMO_STAGE2 : s)),
  config: DEFAULT_CONFIG,
};
