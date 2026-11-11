/**
 * 마지막 방(ROOM 3) 테스트 전용 설정. 회로 목표는 가상 값이다 (실제 목표는 private/stage3-room3.json).
 * 왼쪽 hope 4526, 오른쪽 start 3521 (각 0–7, 8단 밸브). 가운데 HOPE 고리는 고정 규칙 (안쪽 6 · 바깥쪽 7, 3클릭)
 */
import { withFinalRoom } from './escape';
import type { FinalRoom } from './finalRoom';
import { ctxRooms } from './seasonsRoomFixtures';
import type { GameContext } from './types';

export const TEST_FINAL_ROOM: FinalRoom = {
  id: 'room3',
  chapterId: 'ch3',
  title: '[테스트] 마지막 약속',
  locks: [
    { id: 'hope', title: '소망의 봉인', clue: '소망은 어디에?', code: '4526', recordLabel: '소망의 기록' },
    { id: 'start', title: '시작의 봉인', clue: '처음은 언제?', code: '3521', recordLabel: '시작의 기록' },
  ],
  hopeClue: '[테스트] 세 번 돌려 HOPE를 바로 세워라.',
  invitation: { title: '[테스트] 초대', message: '첫 줄\n둘째 줄', call: '함께해요!' },
  hints: { locks: { hope: ['ha'], start: ['hs'] }, hope: ['h1', 'h2', 'h3'] },
  evidenceIds: ['e-clock', 'e-photo'], // 테스트 대본의 챕터 간 단서 연결 규칙용 (가상)
};

/** 챕터 1 = ROOM 1, 챕터 2 = ROOM 2, 챕터 3 = ROOM 3 */
export const ctxAllRooms: GameContext = { ...ctxRooms, escape: withFinalRoom(ctxRooms.escape!, TEST_FINAL_ROOM) };
