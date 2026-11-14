/**
 * STAGE 2 「기억의 도서관」 프로젝터 화면의 배치 기준과 순수 계산 (테스트 대상).
 *
 * - 승인 시안 approved-concept-v1 (2026-11-11): public/assets/stage2/approved-concept-v1/layout.json + HANDOFF.md.
 *   그림 자리는 layout.json의 1920 × 1080 좌표 [x, y, w, h] 그대로, 모든 그림을 같은 방식(상자에 맞춰 늘림)으로 그린다.
 *   글자 자리(유형 표시·문제·상태·보기·이름판)는 시안 A·B·C PNG에서 잰 값이다.
 * - 화면에서는 `px()`로 게임 좌표(960 × 540, 1 = var(--px))로 바꾼다.
 * - 참가자: 왼쪽 형제 단상, 오른쪽 자매 단상 (각 뒷줄·앞줄 단상 그림 2장 × 5석, 입장한 사람만, 좌석 순). Stage 1과 같은 splitSides를 쓴다.
 * - 가운데 TOP 5 (2026-11-11 최종 시안): Room 1 순위판·왕관 그림 재사용, 공개 순위(공동 순위)·이름 가림·레벨은 기존 규칙.
 * - 정답·점수 연출은 같은 화면에서 직전 공개 상태와 비교해 "새로 생긴 것"만 한 번 보여 준다 (새로 연 화면은 연출 없음).
 */
import { DEFAULT_CONFIG } from '../game/config';
import { levelFromExp } from '../game/level';
import type { PublicParticipant, PublicView } from '../game/publicView';
import { placeTrain, SOMANG_EXPRESS_W, SX2 } from '../art/somangExpressV2';

/** 1920 디자인 좌표 → CSS (게임 좌표 = 1920 좌표 ÷ 2) */
export const px = (v: number) => `calc(var(--px) * ${v / 2})`;

export interface Box { x: number; y: number; w: number; h: number }
const b = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });

export const STAGE2_LAYOUT = {
  /** 제목 판 (모든 화면 공통, layout.json common.title) */
  title: b(621, 31, 678, 97),
  /** A · 도착·미션 브리핑: 열린 통로 배경 + 짝 레일 + 왼쪽 미션 판 */
  arrival: {
    railway: b(0, 904, 1920, 97),
    panel: b(45, 182, 780, 525),
    tag: b(309, 342, 252, 54), // 「미션 안내」 (시안 실측)
    text: b(110, 404, 650, 150), // 제목 줄 + 브리핑 문장
    wait: b(110, 552, 650, 40), // 「운영자가 「게임 시작」을 누르면 시작합니다」
  },
  /** B · 퀴즈 진행 (최종 시안: 작은 질문판 1440 × 518, 글자 자리는 시안 실측 — 이전 큰 판보다 49 위, 글자 크기 같음) */
  quiz: {
    panel: b(240, 120, 1440, 518),
    progress: b(1527, 42, 328, 82),
    /** 「문제 n / N」: 진행도 v2 프레임 위쪽 판(9-slice 뒤 y 54–80) 가운데 */
    progressText: b(1547, 55, 288, 25),
    /** 진행 막대: 진행도 v2 슬롯(9-slice 뒤 x 1560–1830 · y 83.6–103.8, 둥근 끝 제외) 안, 세로 가운데 */
    progressBar: b(1561, 87, 268, 13),
    /** 정보용 타이머: 운영자가 시작한 뒤에만 보인다 (진행도 판과 좌우 대칭 자리) */
    timer: b(65, 42, 214, 82),
    /** 「n번 · 유형」 (시안 실측 814–1105 × 235–288) */
    tag: b(814, 235, 292, 54),
    hints: b(400, 294, 1120, 24),
    /** 주관식: 큰 문제 문장 (시안 46px 두 줄, 가운데 y 382) + 「정답 공개 대기」(시안 495–548) / 공개 뒤 정답 */
    prompt: b(340, 296, 1240, 172),
    status: b(801, 495, 318, 54),
    answer: b(560, 482, 800, 92),
    /** 객관식: 문제 문장 + 보기 카드 2 × 2 */
    promptChoice: b(340, 298, 1240, 100),
    cards: { xs: [372, 966], ys: [402, 484], w: 582, h: 76 },
    /** 보기에 없는 정답을 공개했을 때 한 줄 */
    answerLine: b(560, 561, 800, 22),
    /** 이미지 문제: 한 줄 문장 + 그림 + (보기 2 × 2 낮은 카드 | 정답 상태) */
    image: { line: b(340, 298, 1240, 40), area: b(660, 342, 600, 110), cardYs: [458, 516], cardH: 54, status: b(801, 466, 318, 54) },
  },
  /** C · 퀴즈 완료: 원래 도서관 벽 + 레일 + 가운데 완료 판 (위쪽 선·높이는 도착 판과 같음) */
  complete: {
    railway: b(0, 904, 1920, 97),
    panel: b(390, 182, 1140, 525),
    tag: b(792, 342, 336, 54), // 「퀴즈 완료 n / N」
    head: b(470, 414, 980, 70),
    sub: b(470, 498, 980, 54),
  },
  /**
   * 캐릭터: Stage 1과 같은 128 × 128 칸 (64px 스프라이트 2배, 128 스프라이트 1배). 좌석마다 layout.json의 스프라이트 위치·잘림 칸.
   * fallbackH: 승인 스프라이트가 없는 참가자의 기본 픽셀 아바타 높이 (기존 값 96 = 24 × 32의 3배), 발을 스프라이트 발 위치에 맞춘다.
   */
  character: { size: 128, fallbackH: 96, footInset: 4 },
  /** TOP 5 순위판 (layout.json quiz.leaderboard, Room 1 순위판 그림을 상자에 맞춰 늘림). rowY = 줄 글자 칸 위쪽 */
  top5: {
    panel: b(790, 661, 340, 381),
    shadow: b(800, 671, 340, 381),
    title: b(790, 692, 340, 36),
    headerY: 725,
    rowY: [756, 810, 864, 918, 972],
    rowHeight: 54,
    columns: { crown: [817, 25], rank: [848, 38], name: [895, 135], level: [1029, 75] },
  },
} as const;

