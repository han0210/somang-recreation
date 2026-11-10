/**
 * STAGE 2 「기억의 도서관」 프로젝터 화면의 배치 기준과 순수 계산 (테스트 대상).
 *
 * - 배치 수치는 Codex 명세(design-references/stage2/revision-v1-library-environment/stage2-layout-spec-v1.json,
 *   Option A)의 1920 × 1080 좌표를 그대로 쓴다. 화면에서는 `px()`로 게임 좌표(960 × 540, 1 = var(--px))로 바꾼다.
 * - 명세와 다르게 둔 값은 주석에 「조정」으로 적었다 (늘어난 그림·글자 겹침을 피하기 위한 최소 조정).
 * - 참가자: 왼쪽 형제, 오른쪽 자매 (각 최대 10명, 입장한 사람만, 좌석 순). Stage 1과 같은 splitSides를 쓴다.
 * - 정답·점수 연출은 같은 화면에서 직전 공개 상태와 비교해 "새로 생긴 것"만 한 번 보여 준다 (새로 연 화면은 연출 없음).
 */
import type { PublicView } from '../game/publicView';

/** 1920 디자인 좌표 → CSS (게임 좌표 = 1920 좌표 ÷ 2) */
export const px = (v: number) => `calc(var(--px) * ${v / 2})`;

export interface Box { x: number; y: number; w: number; h: number }

export const STAGE2_LAYOUT = {
  /** 배경 위 어둡게 (시안 #06132b 8%) */
  shade: { color: '#06132b', opacity: 0.08 },
  shelves: {
    left: [8, 166, 324], right: [1430, 1588, 1746], y: 205, w: 160, h: 545, opacity: 0.7,
  },
  hud: {
    title: { x: 38, y: 18, w: 420, h: 100 },
    stage: { x: 515, y: 16, w: 640, h: 104 },
    progress: { x: 1190, y: 17, w: 340, h: 100 },
    progressBar: { x: 1234, y: 73, w: 245, h: 16 },
    timer: { x: 1565, y: 18, w: 320, h: 100 },
  },
  banners: {
    left: { x: 170, y: 185, w: 142, h: 240 },
    right: { x: 1604, y: 180, w: 150, h: 245 },
  },
  board: { x: 500, y: 210, w: 920, h: 610 },
  /** 문제 유형 표시 (시안: 판 위 가운데 180 × 42) */
  tag: { x: 870, y: 275, w: 180, h: 42 },
  /** 텍스트 문제: 문제 문장 영역 (시안의 두 줄 문장 위치 375·417을 감싸는 상자) */
  prompt: { x: 550, y: 327, w: 820, h: 124 },
  /** 문제 문장 좌우 안쪽 여백: 두 줄로 바뀌는 긴 문장이 질문판 틀에 닿지 않게 (실제 문제 렌더링에서 확인) */
  promptPadX: 30,
  /** 보기 카드 2 × 2 (명세 answerCards) */
  cards: { xs: [550, 969], ys: [465, 585], w: 401, h: 112 },
  /**
   * 주관식(보기 없음) 답 패널: 보기 카드 2 × 2 자리(550–1370 × 465–697)를 한 장으로 쓴다.
   * 공개 전에는 「손을 들고 말로 답해 주세요」, 정답 공개 후에는 정답을 크게 보여 준다 (시안 배치 유지, 카드 그림 9-slice).
   */
  shortAnswer: { x: 550, y: 465, w: 820, h: 232 },
  /** 이미지 문제 (명세 imageQuestionVariant). 조정: 보기 줄 575·675 + 높이 112는 판 아래 틀(752)을 넘으므로 높이 88, 줄 570·664 */
  image: {
    line: { x: 560, y: 326, w: 800, h: 40 },
    area: { x: 650, y: 370, w: 620, h: 190 },
    cardYs: [570, 664], cardH: 88,
  },
  seats: {
    leftX: [12, 108, 204, 300, 396], rightX: [1428, 1524, 1620, 1716, 1812], rowsY: [690, 875], w: 92, h: 98,
  },
  /**
   * 캐릭터: 명세는 (16, −18) 60 × 60. 조정(사용자 승인): 프로젝터에서 잘 보이도록 64px 스프라이트의 정수 2배인 128 × 128.
   * 좌석 가운데 정렬(dx = 46 − 64), 발 위치는 명세와 같은 책상 위 +42 (dy = 42 − 128). 기본 픽셀 아바타(24 × 32)는 높이 128 = 4배.
   * 칸 폭(128)이 좌석 간격(96)보다 넓지만 그림의 실제 폭은 최대 약 72라 옆자리와 겹치지 않는다.
   * clipW: 화면에서 잘라 보이는 폭 (좌석 가운데 96). 바깥 좌석의 투명 여백이 화면 밖으로 나가지 않게 한다.
   * fallbackH: 승인 스프라이트가 없는 참가자의 기본 픽셀 아바타(24 × 32) 높이 = 3배 (폭 72).
   *   4배(128)는 폭 96이 좌석 간격과 같아 옆자리와 붙고 승인 스프라이트(그림 폭 최대 약 72)보다 훨씬 커 보여서, 그림 폭을 스프라이트에 맞춘다.
   */
  character: { dx: -18, dy: -86, w: 128, h: 128, clipW: 96, fallbackH: 96 },
  /**
   * 책상 상판 윗선 (좌석 상자 기준 y, 책상 그림 352px 중 약 96px = 98 × 0.275).
   * 책상 그림 하나에 의자 등받이와 상판이 같이 있어, 캐릭터를 책상 위에 그린 뒤 이 선에서 잘라 "의자에 앉아 책상 뒤에 있는" 모습을 만든다 (시안과 같음).
   */
  seatDeskTop: 28,
  /** 이름판·점수판 (책상 그림의 짙은 판 위치: 이름 46–57, 점수 59–79) */
  seatText: { name: { y: 45, h: 13 }, score: { y: 60, h: 19 } },
} as const;

