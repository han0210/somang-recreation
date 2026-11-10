import { describe, expect, it } from 'vitest';
import { officialContent } from '../data/officialRoster';
import { createGameEngine } from '../game/engine';
import { toPublicView } from '../game/publicView';
import { STAGE2_ASSETS } from './stage2Assets';
import { answerJustRevealed, type Box, CHARACTER_HEAD_INSET, gainBox, choiceFontPx, detectScoreGains, formatTimer, promptFontPx, questionProgress, seatBox, shortAnswerFontPx, STAGE2_LAYOUT as L, textWidthEm } from './stage2Layout';

const inside = (a: Box, b: Box) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const SCREEN: Box = { x: 0, y: 0, w: 1920, h: 1080 };
/** 질문판 안쪽 (테두리 안쪽 파란 선까지, 원본 실측: 좌우 48 · 아래 54) */
const BOARD_INNER: Box = { x: L.board.x + 48, y: L.board.y + 50, w: L.board.w - 96, h: L.board.h - 50 - 54 };

describe('Option A 배치 (명세 1920 × 1080 좌표)', () => {
  it('모든 영역이 화면 안', () => {
    const boxes: Box[] = [L.hud.title, L.hud.stage, L.hud.progress, L.hud.timer, L.banners.left, L.banners.right, L.board, L.prompt, L.tag];
    for (let i = 0; i < 10; i++) boxes.push(seatBox('left', i), seatBox('right', i));
    for (const b of boxes) expect(inside(b, SCREEN)).toBe(true);
  });
  it('보기 카드 2 × 2와 문제 문장·유형 표시는 질문판 안쪽, 서로 겹치지 않음 (텍스트·이미지 문제 모두)', () => {
    for (const [ys, h] of [[L.cards.ys, L.cards.h], [L.image.cardYs, L.image.cardH]] as const) {
      const cards = ys.flatMap((y) => L.cards.xs.map((x) => ({ x, y, w: L.cards.w, h })));
      for (const c of cards) expect(inside(c, BOARD_INNER)).toBe(true);
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) expect(overlaps(cards[i]!, cards[j]!)).toBe(false);
    }
    expect(L.prompt.y + L.prompt.h).toBeLessThanOrEqual(L.cards.ys[0]);
    expect(L.tag.y + L.tag.h).toBeLessThanOrEqual(L.prompt.y);
    expect(L.image.area.y + L.image.area.h).toBeLessThanOrEqual(L.image.cardYs[0]);
    expect(inside(L.image.area, BOARD_INNER) && inside(L.image.line, BOARD_INNER)).toBe(true);
  });
  it('주관식 답 패널: 보기 카드 2 × 2 자리를 그대로 덮는 한 장 (질문판 안쪽, 문제 문장 아래)', () => {
    const s = L.shortAnswer;
    expect(inside(s, BOARD_INNER)).toBe(true);
    expect(s.y).toBeGreaterThanOrEqual(L.prompt.y + L.prompt.h);
    expect([s.x, s.y, s.x + s.w, s.y + s.h]).toEqual([L.cards.xs[0], L.cards.ys[0], L.cards.xs[1] + L.cards.w, L.cards.ys[1] + L.cards.h]);
  });
  it('주관식 정답 글자: 짧으면 40px, 긴 정답도 패널 안 (최소 22px)', () => {
    expect(shortAnswerFontPx('19명')).toBe(40);
    const long = '총 3회, 짜장밥, 지코바 덮밥, 제육볶음 그리고 아주 길게 늘여 쓴 검증용 정답 문장입니다';
    expect(shortAnswerFontPx(long)).toBeLessThan(40);
    expect(shortAnswerFontPx(long)).toBeGreaterThanOrEqual(22);
  });
  it('좌석 20개: 서로·질문판과 겹치지 않고, 형제는 왼쪽·자매는 오른쪽', () => {
    const seats = [...Array.from({ length: 10 }, (_, i) => seatBox('left', i)), ...Array.from({ length: 10 }, (_, i) => seatBox('right', i))];
    for (let i = 0; i < seats.length; i++) {
      expect(overlaps(seats[i]!, L.board)).toBe(false);
      for (let j = i + 1; j < seats.length; j++) expect(overlaps(seats[i]!, seats[j]!)).toBe(false);
    }
    expect(seats.slice(0, 10).every((s) => s.x + s.w <= L.board.x)).toBe(true);
    expect(seats.slice(10).every((s) => s.x >= L.board.x + L.board.w)).toBe(true);
  });
  it('캐릭터는 128 × 128(64px 스프라이트 2배, 사용자 승인), 좌석 가운데 정렬, 발 위치는 명세와 같은 책상 위 +42', () => {
    expect([L.character.w, L.character.h]).toEqual([128, 128]);
    expect(L.character.dx + L.character.w / 2).toBe(L.seats.w / 2);
    expect(L.character.dy + L.character.h).toBe(-18 + 60);
    expect(L.character.fallbackH % 32).toBe(0); // 기본 아바타 24 × 32의 정수 배율
    expect((L.character.fallbackH / 32) * 24).toBeLessThan(L.seats.w); // 옆자리와 붙지 않음
    for (const side of ['left', 'right'] as const) for (const i of [0, 4]) {
      const s = seatBox(side, i);
      const clip = { x: s.x + (s.w - L.character.clipW) / 2, y: s.y + L.character.dy, w: L.character.clipW, h: L.seatDeskTop - L.character.dy };
      expect(inside(clip, SCREEN)).toBe(true);
      expect(overlaps(clip, L.board)).toBe(false);
    }
  });
  it('점수 연출 글자는 캐릭터 머리 위 (겹치지 않음), 화면 안', () => {
    for (const side of ['left', 'right'] as const) {
      const g = gainBox(seatBox(side, 0));
      const headTop = seatBox(side, 0).y + L.character.dy + CHARACTER_HEAD_INSET;
      expect(g.y + g.h).toBeLessThanOrEqual(headTop);
      expect(inside(g, SCREEN)).toBe(true);
    }
  });
  it('에셋 경로는 public/assets/stage2/v1 (디자인 원본 폴더를 런타임에 쓰지 않음)', () => {
    const urls = JSON.stringify(STAGE2_ASSETS);
    expect(urls).not.toContain('design-references');
    expect(urls.match(/\/assets\/stage2\/v1\/[\w-]+\.png/g)!.length).toBe(18);
  });
});

