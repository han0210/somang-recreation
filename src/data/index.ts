import { DEFAULT_CONFIG, STAGES } from '../game/config';
import type { GameContext } from '../game/types';
import { DEMO_PARTICIPANTS } from './participants';
import { DEMO_QUESTIONS } from './questions';

/** 현재 게임에서 사용하는 정적 데이터 묶음 */
export const GAME_CONTEXT: GameContext = {
  participants: DEMO_PARTICIPANTS,
  questions: DEMO_QUESTIONS,
  stages: STAGES,
  config: DEFAULT_CONFIG,
};
