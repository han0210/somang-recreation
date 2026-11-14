import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { officialContent } from '../data/officialRoster';
import { createGameEngine } from '../game/engine';
import { toPublicView } from '../game/publicView';
import { SOMANG_EXPRESS_SCALE } from '../art/somangExpressV2';
import { STAGE2_ASSETS, STAGE2_HUD_V1, STAGE2_RAILWAY_V1 } from './stage2Assets';
import {
  answerJustRevealed, type Box, CHARACTER_HEAD_INSET, choiceFontPx, detectScoreGains, formatTimer, gainBox, promptFontPx,
  QUIZ_INNER, questionProgress, seatBox, seatNameFontPx, shortAnswerFontPx, STAGE2_LAYOUT as L, TEAMS, textWidthEm, TOP5_TEXT_H, top5NameFontPx, top5Rows,
  detectLibraryClear, STAGE2_HUD_SCALE, STAGE2_ARRIVAL_TRAIN as AT, STAGE2_DEPARTURE as D, stage2DepartureTotalMs, TRAIN_IMAGE,
} from './stage2Layout';

const inside = (a: Box, b: Box) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const SCREEN: Box = { x: 0, y: 0, w: 1920, h: 1080 };
const rect = (r: number[]): Box => ({ x: r[0]!, y: r[1]!, w: r[2]!, h: r[3]! });
const MANIFEST = 'public/assets/stage2/approved-concept-v1/layout.json';