describe('긴 한국어 문장 맞춤', () => {
  it('짧은 문장은 시안 30px, 긴 문장은 줄여서 3줄 안에, 최소 20px', () => {
    expect(promptFontPx('다음 중 소망부에서 진행했던 행사의 이름은 무엇일까요?', L.prompt.w, L.prompt.h)).toBe(30);
    const long = '2024년 여름 수련회 둘째 날 저녁 집회가 끝난 뒤 소망부 청년들이 함께 모여 늦은 밤까지 찬양하고 서로의 이야기를 나누며 기도했던 그 특별한 시간을 우리는 무엇이라고 불렀을까요?';
    const size = promptFontPx(long, L.prompt.w, L.prompt.h);
    expect(size).toBeLessThan(30);
    expect(size).toBeGreaterThanOrEqual(20);
    expect(Math.ceil((textWidthEm(long) * size * 1.04) / L.prompt.w) * size * 1.3).toBeLessThanOrEqual(L.prompt.h);
  });
  it('보기: 짧으면 27px, 길면 줄여서 카드 안 두 줄까지', () => {
    expect(choiceFontPx('소망 체육대회')).toBe(27);
    const long = '소망부 가을 연합 체육대회와 바비큐 파티 그리고 찬양 집회';
    expect(choiceFontPx(long)).toBeLessThan(27);
    expect(choiceFontPx(long)).toBeGreaterThanOrEqual(18);
  });
  it('타이머 표시 mm:ss (올림)', () => {
    expect([formatTimer(30_000), formatTimer(20_001), formatTimer(999), formatTimer(0), formatTimer(-5)]).toEqual(['00:30', '00:21', '00:01', '00:00', '00:00']);
  });
});

describe('진행도·연출 판정 (공개 상태 기준)', () => {
  const c = officialContent();
  const playing = () => {
    const e = createGameEngine(c);
    for (const id of ['b01', 's02']) e.dispatch({ type: 'BOARD', participantId: id });
    e.dispatch({ type: 'START_GAME' });
    e.dispatch({ type: 'START_STAGE', stageId: 2 });
    e.dispatch({ type: 'BEGIN_STAGE' });
    return e;
  };
  it('문제 n / 전체 (실제 스테이지 문제 수)', () => {
    const e = playing();
    expect(questionProgress(toPublicView(e.state, c))).toEqual({ n: 1, total: 3, ratio: 1 / 3 });
    e.dispatch({ type: 'NEXT_QUESTION' });
    expect(questionProgress(toPublicView(e.state, c)).n).toBe(2);
    expect(questionProgress({ numberInStage: 0, stageQuestionCount: 0 })).toEqual({ n: 0, total: 0, ratio: 0 });
  });
  it('점수 연출: 같은 화면에서 오른 점수만, 새로 연 화면·같은 상태 재전송·취소는 연출 없음', () => {
    const e = playing();
    const v0 = toPublicView(e.state, c);
    e.dispatch({ type: 'GRANT_EXP', participantId: 's02' });
    const v1 = toPublicView(e.state, c);
    expect(detectScoreGains(v0, v1)).toEqual([{ key: `${v1.question!.id}:s02:100`, participantId: 's02', delta: 100 }]);
    expect(detectScoreGains(null, v1)).toEqual([]);
    expect(detectScoreGains(v1, v1)).toEqual([]);
    e.dispatch({ type: 'REVOKE_GRANT', grantId: e.state.grants[0]!.id });
    expect(detectScoreGains(v1, toPublicView(e.state, c))).toEqual([]);
  });
  it('정답 공개 연출: 같은 문제에서 방금 공개된 경우만 (새로 연 화면 아님)', () => {
    const e = playing();
    const v0 = toPublicView(e.state, c);
    e.dispatch({ type: 'REVEAL_ANSWER' });
    const v1 = toPublicView(e.state, c);
    expect(answerJustRevealed(v0, v1)).toBe(true);
    expect(answerJustRevealed(null, v1)).toBe(false);
    expect(answerJustRevealed(v1, v1)).toBe(false);
  });
});