/** 소망호 그림 (/assets/lobby/train/salvation-train.png, Stage 1과 같은 승인 그림): 원본 크기와 바퀴 아래끝 행 (그림에서 잰 값) */
export const TRAIN_IMAGE = { w: SX2.w, h: SX2.h, wheelBottom: SX2.wheelContactY } as const; // 소망호 classic v2 (2026-11-13). 예전: 2172 × 724, 674행
/** 앞쪽 레일 윗선 (레일 v3) = 바퀴가 닿는 줄 */
export const STAGE2_FRONT_RAIL_Y = 972;
/**
 * 소망호 상자: 공통 배율 SOMANG_EXPRESS_SCALE(0.68, 폭 1142.4 — 로비·Stage 1과 같은 크기, 2026-11-14). 예전 폭 742.
 * 바퀴(261행)는 앞쪽 레일 윗선 y 972 (railway-open-overlay-v3.png 실측: 앞 레일 윗면 68–70행 + 904).
 */
const trainAt = (x: number): Box => { const t = placeTrain(SOMANG_EXPRESS_W, x, STAGE2_FRONT_RAIL_Y); return b(t.x, t.y, t.w, t.h); };

/**
 * C 완료 뒤 소망호 통과 (2026-11-11 수정 — 가운데에서 출발하지 않는다).
 * 완료 판(panelMs) → 판이 사라져 레일 장면(fadeMs) → 열차가 장면 왼쪽 밖에서 오른쪽 밖까지 한 번에 지나감(trainMs, 일정한 속도)
 * → 다 나간 뒤 holdMs → 단계 사이 로비(다음 FINAL STAGE 입구). 좌표는 모두 장면 좌표(1920 × 1080), 화면 크기와 무관.
 * - train: 시작 자리. 크기는 Stage 1 열차와 같음(742 × 247, 그림 비율 그대로), 오른쪽 끝 = 0 → 화면 왼쪽 밖.
 *   높이: 바퀴 아래끝(그림 674행)이 레일 그림의 앞쪽 레일 윗선(904 + 68 = 972)에 놓이게 top = 972 − 674 × 742 / 2172 ≈ 742.
 * - travel: 오른쪽으로 옮기는 거리 = 1920 + 742 → 끝에서 왼쪽 끝 = 1920 (화면 오른쪽 밖).
 */