describe('승인 시안 배치 (approved-concept-v1 layout.json, 1920 × 1080)', () => {
  it.skipIf(!existsSync(MANIFEST))('그림 자리는 layout.json 그대로 (제목·도착·퀴즈·단상·좌석·TOP 5·완료)', () => {
    const m = JSON.parse(readFileSync(MANIFEST, 'utf8'));
    expect(L.title).toEqual(rect(m.common.title));
    expect([L.arrival.panel, L.arrival.railway]).toEqual([rect(m.arrival.panel), rect(m.arrival.railway)]);
    expect([L.quiz.panel, L.quiz.progress]).toEqual([m.quiz.panel, m.quiz.progress].map(rect));
    expect([L.complete.panel, L.complete.railway]).toEqual([rect(m.complete.panel), rect(m.complete.railway)]);
    for (const [side, key] of [['left', 'brothers'], ['right', 'sisters']] as const) {
      const t = m.quiz.teams[key];
      expect(TEAMS[side].plaque).toEqual(rect(t.plaque.rect));
      expect([...TEAMS[side].rows]).toEqual(t.rows.map((r: { rect: number[] }) => rect(r.rect)));
      for (let i = 0; i < 10; i++) {
        const want = t.rows[Math.floor(i / 5)].seats[i % 5];
        const seat = seatBox(side, i);
        expect([seat.cx, seat.spriteTop, seat.clip, seat.plate]).toEqual([want.spriteCenterX, want.spriteTop, rect(want.clip), rect(want.nameplate)]);
      }
    }
    const lb = m.quiz.leaderboard;
    expect([L.top5.panel, L.top5.shadow, L.top5.title]).toEqual([rect(lb.rect), rect(lb.shadow), rect(lb.title)]);
    expect([L.top5.headerY, [...L.top5.rowY], L.top5.rowHeight]).toEqual([lb.headerY, lb.rowY, lb.rowHeight]);
    expect(L.top5.columns).toEqual(lb.columns);
    for (const k of Object.keys(m.assets)) expect(Object.values(STAGE2_ASSETS.approved)).toContain(m.assets[k]);
  });
  it('도착·완료: 두 팝업은 같은 위쪽 선·높이, 완료 팝업은 가운데, 레일 높이가 같다', () => {
    expect([L.arrival.panel.y, L.arrival.panel.h]).toEqual([L.complete.panel.y, L.complete.panel.h]);
    expect(L.complete.panel.x + L.complete.panel.w / 2).toBe(960);
    expect(L.arrival.railway).toEqual(L.complete.railway);
    for (const p of ['arrival', 'complete'] as const) {
      const panel = L[p].panel;
      expect(inside(L[p].tag, panel)).toBe(true);
      expect(overlaps(panel, L[p].railway)).toBe(false);
    }
    expect(inside(L.arrival.text, L.arrival.panel) && inside(L.arrival.wait, L.arrival.panel)).toBe(true);
    expect(inside(L.complete.head, L.complete.panel) && inside(L.complete.sub, L.complete.panel)).toBe(true);
    expect(L.arrival.panel.x + L.arrival.panel.w).toBeLessThanOrEqual(830);
  });
  it('퀴즈: 작은 질문판(1440 × 518) 양피지 안에 유형·문제·보기·상태, 서로 겹치지 않음 (주관식·객관식·이미지)', () => {
    const q = L.quiz;
    expect(inside(QUIZ_INNER, q.panel)).toBe(true);
    for (const b of [q.tag, q.prompt, q.status, q.answer, q.promptChoice, q.image.line, q.image.area, q.image.status, q.answerLine]) expect(inside(b, QUIZ_INNER)).toBe(true);
    expect(q.tag.y + q.tag.h).toBeLessThanOrEqual(q.prompt.y);
    expect(q.prompt.y + q.prompt.h).toBeLessThanOrEqual(q.status.y);
    expect(q.prompt.y + q.prompt.h).toBeLessThanOrEqual(q.answer.y);
    for (const [ys, h, top] of [[q.cards.ys, q.cards.h, q.promptChoice.y + q.promptChoice.h], [q.image.cardYs, q.image.cardH, q.image.area.y + q.image.area.h]] as const) {
      const cards = ys.flatMap((y) => q.cards.xs.map((x) => ({ x, y, w: q.cards.w, h })));
      for (const c of cards) { expect(inside(c, QUIZ_INNER)).toBe(true); expect(c.y).toBeGreaterThanOrEqual(top); }
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) expect(overlaps(cards[i]!, cards[j]!)).toBe(false);
    }
    expect(q.answerLine.y).toBeGreaterThanOrEqual(q.cards.ys[1] + q.cards.h);
    expect(q.image.line.y + q.image.line.h).toBeLessThanOrEqual(q.image.area.y);
    expect(q.image.status.y).toBeGreaterThanOrEqual(q.image.area.y + q.image.area.h);
  });
  it('좌석 20개: 형제 왼쪽·자매 오른쪽 2줄 × 5, 이름판·잘림 칸이 서로 겹치지 않고 단상 그림 위', () => {
    for (const side of ['left', 'right'] as const) {
      const seats = Array.from({ length: 10 }, (_, i) => seatBox(side, i));
      for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) {
        expect(overlaps(seats[i]!.plate, seats[j]!.plate)).toBe(false);
        if (seats[i]!.row === seats[j]!.row) expect(overlaps(seats[i]!.clip, seats[j]!.clip)).toBe(false);
      }
      for (const s of seats) expect(inside(s.plate, TEAMS[side].rows[s.row]!)).toBe(true);
      expect(seats[5]!.spriteTop).toBeGreaterThan(seats[0]!.spriteTop); // 0–4 뒷줄(위), 5–9 앞줄
      for (let i = 0; i < 4; i++) expect(seats[i + 1]!.cx).toBeGreaterThan(seats[i]!.cx);
    }
    expect(seatBox('left', 9).clip.x + seatBox('left', 9).clip.w).toBeLessThan(seatBox('right', 0).clip.x);
  });
  it('머리 여유: 20명 모두 앉아도 128 칸(가장 큰 승인 스프라이트 칸)이 질문판·TOP 5와 겹치지 않음', () => {
    expect(L.character.size).toBe(128);
    const panelBottom = L.quiz.panel.y + L.quiz.panel.h;
    for (const side of ['left', 'right'] as const) for (let i = 0; i < 10; i++) {
      const s = seatBox(side, i);
      expect(s.clip.y).toBeGreaterThanOrEqual(panelBottom); // 머리 칸 맨 위도 질문판 아래
      expect(s.spriteTop).toBeGreaterThanOrEqual(s.clip.y);
      expect(overlaps(s.clip, L.top5.panel)).toBe(false);
      expect(inside(s.clip, SCREEN)).toBe(true);
      const gain = gainBox(s);
      expect(gain.y + gain.h).toBeLessThanOrEqual(s.spriteTop + CHARACTER_HEAD_INSET);
      expect(inside(gain, SCREEN)).toBe(true);
    }
    for (const side of ['left', 'right'] as const) expect(overlaps(TEAMS[side].plaque, L.quiz.panel)).toBe(false);
  });
  it('TOP 5: 제목·열 이름·다섯 줄이 패널 안, 줄은 겹치지 않음', () => {
    const t = L.top5;
    expect(inside(t.title, t.panel)).toBe(true);
    for (const y of t.rowY) {
      for (const [x, w] of Object.values(t.columns)) expect(inside({ x, y, w, h: TOP5_TEXT_H }, t.panel)).toBe(true);
    }
    for (let i = 0; i < 4; i++) expect(t.rowY[i + 1]! - t.rowY[i]!).toBe(t.rowHeight);
  });
  it('런타임 그림은 public/assets 아래만 (디자인 원본 폴더를 쓰지 않음)', () => {
    const urls = JSON.stringify(STAGE2_ASSETS);
    expect(urls).not.toContain('design-references');
  });
});

