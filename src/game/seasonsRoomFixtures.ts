/**
 * 장치 방(ROOM 2 사계절의 봉인) 테스트 전용 설정. 사진 주소·계절 대응은 가상이다 (실제 사진 아님).
 * 정답: 겨울(p1) → 봄(p2) → 여름(p3) → 가을(p4), 메달 회전 1·2·1·3 → 비밀번호 1213.
 */
import { withSeasonsRoom } from './escape';
import { TEST_SCRIPT } from './escapeFixtures';
import { ctxPhotoRoom } from './photoRoomFixtures';
import type { SeasonsRoom } from './seasonsRoom';
import type { GameContext } from './types';

export const TEST_SEASONS_ROOM: SeasonsRoom = {
  id: 'room2',
  chapterId: 'ch2',
  title: '[테스트] 사계절의 봉인',
  photos: [
    { id: 'p1', url: '/test/photo-a.png', season: 'winter', status: 'verified' },
    { id: 'p2', url: '/test/photo-b.png', season: 'spring', status: 'verified' },
    { id: 'p3', url: '/test/photo-c.png', season: 'summer', status: 'verified' },
    { id: 'p4', url: '/test/photo-d.png', season: 'autumn', status: 'verified' },
  ],
  solutionOrder: ['winter', 'spring', 'summer', 'autumn'],
  startPhotoOrder: ['p3', 'p1', 'p4', 'p2'],
  startSymbols: ['summer', 'autumn', 'winter', 'spring'],
  photoClue: '계절은 반복되지만, 모든 기억이 봄에서 시작되는 것은 아니다.',
  medallions: [
    { season: 'winter', start: 3, target: 0 },
    { season: 'spring', start: 2, target: 0 },
    { season: 'summer', start: 3, target: 0 },
    { season: 'autumn', start: 1, target: 0 },
  ],
  medallionClue: '네 개의 문양이 모두 바로 서고 홈이 하나로 이어질 때, 처음부터 돌린 횟수가 길이 된다.',
  lockClue: '봉인을 풀기 위해 메달을 몇 번씩 돌렸는가.',
  password: '1213',
  hints: { photos: ['h1', 'h2', 'h3'], medallions: ['m1', 'm2', 'm3'], lock: ['l1', 'l2', 'l3'] },
  evidenceIds: ['e-sign'], // 테스트 대본의 챕터 간 단서 연결 규칙용 (가상)
};

/** 챕터 1 = ROOM 1(사진 추리), 챕터 2 = ROOM 2(장치) */
export const ctxRooms: GameContext = { ...ctxPhotoRoom, escape: withSeasonsRoom(ctxPhotoRoom.escape!, TEST_SEASONS_ROOM) };
export { TEST_SCRIPT };