export const STAGE2_DEPARTURE = {
  train: trainAt(-SOMANG_EXPRESS_W),
  travel: 1920 + SOMANG_EXPRESS_W,
  panelMs: 2200,
  fadeMs: 500,
  trainDelayMs: 2700,
  trainMs: 5200,
  holdMs: 300,
} as const;
/**
 * A 도착 소망호 (2026-11-11): 완료 연출과 같은 그림·크기·높이(바퀴 = 앞쪽 레일 y 972, 짝 레일 railway-open-overlay도 같은 행).
 * stop: 열린 통로(library-open-passage.png 밝은 통로 x 801–1121, 가운데 961) 앞에 정차. 브리핑 판(아래끝 707)보다 아래.
 * from: 출발 위치까지의 이동(음수 = 왼쪽) → 출발 때 오른쪽 끝 = 589 + 742 − 1331 = 0 (화면 왼쪽 밖).
 */
const STAGE2_STOP_X = 961 - SOMANG_EXPRESS_W / 2; // 열린 통로 가운데(961)에 열차 가운데 (예전: x 590 · 폭 742, 같은 가운데)
export const STAGE2_ARRIVAL_TRAIN = {
  stop: trainAt(STAGE2_STOP_X),
  from: -(STAGE2_STOP_X + SOMANG_EXPRESS_W),
} as const;
export const stage2DepartureTotalMs = () => STAGE2_DEPARTURE.trainDelayMs + STAGE2_DEPARTURE.trainMs + STAGE2_DEPARTURE.holdMs;

/** 도서관 완료 판정에 쓰는 직전 공개 상태 요약 */
export interface LibraryClearSnapshot { cleared: number; library: boolean; total: number }

/**
 * 도서관(Stage 2) 완료를 "같은 화면에서 지금 막 본" 경우에만 시작 (한 번만).
 * - prev 없음(새로 연 화면·재접속) → 시작 안 함. 같은 완료 상태가 다시 와도 cleared가 늘지 않으므로 다시 시작 안 함.
 * @returns next: 다음 비교용 요약, started: 시작하면 { total: 그 스테이지 문제 수 }, 아니면 null
 */
export function detectLibraryClear(
  prev: LibraryClearSnapshot | null,
  view: Pick<PublicView, 'phase' | 'stage' | 'stageMode' | 'stageQuestionCount' | 'clearedStageIds'>,
): { next: LibraryClearSnapshot; started: { total: number } | null } {
  const cleared = view.clearedStageIds.length;
  const library = view.phase === 'playing' && view.stage?.id === 2 && view.stageMode === 'sequence';
  const next = { cleared, library, total: library ? view.stageQuestionCount : prev?.total ?? 0 };
  return { next, started: prev && cleared > prev.cleared && prev.library ? { total: prev.total } : null };
}

/** 질문판 양피지 안쪽 (시안 B 실측, 글자·카드는 이 안에) */
export const QUIZ_INNER: Box = b(325, 212, 1270, 372);

export const SEAT_MAX = 10;

/** HUD 9-slice 배율 (화면 1920 px / 원본 px) = 높이 비율: 제목판 97 / 136, 진행도 82 / 134 → 테두리·세로는 원본 비율, 가운데만 가로로 늘어남 */
export const STAGE2_HUD_SCALE = { stage: 97 / 136, progress: 82 / 134 } as const;

type SeatRow = { cx: number[]; spriteTop: number; clipX: number[]; clipY: number; plateX: number[]; plateY: number };
/** layout.json quiz.teams 좌석 (스프라이트 가운데 x·위, 잘림 칸 96 × 127, 이름판 88 × 42). 각 팀 rows[0] = 뒷줄(위) */
const ROW = (cx: number[], spriteTop: number, plateY: number): SeatRow => ({
  cx, spriteTop, clipX: cx.map((x) => x - 48), clipY: spriteTop - 5, plateX: cx.map((x) => x - 44), plateY,
});
const SEATS: Record<'left' | 'right', [SeatRow, SeatRow]> = {
  left: [ROW([268, 368, 468, 568, 668], 653, 781), ROW([245, 356, 467, 578, 689], 809, 937)],
  right: [ROW([1258, 1358, 1458, 1558, 1658], 653, 781), ROW([1235, 1346, 1457, 1568, 1679], 809, 937)],
};

