/**
 * 사진 추리 방 테스트 전용 설정. 모든 이름·위치는 가상이며 실제 교회·멤버 정보가 아니다.
 * 가면 5개, 해답 유일 (가=1, 나=2, 다=3, 라=4, 마=5), 숫자 묶음 {2,6,8,1,6} (6 중복).
 */
import { ctxEscape, TEST_SCRIPT } from './escapeFixtures';
import { withPhotoRoom } from './escape';
import type { PhotoRoom } from './photoRoom';
import type { GameContext } from './types';

const V = 'verified' as const;

export const TEST_ROOM: PhotoRoom = {
  id: 'room1',
  chapterId: 'ch1',
  title: '[테스트] 가려진 단체사진',
  maskedPhotoUrl: '/test/masked.png',
  revealedPhotoUrl: '/test/original-secret.png',
  photoSize: { w: 1600, h: 1000 },
  numbering: '앞줄부터, 같은 줄은 왼쪽부터',
  names: ['테스트라', '테스트가', '테스트마', '테스트다', '테스트나'],
  masks: [
    { no: 1, rect: { x: 0.10, y: 0.70, w: 0.08, h: 0.12 }, answer: '테스트가', digit: 6, facts: { row: 1, holds: ['꽃다발'], neighbors: ['기준1'] }, status: V },
    { no: 2, rect: { x: 0.40, y: 0.70, w: 0.08, h: 0.12 }, answer: '테스트나', digit: 1, facts: { row: 1, holds: [], neighbors: ['기준2'] }, status: V },
    { no: 3, rect: { x: 0.20, y: 0.45, w: 0.08, h: 0.12 }, answer: '테스트다', digit: 2, facts: { row: 2, holds: ['팻말'], neighbors: ['기준3'] }, status: V },
    { no: 4, rect: { x: 0.50, y: 0.45, w: 0.08, h: 0.12 }, answer: '테스트라', digit: 6, facts: { row: 2, holds: [], neighbors: [] }, status: V },
    { no: 5, rect: { x: 0.70, y: 0.20, w: 0.08, h: 0.12 }, answer: '테스트마', digit: 8, facts: { row: 3, holds: [], neighbors: ['기준1'] }, status: V },
  ],
  clues: [
    { id: 'c1', text: '테스트가는 꽃다발을 들고 있다.', rules: [{ kind: 'holds', name: '테스트가', object: '꽃다발' }], status: V, sourceRef: '테스트' },
    { id: 'c2', text: '테스트다는 팻말을 들고 있다.', rules: [{ kind: 'holds', name: '테스트다', object: '팻말' }], status: V, sourceRef: '테스트' },
    { id: 'c3', text: '테스트나는 기준2 바로 옆에 있다.', rules: [{ kind: 'neighbor', name: '테스트나', of: '기준2' }], status: V, sourceRef: '테스트' },
    { id: 'c4', text: '테스트라는 둘째 줄에 있다.', rules: [{ kind: 'row', name: '테스트라', row: 2 }], status: V, sourceRef: '테스트' },
    { id: 'c5', text: '테스트가는 테스트나보다 왼쪽에 있다.', rules: [{ kind: 'leftOf', name: '테스트가', other: '테스트나' }], status: V, sourceRef: '테스트' },
  ],
  password: {
    answer: '26816',
    hints: ['숫자는 어떤 특별한 날짜를 나타냅니다.', '이 사진이 촬영된 날을 떠올려 보세요.', '연도는 두 자리, 월은 한 자리, 일은 두 자리입니다.'],
    finalClue: '흩어진 다섯 개의 숫자 속에 우리가 함께했던 하루가 남아 있다. 그날의 기억을 되찾아 문을 열어라.',
  },
};

/** 테스트 대본의 챕터 1 퍼즐을 사진 방으로 바꾼 컨텍스트 */
export const ctxPhotoRoom: GameContext = { ...ctxEscape, escape: withPhotoRoom(TEST_SCRIPT, TEST_ROOM) };
