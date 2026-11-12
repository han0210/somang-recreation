/**
 * STAGE 2 「기억의 도서관」 프로젝터 미리보기 상태 (#/stage2). 서버·세션과 무관한 가상 공개 상태.
 *
 * - 이름은 가상(Stage 1 미리보기와 같은 20명), 문제·보기·정답은 「[미리보기]」 표시가 붙은 가상 문장이다. 실제 문제은행은 쓰지 않는다.
 * - 캐릭터: 승인 테스트 스프라이트(64·128 두 크기)를 몇 자리에 돌려 쓰고, 나머지는 기본 픽셀 아바타 → 두 경우의 크기·자리를 함께 확인.
 * - 브리핑 문구는 데모 데이터(src/data/index.ts DEMO_STAGE2)와 같다.
 * - TOP 5 확인용: 2위 공동(같은 은관), 긴 이름(가림 뒤에도 긴 이름), 「TOP 5 · 3명」 단계는 순위 대상 3명.
 */
import type { PublicParticipant, PublicQuestion, PublicView } from '../game/publicView';
import { previewParticipants } from './stage1PreviewState';

/** 승인 스프라이트를 둘 자리 (좌석 번호 → 그림). 나머지는 기본 아바타 */
const SPRITES = [
  // 2026-11-12: 도트 강도 완화 설정(cast-b128-p64-avg-v2) 그림. 이혜진은 새 승인본 기준
  '/assets/characters/test/kim-ha-seon-idle-b128avg-v02-128x128.png',
  '/assets/characters/test/lee-hye-jin-idle-b128avg-v03-128x128.png',
  '/assets/characters/test/yoo-young-hoon-idle-v1-64x64.png',
  '/assets/characters/test/ban-ye-seon-idle-v1-64x64.png',
];
const SPRITE_SEATS = [0, 2, 4, 6, 8, 11, 13, 15, 17, 19];

/** 미리보기 점수: 1위 1명, 2위 공동 2명, 그 밖은 기존 미리보기 점수 */
const POINTS: Record<string, number> = { p0: 800, p11: 700, p2: 700, p13: 600, p4: 500 };
/** 긴 이름 확인용 (가상) */
const LONG_NAME: Record<string, string> = { p13: '제임스앤더슨' };

export function stage2PreviewParticipants(count = 20, points: Record<string, number> = {}): PublicParticipant[] {
  const all = previewParticipants({ ...POINTS, ...points }).map((p, i) => {
    const k = SPRITE_SEATS.indexOf(i);
    const named = LONG_NAME[p.id] ? { ...p, name: LONG_NAME[p.id]! } : p;
    return k < 0 ? named : { ...named, avatar: { ...named.avatar, idleSprite: SPRITES[k % SPRITES.length] } };
  });
  // 형제·자매를 번갈아 count명 (적은 인원 확인용)
  const brothers = all.filter((p) => p.group === 'brother'), sisters = all.filter((p) => p.group === 'sister');
  return [...brothers.slice(0, Math.ceil(count / 2)), ...sisters.slice(0, Math.floor(count / 2))];
}

/** 공개 순위와 같은 모양 (점수 높은 순, 같은 점수 = 같은 순위 1-1-3). eligible: 순위 대상 수 제한 (5명 미만 확인용) */
export function previewRanking(participants: PublicParticipant[], eligible = participants.length): PublicParticipant[] {
  const pool = [...participants].sort((a, b) => b.points - a.points || a.seat - b.seat).slice(0, eligible);
  return pool.map((p) => ({ ...p, rank: 1 + pool.filter((o) => o.points > p.points).length }));
}

const q = (over: Partial<PublicQuestion>): PublicQuestion => ({
  id: 'pq', kind: 'text', prompt: '', difficulty: 'normal', points: 100, hints: [], hintsRevealed: 0, maxHints: 0, ...over,
} as PublicQuestion);

function view(over: Partial<PublicView>): PublicView {
  const v = {
    phase: 'playing', questionIndex: 3, totalQuestions: 10, stageMode: 'sequence', numberInStage: 4, stageQuestionCount: 10,
    revealedQuestionIds: [], revealedInStage: 3, timer: null, timerDefaultMs: 30000, question: null, answer: null,
    participants: stage2PreviewParticipants(), ranking: [], boss: null, escape: null, stagePhase: 'playing', clearedStageIds: [1],
    crossword: null, clearedCrossword: null, transit: null,
    stage: {
      id: 2, title: 'SPEED QUIZ', subtitle: '청년회 추억 퀴즈', mode: 'sequence',
      briefing: { headline: '잠겨버린 기억의 문', lines: ['소망호가 거대한 도서관의 닫힌 문 앞에 멈췄습니다.', '소망부의 추억이 담긴 퀴즈를 풀어 기억의 문을 열어주세요!'] },
    },
    ...over,
  } as PublicView;
  return { ...v, ranking: v.ranking.length ? v.ranking : previewRanking(v.participants) };
}

