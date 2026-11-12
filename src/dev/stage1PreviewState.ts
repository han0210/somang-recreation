/**
 * STAGE 1 「기도의 숲」 프로젝터 미리보기 상태 (#/stage1, 서버·세션과 무관).
 *
 * - 판 모양은 활성 21개 판 그대로(stage1PreviewBoard.json: 번호·방향·위치·길이만, 정답·문제 문장 없음).
 *   같은지 stage1PreviewState.test.ts가 활성 정의와 비교한다.
 * - 글자·문제 문장·보기·참가자 이름은 모두 가상 값이다 (화면 확인·스크린숏에 실제 정답·명단이 나오지 않게).
 * - 공개 상태 중 Stage1Screen·StageClearOverlay가 읽는 부분만 채운다 (나머지는 빈 값).
 */
import type { PublicCrossword, PublicParticipant, PublicView } from '../game/publicView';
import type { AvatarSpec } from '../game/types';
import BOARD from './stage1PreviewBoard.json';

type Entry = (typeof BOARD.entries)[number];
const SYLLABLES = [...'가나다라마바사아자차카타파하소망믿음사랑기도숲길빛'];
/** 칸마다 정해진 가상 글자 (가로·세로가 만나는 칸도 같은 글자) */
export const previewLetter = (row: number, col: number) => SYLLABLES[(row * 5 + col * 3) % SYLLABLES.length]!;

const covers = (e: Entry, row: number, col: number) =>
  e.direction === 'across' ? row === e.row && col >= e.col && col < e.col + e.length : col === e.col && row >= e.row && row < e.row + e.length;

/** 풀린 낱말 ID 목록 → 공개 십자말 (글자는 풀린 낱말이 지나는 칸만) */
export function previewCrossword(solvedIds: readonly string[], solvedBy: Record<string, string> = {}): PublicCrossword {
  const solved = new Set(solvedIds);
  const cells = new Map<string, { row: number; col: number; number: number | null; letter: string | null }>();
  for (const e of BOARD.entries) {
    for (let k = 0; k < e.length; k++) {
      const row = e.direction === 'across' ? e.row : e.row + k;
      const col = e.direction === 'across' ? e.col + k : e.col;
      const key = `${row},${col}`;
      const c = cells.get(key) ?? { row, col, number: null, letter: null };
      if (k === 0) c.number = e.number;
      cells.set(key, c);
    }
  }
  for (const c of cells.values()) {
    if (BOARD.entries.some((e) => solved.has(e.id) && covers(e, c.row, c.col))) c.letter = previewLetter(c.row, c.col);
  }
  return {
    rows: BOARD.rows, cols: BOARD.cols,
    entries: BOARD.entries.map((e) => ({
      id: e.id, number: e.number, direction: e.direction as 'across' | 'down', row: e.row, col: e.col, length: e.length,
      cluster: e.cluster, solved: solved.has(e.id), solvedBy: solved.has(e.id) ? solvedBy[e.id] ?? null : null,
    })),
    cells: [...cells.values()].sort((a, b) => a.row - b.row || a.col - b.col),
    solved: solved.size,
    total: BOARD.entries.length,
  };
}

const BROTHERS = ['김하늘', '이바다', '박구름', '최새벽', '정노을', '한들판', '윤시내', '오솔길', '강여름', '조가람'];
const SISTERS = ['서하얀', '임별빛', '신봄비', '문단비', '배이슬', '노을빛', '송하람', '유채원', '홍다솜', '안새봄'];
const avatar = (i: number): AvatarSpec => ({ skin: i % 3, hairStyle: (['short', 'long', 'bob', 'ponytail'] as const)[i % 4] as AvatarSpec['hairStyle'], hairColor: i % 4, glasses: 'none', shirt: i % 6 });

export function previewParticipants(points: Record<string, number> = {}): PublicParticipant[] {
  return [...BROTHERS.map((name, i) => ({ name, i, group: 'brother' as const })), ...SISTERS.map((name, i) => ({ name, i: i + 10, group: 'sister' as const }))]
    .map(({ name, i, group }) => ({
      id: `p${i}`, name, seat: i, avatar: avatar(i), boarded: true, points: points[`p${i}`] ?? (i % 5) * 100,
      rank: null, correctThisQuestion: false, group,
    }));
}

