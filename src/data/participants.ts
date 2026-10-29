/**
 * 데모용 참가자 명단 (가상 인물). 실제 행사 전에는 동의받은 명단으로 교체한다.
 * 얼굴 픽셀아트가 준비되면 avatar.faceImage에 경로(예: 'faces/p01.png')를 넣는다.
 */
import type { GlassesStyle, HairStyle, Participant } from '../game/types';

const NAMES = [
  '김민준', '이서연', '박지훈', '최수아', '정하준', '강지우', '조서준', '윤하은', '장도윤', '임지민',
  '한예준', '오채원', '서시우', '신유나', '권주원', '황다은', '안건우', '송소율', '류현우', '홍예린',
];
const HAIRS: HairStyle[] = ['short', 'long', 'buzz', 'bob', 'short', 'ponytail', 'curly', 'long', 'short', 'bob'];
const GLASSES: GlassesStyle[] = ['none', 'none', 'round', 'none', 'square', 'none', 'none', 'round'];

export const DEMO_PARTICIPANTS: Participant[] = NAMES.map((name, i) => ({
  id: `p${String(i + 1).padStart(2, '0')}`,
  name,
  seat: i,
  avatar: {
    skin: i % 3,
    hairStyle: HAIRS[i % HAIRS.length]!,
    hairColor: (i * 3) % 4,
    glasses: GLASSES[i % GLASSES.length]!,
    shirt: (i * 7) % 10,
  },
}));
