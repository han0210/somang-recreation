/**
 * 마지막 방(ROOM 3 소망호 이중 보안 해킹) 테스트 전용 설정. 규칙·코드(A 1213 · B 1121)는 승인 요구사항과 같고,
 * 문구는 [테스트] 표시가 붙은 가상 문장이다 (실제 설정은 private/stage3-room3.json).
 */
import { withFinalRoom } from './escape';
import type { FinalRoom } from './finalRoom';
import { ctxRooms } from './seasonsRoomFixtures';
import type { GameContext } from './types';

export const TEST_FINAL_ROOM: FinalRoom = {
  id: 'room3',
  chapterId: 'ch3',
  title: '[테스트] 마지막 약속',
  story: '[테스트] 소망호 제어 시스템이 잠겼습니다.',
  restoredText: '[테스트] 소망호 제어 시스템 복구 완료',
  circuits: [
    {
      id: 'a', label: 'A', title: '보안 회로 A — 잠긴 제어 장치', description: '[테스트] 네 자리 복구 코드를 찾으세요.',
      clues: ['코드는 숫자 1, 2, 3만 사용합니다.', '첫째 숫자와 셋째 숫자는 같습니다.', '둘째 숫자는 첫째 숫자보다 1 큽니다.', '넷째 숫자는 3입니다.', '네 숫자를 모두 더하면 7입니다.'],
      code: '1213', hints: ['[테스트] A 힌트 1', '[테스트] A 힌트 2'], nodes: [[0, 1], [0, 3], [1, 3], [2, 2]],
    },
    {
      id: 'b', label: 'B', title: '최종 목적지 설정', subtitle: 'DESTINATION AUTHENTICATION', description: '[테스트] 목적지가 2진수 인증으로 잠겼습니다.',
      clues: ['소망호의 최종 목적지 코드가 암호화되었습니다.', '두 개의 2진수를 10진수로 변환한 뒤, 순서대로 연결하여 네 자리 목적지 코드를 완성하세요.'],
      encoded: ['1011', '10101'], code: '1121',
      hints: ['2진수는 오른쪽부터 1, 2, 4, 8, 16의 자리값을 가집니다. 숫자 1이 있는 자리의 값만 더해 보세요.', '첫 번째 2진수는 11을 의미합니다. 두 번째 2진수를 해독하여 목적지 코드를 완성하세요.'],
      nodes: [[2, 1], [3, 1], [3, 3], [4, 3]],
    },
  ],
  grid: {
    size: 5, input: [0, 0], output: [4, 4], disabled: [[1, 1], [2, 4], [4, 0]],
    route: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3], [1, 2], [2, 2], [2, 1], [3, 1], [3, 2], [3, 3], [4, 3], [4, 4]],
  },
  hintCost: 25,
  invitation: { title: '[테스트] 초대', message: '첫 줄\n둘째 줄', call: '함께해요!' },
  evidenceIds: ['e-clock', 'e-photo'], // 테스트 대본의 챕터 간 단서 연결 규칙용 (가상)
};

/** 챕터 1 = ROOM 1, 챕터 2 = ROOM 2, 챕터 3 = ROOM 3 */
export const ctxAllRooms: GameContext = { ...ctxRooms, escape: withFinalRoom(ctxRooms.escape!, TEST_FINAL_ROOM) };