/** 팀 단상: 팀 이름판 + 뒷줄·앞줄 단상 그림 (그림 주소는 stage2Assets.approved) */
export const TEAMS = {
  left: { plaque: b(34, 674, 177, 56), rows: [b(160, 750, 610, 150), b(160, 906, 610, 150)] },
  right: { plaque: b(1712, 674, 177, 56), rows: [b(1150, 750, 610, 150), b(1150, 906, 610, 150)] },
} as const;

/**
 * 좌석 (1920 좌표): 0–4 뒷줄 왼쪽→오른쪽, 5–9 앞줄 (기존 좌석 순서 그대로).
 * cx·spriteTop = 128 칸 가운데·위, clip = 잘라 보이는 칸, plate = 이름판, row = 0 뒷줄 / 1 앞줄
 */
export interface Seat { cx: number; spriteTop: number; clip: Box; plate: Box; row: 0 | 1 }
export function seatBox(side: 'left' | 'right', index: number): Seat {
  const row = Math.floor(index / 5) as 0 | 1;
  const r = SEATS[side][row];
  const k = index % 5;
  return { cx: r.cx[k]!, spriteTop: r.spriteTop, clip: b(r.clipX[k]!, r.clipY, 96, 127), plate: b(r.plateX[k]!, r.plateY, 88, 42), row };
}

/** 캐릭터 칸 위쪽 끝에서 머리 꼭대기까지 (스프라이트 64px 중 위 여백 6px × 2배) */
export const CHARACTER_HEAD_INSET = 12;

/** 점수 연출 "+N점" 글자 위치: 캐릭터 머리 위 4px 간격 */
export function gainBox(seat: Seat): Box {
  const h = 26;
  return b(seat.cx - 50, seat.spriteTop + CHARACTER_HEAD_INSET - 4 - h, 100, h);
}

/** 점수 반짝임 위치: 보이는 캐릭터의 가운데 */
export function gainSparkleBox(seat: Seat): Box {
  const w = 108, h = 86;
  return b(seat.cx - w / 2, seat.clip.y + seat.clip.h / 2 - h / 2, w, h);
}

/** TOP 5 줄 글자 칸 높이 (rowY부터) */
export const TOP5_TEXT_H = 36;

export interface Top5Row { id: string; rank: number; crown: 0 | 1 | 2 | null; name: string; level: number }
/**
 * TOP 5 줄: 공개 상태 ranking(기존 순위 계산·공동 순위, 순위 대상 참가자만 — 운영자는 참가자가 아니라 들어 있지 않음) 앞 5명.
 * 왕관 1·2·3위 (공동 순위는 같은 왕관), 레벨은 기존 계산(100 EXP당 1). 5명 미만이면 빈 줄(null)로 자리 유지.
 * 이름은 가리지 않고 전체를 보인다 (2026-11-14 사용자 결정 — Room 1의 가림은 사진 속 가면 정답과 겹치지 않게 하려는 것이라 Stage 2에는 필요 없음).
 * 긴 이름은 top5NameFontPx로 글자를 줄여 이름 칸 안에 넣는다.
 */
export function top5Rows(ranking: ReadonlyArray<Pick<PublicParticipant, 'id' | 'name' | 'points' | 'rank'>>): (Top5Row | null)[] {
  const rows: (Top5Row | null)[] = ranking.slice(0, 5).map((p) => ({
    id: p.id, rank: p.rank!, crown: p.rank! <= 3 ? ((p.rank! - 1) as 0 | 1 | 2) : null, name: p.name.trim(), level: levelFromExp(p.points, DEFAULT_CONFIG.expPerLevel),
  }));
  while (rows.length < 5) rows.push(null);
  return rows;
}

/** 좌석 이름판 이름 글자 크기 (1920 px): 16px에서 이름판 글자 폭(88 − 좌우 4씩) 안에 들어갈 때까지 줄임 (최소 10, 그보다 길면 잘림) */
export function seatNameFontPx(name: string): number {
  const em = textWidthEm(name);
  for (let size = 16; size > 10; size--) if (em * size <= 80) return size;
  return 10;
}