/** 미리보기 공개 상태 (Stage1Screen이 읽는 부분) */
function view(over: Partial<PublicView>): PublicView {
  return {
    phase: 'playing', questionIndex: -1, totalQuestions: 21, stageMode: 'crossword', numberInStage: 0, stageQuestionCount: 21,
    revealedQuestionIds: [], revealedInStage: 0, timer: null, timerDefaultMs: 30000, question: null, answer: null,
    participants: previewParticipants(), ranking: [], boss: null, escape: null, stagePhase: 'playing', clearedStageIds: [],
    crossword: previewCrossword([]), clearedCrossword: null, transit: null,
    stage: {
      id: 1, title: 'CROSSWORD', subtitle: '함께 푸는 기도의 십자말', mode: 'crossword', board: { rows: BOARD.rows, cols: BOARD.cols },
      briefing: { headline: '막혀버린 숲길!', lines: ['소망호가 장애물에 막혀 멈췄습니다.', '21개의 낱말퀴즈를 모두 완성해 길을 열어주세요!'] },
    },
    ...over,
  } as PublicView;
}

const byNo = (n: number, dir: 'across' | 'down') => BOARD.entries.find((e) => e.number === n && e.direction === dir)!.id;
/** 미리보기용으로 먼저 풀린 낱말 (교차 공개가 생기도록 고름) */
const EARLY = BOARD.entries.filter((e) => e.number % 3 === 0).map((e) => e.id);
/** 선택할 낱말: 먼저 풀린 낱말과 교차하는 첫 미해결 낱말 */
const SELECTED = BOARD.entries.find((e) => !EARLY.includes(e.id) && BOARD.entries.some((o) => EARLY.includes(o.id) && o.direction !== e.direction
  && Array.from({ length: e.length }, (_, k) => (e.direction === 'across' ? [e.row, e.col + k] : [e.row + k, e.col])).some(([r, c]) => covers(o, r!, c!))))!;
const CHOICES = ['김하늘', '이바다', '박구름', '최새벽'];
const SHORT = '[미리보기] 하늘에서 내려와 길을 비춘 것은?';
const LONG = '[미리보기] 오래 기다린 끝에 마침내 숲길을 열어 준, 모두가 함께 기도하며 부른 그 이름은 무엇일까요?';

/**
 * intro: 도착·시작 전환 연출을 실제 시간대로 튼다 (누른 순간 = 브리핑 진입, 「▶ 게임 시작」 = 시작 시각).
 * view는 브리핑 상태, 시작 뒤에는 introPlaying을 쓴다.
 */
export const STAGE1_PREVIEW_STEPS: { label: string; view: PublicView; clear?: boolean; intro?: boolean }[] = [
  { label: '도착 → 시작', view: view({ stagePhase: 'briefing' }), intro: true },
  { label: '브리핑', view: view({ stagePhase: 'briefing' }) },
  { label: '진행 · 선택 없음', view: view({ crossword: previewCrossword(EARLY) }) },
  { label: '진행 · 문제 선택', view: view({ crossword: previewCrossword(EARLY), question: { id: SELECTED.id, prompt: SHORT, choices: CHOICES } as PublicView['question'] }) },
  { label: '진행 · 긴 문제', view: view({ crossword: previewCrossword(EARLY), question: { id: SELECTED.id, prompt: LONG, choices: CHOICES } as PublicView['question'] }) },
  {
    label: '정답 처리 (+100)',
    view: view({
      crossword: previewCrossword([...EARLY, SELECTED.id], { [SELECTED.id]: 'p12' }), answer: CHOICES[1]!,
      question: { id: SELECTED.id, prompt: SHORT, choices: CHOICES } as PublicView['question'],
      participants: previewParticipants({ p12: ((12 % 5) * 100) + 100 }),
    }),
  },
  { label: '완료 연출', view: view({ crossword: previewCrossword(BOARD.entries.map((e) => e.id)) }), clear: true },
];

/** 도착 연출 미리보기에서 「게임 시작」 뒤 보여 줄 진행 상태 (아직 선택 없음, 진행도는 미리보기 값) */
export const STAGE1_PREVIEW_PLAYING = view({ crossword: previewCrossword(EARLY) });

export const STAGE1_PREVIEW_SELECTED = { id: SELECTED.id, number: SELECTED.number, direction: SELECTED.direction, firstAcross: byNo(2, 'across') };
