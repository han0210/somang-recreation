/**
 * 공식 Stage 3 「사라진 종착역」 대본 조립 (콘텐츠 도구·테스트용, 순수 함수).
 *
 * 이야기 뼈대(12단계·3챕터, private/stage3-story.json) + ROOM 1~3 설정(private/stage3-room1·2·3.json)
 * → EscapeScript. 방 퍼즐은 각 방 모듈의 build*Puzzles로 만든다 (withPhotoRoom / withSeasonsRoom / withFinalRoom).
 * 정답이 들어 있으므로 결과는 서버 전용 콘텐츠(game_content)로만 등록한다.
 */
import { APPROVED_STAGE_TITLES } from './stageNames';
import { validateEscapeScript, withFinalRoom, withPhotoRoom, withSeasonsRoom } from './escape';
import type { EscapeChapter, EscapeScript, EscapeStep } from './escapeTypes';
import type { FinalRoom } from './finalRoom';
import type { PhotoRoom } from './photoRoom';
import type { SeasonsRoom } from './seasonsRoom';
import type { GameContext } from './types';

export interface Stage3Story {
  id: string;
  title: string;
  subtitle?: string;
  steps: EscapeStep[];
  chapters: EscapeChapter[];
  photoCountdownMs?: number;
}

export interface Stage3Rooms {
  room1: PhotoRoom;
  room2: SeasonsRoom;
  room3: FinalRoom;
}

/** 이야기 뼈대 + 세 방 → 대본. 방이 가리키는 챕터가 이야기에 없으면 검사에서 오류가 난다 */
export function buildStage3Script(story: Stage3Story, rooms: Stage3Rooms): EscapeScript {
  let script: EscapeScript = {
    id: story.id, title: story.title, steps: story.steps, chapters: story.chapters,
    objects: [], evidence: [], puzzles: [],
    ...(story.photoCountdownMs ? { photoCountdownMs: story.photoCountdownMs } : {}),
  };
  script = withPhotoRoom(script, rooms.room1);
  script = withSeasonsRoom(script, rooms.room2);
  script = withFinalRoom(script, rooms.room3);
  return script;
}

/**
 * 콘텐츠의 Stage 3를 방탈출로 바꾼다: 스테이지 3 모드 escape·승인된 이름, Stage 3 데모 퀴즈 문제 제거, 대본 연결.
 * 대본에 오류가 있으면 예외 (대체 대본을 만들지 않음).
 */
export function withStage3Escape<T extends Pick<GameContext, 'stages' | 'questions'> & { escape?: EscapeScript }>(content: T, script: EscapeScript, subtitle = '마지막 방탈출'): T {
  const report = validateEscapeScript(script);
  if (report.errors.length) throw new Error(`Stage 3 대본 오류:\n${report.errors.join('\n')}`);
  return {
    ...content,
    stages: content.stages.map((s) => (s.id === 3 ? { ...s, title: APPROVED_STAGE_TITLES[3], subtitle, mode: 'escape' as const, briefing: undefined } : s)),
    questions: content.questions.filter((q) => q.stageId !== 3),
    escape: script,
  };
}