describe('TOP 5 줄 (공개 순위 그대로: 공동 순위·실명 전체·레벨, 5명 미만이면 빈 줄 유지)', () => {
  const p = (id: string, name: string, points: number, rank: number) => ({ id, name, points, rank }) as never;
  it('앞 5명만, 같은 순위는 같은 왕관, 4위부터 왕관 없음, 이름은 가리지 않고 전체, 레벨은 기존 계산 (2026-11-14)', () => {
    const rows = top5Rows([p('a', '김하늘', 800, 1), p('b', '이바다', 700, 2), p('c', '남궁민수', 700, 2), p('d', '박구름', 600, 4), p('e', '한들판', 500, 5), p('f', '정노을', 400, 6)]);
    expect(rows).toHaveLength(5);
    expect(rows.map((r) => r && [r.rank, r.crown, r.name, r.level])).toEqual([
      [1, 0, '김하늘', 9], [2, 1, '이바다', 8], [2, 1, '남궁민수', 8], [4, null, '박구름', 7], [5, null, '한들판', 6],
    ]);
  });
  it('5명 미만이면 남은 줄은 비워 둔다 (자리 유지)', () => {
    const rows = top5Rows([p('a', '김하늘', 100, 1), p('b', '이바다', 100, 1)]);
    expect(rows.map((r) => r?.crown ?? '-')).toEqual([0, 0, '-', '-', '-']);
  });
  it('좌석 이름판: 보통 이름 16px, 긴 이름은 이름판(88) 안에 들어가게 줄임 (최소 10)', () => {
    expect(seatNameFontPx('김하늘')).toBe(16);
    const size = seatNameFontPx('제임스앤더슨');
    expect(size).toBeLessThan(16);
    expect(textWidthEm('제임스앤더슨') * size).toBeLessThanOrEqual(80);
    expect(seatNameFontPx('아주아주아주긴이름입니다요')).toBe(10);
  });
  it('세 글자 이름은 22px 그대로, 긴 이름은 이름 칸 안에 들어가게 줄인다', () => {
    expect(top5NameFontPx('김하늘')).toBe(22);
    const size = top5NameFontPx('제임스앤더슨');
    expect(size).toBeLessThan(22);
    expect(textWidthEm('제임스앤더슨') * size).toBeLessThanOrEqual(L.top5.columns.name[1] - 6);
  });
  it('앞뒤 공백만 정리하고 이름 글자는 그대로', () => {
    expect(top5Rows([p('a', ' 박예은 ', 100, 1)])[0]!.name).toBe('박예은');
  });
});