/** TOP 5 이름 글자 크기 (1920 px): 22px에서 이름 칸(135) 안에 들어갈 때까지 줄임 (최소 14) */
export function top5NameFontPx(name: string): number {
  const em = textWidthEm(name);
  for (let size = 22; size > 14; size--) if (em * size <= STAGE2_LAYOUT.top5.columns.name[1] - 6) return size;
  return 14;
}

/** 한 줄에 들어가는 글자 폭 (Galmuri: 한글 1em, 그 밖 약 0.55em) */
export function textWidthEm(text: string): number {
  let w = 0;
  for (const ch of text) w += /[가-힣ㄱ-ㅎㅏ-ㅣ]/u.test(ch) ? 1 : ch === ' ' ? 0.4 : 0.6;
  return w;
}

/**
 * 문제 문장 글자 크기 (1920 px): 시안 30px에서 시작해 정해진 줄 수 안에 들어갈 때까지 줄인다 (최소 20px).
 * @param lineHeight 화면 CSS 줄 간격과 같은 값 (주관식 큰 문장 1.5)
 */
export function promptFontPx(text: string, width: number, height: number, maxSize = 30, minSize = 20, lineHeight = 1.3): number {
  const em = textWidthEm(text);
  // 한국어는 낱말(띄어쓰기) 단위로 줄이 바뀌어 줄 끝에 빈 칸이 생기므로, 쓸 수 있는 폭을 90%로 잡는다
  const usable = width * 0.9;
  for (let size = maxSize; size >= minSize; size--) {
    const lines = Math.ceil((em * size * 1.04) / usable);
    if (lines * size * lineHeight <= height) return size;
  }
  return minSize;
}

/** 보기 글자 크기 (1920 px): 30px에서 줄여 카드 글자 칸(카드 폭 − 번호 원 − 여백, 높이 − 30) 안에 맞춘다 (보통 두 줄, 아주 긴 보기는 최소 18px로 세 줄까지) */
export function choiceFontPx(text: string, cardW: number = STAGE2_LAYOUT.quiz.cards.w, cardH: number = STAGE2_LAYOUT.quiz.cards.h): number {
  return promptFontPx(text, cardW - 98 - 22, cardH - 24, 30, 18);
}

/** 주관식 정답 글자 크기 (1920 px): 40px에서 줄여 정답 칸(왼쪽 「정답」 표시 뒤) 안에 맞춘다 (최소 22px) */
export function shortAnswerFontPx(text: string): number {
  const a = STAGE2_LAYOUT.quiz.answer;
  return promptFontPx(text, a.w - 150, a.h - 16, 40, 22, 1.2);
}

/** 남은 시간 표시 (mm:ss, 올림) */
export function formatTimer(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** 문제 진행 (스테이지 안의 순서 / 스테이지 문제 수) */
export function questionProgress(view: Pick<PublicView, 'numberInStage' | 'stageQuestionCount'>): { n: number; total: number; ratio: number } {
  const total = Math.max(0, view.stageQuestionCount);
  const n = Math.min(Math.max(0, view.numberInStage), total);
  return { n, total, ratio: total > 0 ? n / total : 0 };
}

export interface ScoreGain {
  key: string; // 같은 연출을 두 번 보이지 않기 위한 고유값
  participantId: string;
  delta: number;
}

/**
 * 직전 → 현재 공개 상태에서 점수가 오른 참가자 (서버 값의 증가분만). 직전 상태가 없으면(새로 연 화면) 없음.
 * 지급 취소(감소)는 연출하지 않는다.
 */
export function detectScoreGains(prev: PublicView | null, next: PublicView): ScoreGain[] {
  if (!prev || prev.stage?.id !== next.stage?.id) return [];
  const before = new Map(prev.participants.map((p) => [p.id, p.points]));
  return next.participants
    .filter((p) => before.has(p.id) && p.points > before.get(p.id)!)
    .map((p) => ({ key: `${next.question?.id ?? '-'}:${p.id}:${p.points}`, participantId: p.id, delta: p.points - before.get(p.id)! }));
}

/** 같은 문제에서 정답이 방금 공개되었는가 (새로 연 화면·문제가 바뀐 경우는 아님) */
export function answerJustRevealed(prev: PublicView | null, next: PublicView): boolean {
  return !!prev && !!next.question && prev.question?.id === next.question.id && prev.answer === null && next.answer !== null;
}