const SHORT = q({ id: 'short', prompt: '[미리보기] 소망부 바자회에서 가장 많은 물건을 산 부서원은 누구일까요?' });
const CHOICE = q({ id: 'choice', prompt: '[미리보기] 다음 중 소망부가 함께 다녀온 여름 수련회 장소는 어디일까요?', choices: ['푸른 숲 수양관', '바닷가 기도원', '산들 캠프장', '별빛 수련원'] });
const LONG_PROMPT = '[미리보기] 여름 수련회 둘째 날 저녁 집회가 끝난 뒤 소망부 청년들이 함께 모여 늦은 밤까지 찬양하고 서로의 이야기를 나누며 기도했던 그 특별한 시간을 우리는 무엇이라고 불렀을까요?';
const LONG_CHOICE = q({ id: 'long', prompt: LONG_PROMPT, choices: ['한밤의 찬양과 나눔 기도회', '별빛 아래 이야기 모임과 간식 시간', '새벽 산책 후 함께한 묵상 나눔', '모닥불 곁 감사 편지 쓰기'] });
const LONG_SHORT = q({ id: 'longshort', prompt: LONG_PROMPT });
const IMAGE_URL = '/assets/stage2/v1/stage2-library-background-v1.png';
const IMAGE_CHOICE = q({ id: 'img', kind: 'image', prompt: '[미리보기] 이 사진은 어느 행사에서 찍은 것일까요?', imageUrl: IMAGE_URL, choices: ['가을 체육대회', '성탄 발표회', '여름 수련회', '새해 예배'] });
const IMAGE_SHORT = q({ id: 'imgshort', kind: 'image', prompt: '[미리보기] 사진 속 장소의 이름은 무엇일까요?', imageUrl: IMAGE_URL });

/** 도착 연출 미리보기에서 「게임 시작」 뒤 보여 줄 진행 상태 (첫 문제) */
export const STAGE2_PREVIEW_PLAYING = view({ question: SHORT, numberInStage: 1 });

/** intro: 도착·시작 전환을 실제 시간대로 (누른 순간 = 브리핑 진입, 「▶ 게임 시작」 = 시작 시각) */
export const STAGE2_PREVIEW_STEPS: { label: string; view: PublicView; clear?: boolean; intro?: boolean }[] = [
  { label: '도착 → 시작', view: view({ stagePhase: 'briefing', question: null }), intro: true },
  { label: 'A 도착', view: view({ stagePhase: 'briefing', question: null }) },
  { label: '주관식 · 대기', view: view({ question: SHORT }) },
  { label: '주관식 · 정답', view: view({ question: SHORT, answer: '김하늘' }) },
  { label: '객관식 · 대기', view: view({ question: CHOICE, numberInStage: 5 }) },
  { label: '객관식 · 정답', view: view({ question: CHOICE, numberInStage: 5, answer: '산들 캠프장' }) },
  { label: '+100점', view: view({ question: CHOICE, numberInStage: 5, answer: '산들 캠프장', participants: stage2PreviewParticipants(20, { p2: 300, p13: 400 }) }) },
  { label: '긴 문제 · 객관식', view: view({ question: LONG_CHOICE, numberInStage: 6 }) },
  { label: '긴 문제 · 주관식', view: view({ question: LONG_SHORT, numberInStage: 7, answer: '한밤의 찬양과 나눔 기도회 (별빛 나눔의 밤)' }) },
  { label: '이미지 · 보기', view: view({ question: IMAGE_CHOICE, numberInStage: 8 }) },
  { label: '이미지 · 주관식', view: view({ question: IMAGE_SHORT, numberInStage: 9 }) },
  { label: '타이머 진행', view: view({ question: SHORT, timer: { durationMs: 30000, elapsedMs: 8000, runningSince: null } }) },
  { label: '7명', view: view({ question: SHORT, participants: stage2PreviewParticipants(7) }) },
  { label: 'TOP 5 · 3명', view: view({ question: SHORT, ranking: previewRanking(stage2PreviewParticipants(), 3) }) },
  { label: 'C 완료', view: view({}), clear: true },
];