describe('긴 한국어 문장 맞춤', () => {
  it('짧은 문장은 시안 30px, 긴 문장은 줄여서 3줄 안에, 최소 20px', () => {
    const q = L.quiz;
    // 주관식(시안): 큰 문장 46px, 줄 간격 1.5
    expect(promptFontPx('소망부 mini 바자회에서 가장 많은 금액을 지불한 부서원은 누구일까요?', q.prompt.w, q.prompt.h, 46, 26, 1.5)).toBe(46);
    const long = '2024년 여름 수련회 둘째 날 저녁 집회가 끝난 뒤 소망부 청년들이 함께 모여 늦은 밤까지 찬양하고 서로의 이야기를 나누며 기도했던 그 특별한 시간을 우리는 무엇이라고 불렀을까요?';
    for (const [b, max, min, lh] of [[q.prompt, 46, 26, 1.5], [q.promptChoice, 40, 24, 1.3]] as const) {
      const size = promptFontPx(long, b.w, b.h, max, min, lh);
      expect(size).toBeLessThan(max);
      expect(size).toBeGreaterThanOrEqual(min);
      expect(Math.ceil((textWidthEm(long) * size * 1.04) / (b.w * 0.9)) * size * lh).toBeLessThanOrEqual(b.h);
    }
  });
  it('보기: 짧으면 27px, 길면 줄여서 카드 안 두 줄까지', () => {
    expect(choiceFontPx('소망 체육대회')).toBe(30);
    const long = '소망부 가을 연합 체육대회와 바비큐 파티 그리고 찬양 집회';
    expect(choiceFontPx(long)).toBeLessThan(30);
    expect(choiceFontPx(long)).toBeGreaterThanOrEqual(18);
  });
  it('주관식 정답: 짧으면 40px, 긴 정답도 정답 칸 안 (최소 22px)', () => {
    expect(shortAnswerFontPx('19명')).toBe(40);
    const long = '총 3회, 짜장밥, 지코바 덮밥, 제육볶음 그리고 아주 길게 늘여 쓴 검증용 정답 문장입니다';
    expect(shortAnswerFontPx(long)).toBeLessThan(40);
    expect(shortAnswerFontPx(long)).toBeGreaterThanOrEqual(22);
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

describe('완료 연출: 소망호(SOMANG EXPRESS)가 화면 왼쪽 밖에서 오른쪽 밖까지 지나간다 (장면 좌표 1920 × 1080)', () => {
  it('시작: 열차 오른쪽 끝 ≤ 장면 왼쪽 끝(0), 끝: 열차 왼쪽 끝 ≥ 장면 오른쪽 끝(1920), 왼쪽 → 오른쪽', () => {
    const t = D.train;
    expect(t.x + t.w).toBeLessThanOrEqual(0);
    expect(t.x + D.travel).toBeGreaterThanOrEqual(1920);
    expect(D.travel).toBeGreaterThan(0);
  });
  it('열차는 로비·Stage 1과 같은 공통 배율 0.68(1142.4 × 178.16, 2026-11-14), 바퀴 아래끝이 레일 그림의 앞쪽 레일 윗선(y 972)에 놓인다', () => {
    const t = D.train;
    expect(t.w).toBeCloseTo(1680 * SOMANG_EXPRESS_SCALE, 9);
    expect(D.travel).toBeCloseTo(1920 + t.w, 9); // 왼쪽 밖에서 오른쪽 밖까지
    expect(t.x + t.w).toBeCloseTo(0, 9);
    // 도착 정차: 열린 통로 가운데(961)에 열차 가운데, 출발 위치 = 오른쪽 끝이 화면 왼쪽 밖
    const s = AT.stop;
    expect(s.x + s.w / 2).toBeCloseTo(961, 9);
    expect([s.w, s.y]).toEqual([t.w, t.y]);
    expect(s.x + AT.from + s.w).toBeCloseTo(0, 9);
    expect(s.x).toBeGreaterThanOrEqual(0); expect(s.x + s.w).toBeLessThanOrEqual(1920);
    expect(Math.abs(t.h - (t.w * TRAIN_IMAGE.h) / TRAIN_IMAGE.w)).toBeLessThan(1);
    const wheelBottom = t.y + (TRAIN_IMAGE.wheelBottom * t.w) / TRAIN_IMAGE.w;
    expect(Math.abs(wheelBottom - 972)).toBeLessThanOrEqual(2);
    expect(t.y).toBeGreaterThanOrEqual(L.complete.panel.y + L.complete.panel.h); // 완료 판과 겹치지 않음
  });
  it('순서: 완료 판 → 판이 사라진 레일 장면 → 열차 통과 → (완전히 나간 뒤) 단계 사이 로비. 가운데에서 멈추지 않는다', () => {
    expect(D.trainDelayMs).toBeGreaterThanOrEqual(D.panelMs + D.fadeMs);
    expect(stage2DepartureTotalMs()).toBeGreaterThanOrEqual(D.trainDelayMs + D.trainMs);
    expect(D.trainMs).toBeGreaterThan(0);
  });
  it('한 번만: 같은 화면에서 도서관 완료를 본 순간만 시작 (새로 연 화면·같은 상태 재전송·다른 스테이지는 아님)', () => {
    const v = (over: object) => ({ phase: 'playing', stage: { id: 2 }, stageMode: 'sequence', stageQuestionCount: 10, clearedStageIds: [1], ...over }) as never;
    const s0 = detectLibraryClear(null, v({}));
    expect(s0.started).toBeNull(); // 새로 연 화면
    const after = v({ stage: { id: 3 }, stageMode: 'escape', stagePhase: 'transit', stageQuestionCount: 0, clearedStageIds: [1, 2] });
    const s1 = detectLibraryClear(s0.next, after);
    expect(s1.started).toEqual({ total: 10 });
    expect(detectLibraryClear(s1.next, after).started).toBeNull(); // 같은 완료 상태가 다시 와도 다시 시작하지 않음
    expect(detectLibraryClear(null, after).started).toBeNull(); // 완료 뒤 새로고침·재접속
    const stage1 = v({ stage: { id: 1 }, stageMode: 'crossword', clearedStageIds: [] });
    expect(detectLibraryClear(detectLibraryClear(null, stage1).next, v({ clearedStageIds: [1] })).started).toBeNull(); // Stage 1 완료는 아님
  });
});

describe('A 도착: 소망호가 왼쪽 밖에서 들어와 도서관 입구 앞에 멈춘다 (장면 좌표)', () => {
  it('정차: 열차 가운데 = 열린 통로 가운데(밝은 통로 x 801–1121 → 961), 출발은 화면 왼쪽 밖', () => {
    const t = AT.stop;
    expect(Math.abs(t.x + t.w / 2 - 961)).toBeLessThanOrEqual(2);
    expect(t.x + AT.from + t.w).toBeLessThanOrEqual(0); // 시작: 오른쪽 끝 ≤ 0
    expect(AT.from).toBeLessThan(0); // 왼쪽 → 오른쪽
  });
  it('크기·높이는 완료 연출 열차와 같고(바퀴가 앞쪽 레일 y 972), 브리핑 판과 겹치지 않으며 통로 위쪽은 그대로 보인다', () => {
    const t = AT.stop;
    expect([t.y, t.w, t.h]).toEqual([D.train.y, D.train.w, D.train.h]);
    expect(t.y).toBeGreaterThanOrEqual(L.arrival.panel.y + L.arrival.panel.h);
    expect(t.y).toBeGreaterThan(600); // 통로 아치·등불(약 y 260–600)은 가리지 않음
  });
});

describe('레일 v3 (2026-11-12 승인 railwayRevision 3)', () => {
  it('도착은 열린 통로용 v3, 완료는 원래 도서관용 v3 레일. 예전 레일 그림은 되돌리기용으로 남김', () => {
    expect(STAGE2_ASSETS.approved.railwayOpen).toBe('/assets/stage2/approved-concept-v1/railway-open-overlay-v3.png');
    expect(STAGE2_ASSETS.approved.railway).toBe('/assets/stage2/approved-concept-v1/railway-overlay-v3.png');
    expect(STAGE2_RAILWAY_V1).toEqual({
      railway: '/assets/stage2/approved-concept-v1/railway-overlay.png',
      railwayOpen: '/assets/stage2/approved-concept-v1/railway-open-overlay.png',
    });
  });
  it.skipIf(!existsSync(MANIFEST))('앞쪽 레일 y 972 = 소망호 바퀴 아래끝 (도착 정차·완료 통과 모두, 가로로만 움직임)', () => {
    const r = JSON.parse(readFileSync(MANIFEST, 'utf8')).railwayRevision;
    expect([r.rearRailY, r.frontRailY, r.gauge]).toEqual([940, 972, 32]);
    for (const t of [AT.stop, D.train]) expect(Math.abs(t.y + (TRAIN_IMAGE.wheelBottom * t.w) / TRAIN_IMAGE.w - r.frontRailY)).toBeLessThanOrEqual(1.5);
    expect(L.arrival.railway.y).toBeLessThan(r.rearRailY);
    expect(L.arrival.railway.y + L.arrival.railway.h).toBeGreaterThan(r.frontRailY);
  });
});

describe('HUD 프레임 v2 (깨끗한 그림, 9-slice)', () => {
  /** 9-slice: 원본 좌표 → 화면 좌표 (border-image stretch와 같은 계산). slice [위, 오른쪽, 아래, 왼쪽], scale = 화면 px / 원본 px (테두리) */
  const map = (v: number, size: number, a: number, b: number, out: number, k: number) =>
    v <= a ? v * k : v >= size - b ? out - (size - v) * k : a * k + ((v - a) * (out - (a + b) * k)) / (size - a - b);
  it('진행도·제목 프레임은 깨끗한 v2 그림, 보호 여백 그대로, 예전 v1 그림은 되돌리기용으로 남김', () => {
    expect(STAGE2_ASSETS.hudProgress).toEqual({ url: '/assets/stage2/approved-concept-v1/hud-progress-frame-clean-v2.png', slice: [32, 39, 75, 63] });
    expect(STAGE2_ASSETS.hudStage).toEqual({ url: '/assets/stage2/approved-concept-v1/hud-stage-frame-clean-v2.png', slice: [46, 62, 46, 66] });
    expect(STAGE2_HUD_V1).toEqual({ stage: '/assets/stage2/v1/hud-stage-frame-v1.png', progress: '/assets/stage2/v1/hud-progress-frame-v1.png' });
  });
  it('실제 크기에서 테두리가 겹치지 않고 모서리 비율이 유지된다 (세로는 원본 비율 그대로)', () => {
    for (const [n, r, src, k] of [[STAGE2_ASSETS.hudProgress, L.quiz.progress, [312, 134], STAGE2_HUD_SCALE.progress], [STAGE2_ASSETS.hudStage, L.title, [540, 136], STAGE2_HUD_SCALE.stage]] as const) {
      const [t, rr, bt, l] = n.slice;
      expect((t + bt) * k).toBeLessThanOrEqual(r.h);
      expect((l + rr) * k).toBeLessThanOrEqual(r.w);
      expect(Math.abs(k - r.h / src[1])).toBeLessThan(0.002); // 세로 배율 = 높이 비율 → 세로 늘림 없음
    }
  });
  it('진행 막대(0·50·100%)는 진행도 슬롯 안 — 둥근 양 끝(원본 x 44–54, 272–282)을 넘지 않음', () => {
    const P = L.quiz.progress, k = STAGE2_HUD_SCALE.progress, [t, rr, bt, l] = STAGE2_ASSETS.hudProgress.slice;
    const x = (v: number) => P.x + map(v, 312, l, rr, P.w, k);
    const y = (v: number) => P.y + map(v, 134, t, bt, P.h, k);
    const slot = { x: x(54), y: y(68), w: x(272) - x(54), h: y(101) - y(68) };
    const bar = L.quiz.progressBar;
    for (const ratio of [0, 0.5, 1]) {
      const fill = { ...bar, w: bar.w * ratio };
      expect(fill.x).toBeGreaterThanOrEqual(slot.x);
      expect(fill.x + fill.w).toBeLessThanOrEqual(slot.x + slot.w);
      expect(fill.y).toBeGreaterThanOrEqual(slot.y);
      expect(fill.y + fill.h).toBeLessThanOrEqual(slot.y + slot.h);
    }
    expect(Math.abs(bar.y + bar.h / 2 - (slot.y + slot.h / 2))).toBeLessThanOrEqual(1); // 슬롯 가운데
    // 「문제 n / N」은 슬롯 위 판(원본 y 20–62) 안, 그 가운데
    const txt = L.quiz.progressText;
    expect(txt.y).toBeGreaterThanOrEqual(y(20));
    expect(txt.y + txt.h).toBeLessThanOrEqual(y(62) + 1);
    expect(txt.y + txt.h).toBeLessThanOrEqual(slot.y);
  });
});