export const SEAT_MAX = 10;

/** 좌석 위치 (1920 좌표): 0–4 앞줄 왼쪽→오른쪽, 5–9 뒷줄 */
export function seatBox(side: 'left' | 'right', index: number): Box {
  const s = STAGE2_LAYOUT.seats;
  const xs = side === 'left' ? s.leftX : s.rightX;
  return { x: xs[index % 5]!, y: s.rowsY[Math.floor(index / 5)]!, w: s.w, h: s.h };
}

/** 캐릭터 칸 위쪽 끝에서 머리 꼭대기까지 (스프라이트 64px 중 위 여백 6px × 2배) */
export const CHARACTER_HEAD_INSET = 12;

/** 점수 연출 "+N점" 글자 위치: 캐릭터 머리 위 4px 간격 */
export function gainBox(seat: Box): Box {
  const h = 26;
  return { x: seat.x - 4, y: seat.y + STAGE2_LAYOUT.character.dy + CHARACTER_HEAD_INSET - 4 - h, w: seat.w + 8, h };
}

/** 점수 반짝임 위치: 책상 위로 보이는 캐릭터(머리 ~ 상판 선)의 가운데 */
export function gainSparkleBox(seat: Box): Box {
  const top = seat.y + STAGE2_LAYOUT.character.dy + CHARACTER_HEAD_INSET;
  const mid = (top + seat.y + STAGE2_LAYOUT.seatDeskTop) / 2;
  const w = 108, h = 86;
  return { x: seat.x + seat.w / 2 - w / 2, y: mid - h / 2, w, h };
}

/** 한 줄에 들어가는 글자 폭 (Galmuri: 한글 1em, 그 밖 약 0.55em) */
export function textWidthEm(text: string): number {
  let w = 0;
  for (const ch of text) w += /[가-힣ㄱ-ㅎㅏ-ㅣ]/u.test(ch) ? 1 : ch === ' ' ? 0.4 : 0.6;
  return w;
}

/**
 * 문제 문장 글자 크기 (1920 px): 시안 30px에서 시작해 정해진 줄 수 안에 들어갈 때까지 줄인다 (최소 20px).
 * @param maxLines 텍스트 문제 3줄, 이미지 문제 1–2줄
 */
export function promptFontPx(text: string, width: number, height: number, maxSize = 30, minSize = 20): number {
  const em = textWidthEm(text);
  // 한국어는 낱말(띄어쓰기) 단위로 줄이 바뀌어 줄 끝에 빈 칸이 생기므로, 쓸 수 있는 폭을 90%로 잡는다
  const usable = width * 0.9;
  for (let size = maxSize; size >= minSize; size--) {
    const lines = Math.ceil((em * size * 1.04) / usable);
    if (lines * size * 1.3 <= height) return size;
  }
  return minSize;
}

/** 보기 글자 크기 (1920 px): 시안 27px에서 줄여 카드 글자 칸(카드 폭 − 번호 원 − 여백, 높이 − 30) 안에 맞춘다 (보통 두 줄, 아주 긴 보기는 최소 18px로 세 줄까지) */
export function choiceFontPx(text: string, cardW: number = STAGE2_LAYOUT.cards.w, cardH: number = STAGE2_LAYOUT.cards.h): number {
  return promptFontPx(text, cardW - 98 - 22, cardH - 30, 27, 18);
}

/** 주관식 정답 글자 크기 (1920 px): 40px에서 줄여 패널 글자 칸(좌우 여백 40, 위 「정답」 표시 아래 높이 140) 안에 맞춘다 (최소 22px) */
export function shortAnswerFontPx(text: string): number {
  return promptFontPx(text, STAGE2_LAYOUT.shortAnswer.w - 80, 140, 40, 22);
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
