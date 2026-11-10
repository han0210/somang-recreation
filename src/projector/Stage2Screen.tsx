/**
 * 프로젝터 STAGE 2 「기억의 도서관」 퀴즈쇼 화면 (공개 상태만 읽음, 조작 요소 없음) — Codex Option A.
 *
 *  ┌ 제목 ─── STAGE 2 · 기억의 도서관 ─── 문제 n / N ─── 남은 시간 ┐
 *  │ 서가·형제 배너 │   중앙 질문판 (유형 · 문제 · 보기 2 × 2)   │ 서가·자매 배너 │
 *  │ 형제 책상 2 × 5 │                                            │ 자매 책상 2 × 5 │
 *  └──────────────────────── 연속 목재 바닥 (배경) ─────────────────┘
 *
 * - 배치: stage2Layout.ts (Codex 명세 1920 좌표). 그림: stage2Assets.ts (public/assets/stage2/v1).
 * - 문제·보기·진행·타이머·이름·점수는 모두 공개 상태에서 그린다. 정답은 view.answer가 생긴 뒤에만 표시한다
 *   (공개 전에는 어느 보기도 구별하지 않는다). 점수는 서버 값 그대로, 연출은 표시일 뿐이다.
 * - 타이머는 정보 표시용: 운영자가 시작했을 때만 줄고, 0이면 「시간 종료」만 보인다.
 * - 미션 브리핑과 완료 연출(기억의 문 열림 → 단계 사이 로비)도 여기서 그린다.
 */
import { stageHeading } from '../game/stageNames';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import type { PublicParticipant, PublicView } from '../game/publicView';
import { timerView } from '../game/timer';
import { isSafeIdleSpritePath } from '../lobby/assets/idleSprites';
import { loadLobbyArt } from '../lobby/assets/lobbyArt';
import { GAME_SUBTITLE, GAME_TITLE } from '../shared/branding';
import { PixelAvatar } from '../shared/PixelAvatar';
import { splitSides } from './stage1Layout';
import { nineSlice, STAGE2_ASSETS } from './stage2Assets';
import {
  answerJustRevealed, type Box, choiceFontPx, gainBox, gainSparkleBox, detectScoreGains, formatTimer, promptFontPx, px, questionProgress, shortAnswerFontPx,
  type ScoreGain, seatBox, STAGE2_LAYOUT as L,
} from './stage2Layout';

/** 정답·점수 연출 시간 (Stage 1과 같은 값) */
const EFFECT_MS = 2600;
const box = (b: Box): CSSProperties => ({ left: px(b.x), top: px(b.y), width: px(b.w), height: px(b.h) });
const KIND_LABEL: Record<string, string> = { text: '일반 문제', image: '이미지 문제', name: '이름 문제' };

export function Stage2Screen({ view }: { view: PublicView }) {
  const gains = useScoreGains(view);
  const revealFx = useRevealEffect(view);
  if (!view.stage) return null;
  if (view.stagePhase === 'briefing') return <Stage2Briefing view={view} />;
  return (
    <div className="xw-screen s2">
      <LibraryBackdrop />
      <Shelves />
      <Stage2Banners view={view} />
      <QuizBoard view={view} revealFx={revealFx} />
      <Stage2Seats view={view} gains={gains} />
      <Stage2Hud view={view} />
    </div>
  );
}

function LibraryBackdrop() {
  return (
    <>
      <img className="s2-bg" src={STAGE2_ASSETS.background} alt="" aria-hidden />
      <div className="s2-shade" style={{ background: L.shade.color, opacity: L.shade.opacity }} aria-hidden />
    </>
  );
}

/**
 * 좌우 3열 서가 (명세 위치·크기·투명도 0.7). 그림은 늘리지 않고 비율 그대로 높이에 맞춘 뒤 좌우를 잘라 넣는다
 * (명세 상자 160 × 545는 원본 비율 310 × 726과 달라, 시안처럼 가로로 눌리지 않게 함).
 */
function Shelves() {
  const s = L.shelves;
  return (
    <>
      {(['left', 'right'] as const).flatMap((side) => (side === 'left' ? s.left : s.right).map((x, i) => (
        <div key={`${side}${i}`} className="s2-shelf" aria-hidden
          style={{ ...box({ x, y: s.y, w: s.w, h: s.h }), opacity: s.opacity, backgroundImage: `url(${STAGE2_ASSETS.shelves[i]})` }} />
      )))}
    </>
  );
}

function Stage2Hud({ view }: { view: PublicView }) {
  const h = L.hud;
  const { n, total, ratio } = questionProgress(view);
  return (
    <>
      <div className="s2-frame" style={{ ...box(h.title), ...nineSlice(STAGE2_ASSETS.hudTitle, 0.76) }} aria-hidden />
      <div className="s2-hud-text s2-title" style={box(h.title)}>
        <span className="s2-title-main" lang="en">{GAME_TITLE}</span>
        <span className="s2-title-sub">{GAME_SUBTITLE}</span>
      </div>
      <div className="s2-frame" style={{ ...box(h.stage), ...nineSlice(STAGE2_ASSETS.hudStage, 0.76) }} aria-hidden />
      <div className="s2-hud-text s2-stage" style={box(h.stage)}>{stageHeading(view.stage!.id, view.stage!.title)}</div>
      <div className="s2-frame" style={{ ...box(h.progress), ...nineSlice(STAGE2_ASSETS.hudProgress, 0.75) }} aria-hidden />
      <div className="s2-progress-text" style={{ left: px(1232), top: px(34), height: px(28) }}>문제 {n} / {total}</div>
      <div className="s2-progress-bar" style={box(h.progressBar)} role="progressbar" aria-valuenow={n} aria-valuemin={0} aria-valuemax={total}>
        <span style={{ width: `${100 * ratio}%` }} />
      </div>
      <div className="s2-frame" style={{ ...box(h.timer), ...nineSlice(STAGE2_ASSETS.hudTimer, 0.76) }} aria-hidden />
      <Stage2Timer view={view} />
    </>
  );
}

/** 정보용 타이머: 운영자가 시작한 뒤에만 줄어든다. 0이면 「시간 종료」 (D4) */
function Stage2Timer({ view }: { view: PublicView }) {
  const now = useNow(view.timer?.runningSince != null ? 250 : null);
  const t = timerView(view.timer, view.timerDefaultMs, now);
  return (
    <div className={`s2-timer ${t.timeUp ? 'up' : ''} ${t.running ? 'running' : ''}`} style={box({ x: 1690, y: 30, w: 180, h: 76 })} role="timer">
      {t.timeUp ? <span className="s2-timer-up">시간 종료</span> : (
        <>
          <span className="s2-timer-label">남은 시간</span>
          <span className="s2-timer-value">{formatTimer(t.remainingMs)}</span>
        </>
      )}
    </div>
  );
}

function useNow(intervalMs: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (intervalMs === null) return undefined;
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** 좌우 그룹 배너: 표시용 이름과 입장 인원 (팀 점수 없음) */
function Stage2Banners({ view }: { view: PublicView }) {
  const { left, right } = splitSides(view.participants);
  const banner = (side: 'left' | 'right', label: string, count: number) => {
    const b = L.banners[side];
    return (
      <div key={side} className={`s2-banner ${side}`} style={box(b)}>
        <img src={side === 'left' ? STAGE2_ASSETS.bannerLeft : STAGE2_ASSETS.bannerRight} alt="" aria-hidden />
        <span className="s2-banner-label" style={{ top: px(134) }}>{label}</span>
        <span className="s2-banner-count" style={{ top: px(166) }}>({count}명)</span>
      </div>
    );
  };
  return <>{banner('left', '형제', left.length)}{banner('right', '자매', right.length)}</>;
}

/** 중앙 질문판: 유형 · 문제 문장(또는 이미지) · 보기 2 × 2. 정답은 공개 뒤에만 표시 */
function QuizBoard({ view, revealFx }: { view: PublicView; revealFx: string | null }) {
  const q = view.question;
  const isImage = !!q && (q.kind === 'image' || !!q.imageUrl);
  const cardYs = isImage ? L.image.cardYs : L.cards.ys;
  const cardH = isImage ? L.image.cardH : L.cards.h;
  const choices = q?.choices ?? [];
  const correctIndex = view.answer !== null ? choices.indexOf(view.answer) : -1;
  // 주관식: 보기 없이 말로 답하고 운영자가 판정 (공개 상태에는 보기가 오지 않는다)
  const isShort = !!q && !isImage && choices.length === 0;
  return (
    <>
      <div className="s2-frame s2-board" style={{ ...box(L.board), ...nineSlice(STAGE2_ASSETS.board, 1) }} aria-hidden />
      {q && <div className="s2-tag" style={box(L.tag)}>{isShort ? '주관식' : KIND_LABEL[q.kind] ?? '문제'}</div>}
      {!q && <div className="s2-prompt idle" style={{ ...box(L.prompt), fontSize: px(26) }}>잠시 후 문제가 시작됩니다</div>}
      {q && !isImage && (
        <div className="s2-prompt" style={{ ...box(L.prompt), padding: `0 ${px(L.promptPadX)}`, fontSize: px(promptFontPx(q.prompt, L.prompt.w - 2 * L.promptPadX, L.prompt.h)) }}>
          <span>{q.prompt}</span>
        </div>
      )}
      {q && isImage && (
        <>
          <div className="s2-prompt line" style={{ ...box(L.image.line), fontSize: px(promptFontPx(q.prompt, L.image.line.w, L.image.line.h + 30, 28, 18)) }}>
            <span>{q.prompt}</span>
          </div>
          <QuestionImage key={q.id} url={q.imageUrl} />
        </>
      )}
      {q && q.hints.length > 0 && (
        <div className="s2-hints" style={box({ x: 560, y: isImage ? 560 : 440, w: 800, h: 22 })}>
          {q.hints.map((h, i) => <span key={i}>힌트 {i + 1}. {h}</span>)}
        </div>
      )}
      {choices.map((c, i) => {
        const b: Box = { x: L.cards.xs[i % 2]!, y: cardYs[Math.floor(i / 2)]!, w: L.cards.w, h: cardH };
        const state = correctIndex < 0 ? '' : i === correctIndex ? 'correct' : 'dim';
        return (
          <div key={`${q?.id}:${i}`} className={`s2-card ${state}`} style={box(b)}>
            <div className="s2-card-bg" style={nineSlice(STAGE2_ASSETS.cards[i % 4]!, 0.5)} aria-hidden />
            <span className="s2-card-no" style={{ left: px(20), top: px(cardH / 2 - 28), width: px(56), height: px(56), fontSize: px(27) }}>{i + 1}</span>
            <span className="s2-card-text" style={{ left: px(98), right: px(22), fontSize: px(choiceFontPx(c, L.cards.w, cardH)) }}>{c}</span>
          </div>
        );
      })}
      {revealFx && correctIndex >= 0 && (
        <img key={revealFx} className="s2-sparkle" src={STAGE2_ASSETS.sparkle} alt="" aria-hidden
          style={box({ x: L.cards.xs[correctIndex % 2]! + L.cards.w - 150, y: cardYs[Math.floor(correctIndex / 2)]! - 40, w: 161, h: 129 })} />
      )}
      {isShort && <ShortAnswerPanel answer={view.answer} revealFx={revealFx} />}
      {q && view.answer !== null && correctIndex < 0 && choices.length > 0 && (
        <div className="s2-answer-line" style={box({ x: 560, y: 760, w: 800, h: 40 })}>정답: {view.answer}</div>
      )}
    </>
  );
}

/**
 * 주관식 답 패널 (보기 카드 2 × 2 자리 한 장). 공개 전: 말로 답하라는 안내만 (정답 없음).
 * 정답 공개 후: 공개 상태로 온 정답을 크게 표시 (정답 판정·점수는 운영자가 한다).
 */
function ShortAnswerPanel({ answer, revealFx }: { answer: string | null; revealFx: string | null }) {
  const b = L.shortAnswer;
  const revealed = answer !== null;
  return (
    <>
      <div className={`s2-card s2-short ${revealed ? 'correct' : ''}`} style={box(b)}>
        <div className="s2-card-bg" style={nineSlice(STAGE2_ASSETS.cards[revealed ? 2 : 1]!, 0.5)} aria-hidden />
        {revealed ? (
          <>
            <span className="s2-short-label" style={{ top: px(26), fontSize: px(22) }}>정답</span>
            <span className="s2-short-answer" style={{ top: px(62), height: px(140), left: px(40), right: px(40), fontSize: px(shortAnswerFontPx(answer)) }}>{answer}</span>
          </>
        ) : (
          <span className="s2-short-wait" style={{ fontSize: px(30) }}>손을 들고 말로 답해 주세요</span>
        )}
      </div>
      {revealFx && revealed && (
        <img key={revealFx} className="s2-sparkle" src={STAGE2_ASSETS.sparkle} alt="" aria-hidden style={box({ x: b.x + b.w - 170, y: b.y - 40, w: 161, h: 129 })} />
      )}
    </>
  );
}

/** 이미지 문제: 비율 유지(contain). 주소가 없거나 불러오지 못하면 조용한 대체 패널 (FR-019) */
function QuestionImage({ url }: { url?: string }) {
  const [failed, setFailed] = useState(false);
  const a = L.image.area;
  if (!url || failed) {
    return (
      <div className="s2-image-fallback" style={box(a)} role="img" aria-label="이미지를 불러올 수 없습니다">
        <span className="s2-image-icon" aria-hidden />
        <span>이미지를 불러올 수 없습니다</span>
      </div>
    );
  }
  return <img className="s2-image" src={url} alt="문제 이미지" style={box(a)} onError={() => setFailed(true)} />;
}

/** 참가자 캐릭터: 승인된 Idle PNG가 있으면 그 그림, 없으면 기존 픽셀 아바타 (새 그림 없음) */
function SeatCharacter({ p }: { p: PublicParticipant }) {
  const sprite = p.avatar.idleSprite;
  if (isSafeIdleSpritePath(sprite)) return <img className="s2-char-img" src={sprite} alt="" />;
  return <span className="s2-char-fallback" style={{ height: px(L.character.fallbackH) }}><PixelAvatar spec={p.avatar} width="auto" className="s2-char-avatar" /></span>;
}

/** 좌우 책상 2 × 5: 입장한 참가자만 좌석 순으로. 빈 좌석은 숨긴다 (좌우 영역 폭은 그대로) */
function Stage2Seats({ view, gains }: { view: PublicView; gains: ScoreGain[] }) {
  const { left, right } = splitSides(view.participants);
  const c = L.character;
  const seat = (side: 'left' | 'right', p: PublicParticipant, i: number) => {
    const b = seatBox(side, i);
    const gain = gains.find((g) => g.participantId === p.id);
    return (
      <div key={p.id} className={`s2-seat ${side} ${gain ? 'scored' : ''}`} data-participant={p.id}>
        <img className="s2-desk" src={side === 'left' ? STAGE2_ASSETS.deskLeft : STAGE2_ASSETS.deskRight} alt="" aria-hidden style={box(b)} />
        {/* 의자 등받이 앞, 책상 상판 뒤: 책상 위에 그리고 상판 선(deskTop)에서 잘라 앉은 모습으로 보이게 한다 */}
        {/* 잘라 보이는 칸은 좌석 폭(clipW)만큼: 128 칸의 좌우 투명 여백이 화면 가장자리 밖으로 나가지 않게 한다 */}
        <div className="s2-char" style={box({ x: b.x + (b.w - c.clipW) / 2, y: b.y + c.dy, w: c.clipW, h: L.seatDeskTop - c.dy })}>
          <div className="s2-char-body" style={{ width: px(c.w), height: px(c.h), marginLeft: px((c.clipW - c.w) / 2) }}><SeatCharacter p={p} /></div>
        </div>
        <div className="s2-seat-name" style={box({ x: b.x + 6, y: b.y + L.seatText.name.y, w: b.w - 12, h: L.seatText.name.h })}>{p.name}</div>
        <div className="s2-seat-score" style={box({ x: b.x + 10, y: b.y + L.seatText.score.y, w: b.w - 20, h: L.seatText.score.h })}>{p.points}</div>
        {gain && (
          <>
            <img key={`fx${gain.key}`} className="s2-sparkle small" src={STAGE2_ASSETS.sparkle} alt="" aria-hidden style={box(gainSparkleBox(b))} />
            <div key={gain.key} className="s2-gain" style={box(gainBox(b))} role="status">+{gain.delta}점</div>
          </>
        )}
      </div>
    );
  };
  return <>{left.map((p, i) => seat('left', p, i))}{right.map((p, i) => seat('right', p, i))}</>;
}

/** 같은 화면 안에서 새로 오른 점수만 연출 (새로 연 화면·재접속은 연출 없음) */
function useScoreGains(view: PublicView): ScoreGain[] {
  const prev = useRef<PublicView | null>(null);
  const shown = useRef(new Set<string>());
  const [current, setCurrent] = useState<ScoreGain[]>([]);
  useEffect(() => {
    const fresh = detectScoreGains(prev.current, view).filter((g) => !shown.current.has(g.key));
    prev.current = view;
    if (!fresh.length) return;
    fresh.forEach((g) => shown.current.add(g.key));
    setCurrent((cur) => [...cur.filter((g) => !fresh.some((f) => f.participantId === g.participantId)), ...fresh]);
    const t = setTimeout(() => setCurrent((cur) => cur.filter((g) => !fresh.includes(g))), EFFECT_MS);
    return () => clearTimeout(t);
  }, [view]);
  return current;
}

/** 같은 화면 안에서 정답이 방금 공개되면 한 번 반짝임 (새로 연 화면은 정답 표시만, 효과 없음) */
function useRevealEffect(view: PublicView): string | null {
  const prev = useRef<PublicView | null>(null);
  const [fx, setFx] = useState<string | null>(null);
  useEffect(() => {
    const just = answerJustRevealed(prev.current, view);
    prev.current = view;
    if (!just) return undefined;
    setFx(`${view.question!.id}:${Date.now()}`);
    const t = setTimeout(() => setFx(null), EFFECT_MS);
    return () => clearTimeout(t);
  }, [view]);
  return fx;
}

function Stage2Briefing({ view }: { view: PublicView }) {
  const b = view.stage!.briefing;
  return (
    <div className="xw-screen s2">
      <LibraryBackdrop />
      <Shelves />
      <div className="s2-briefing">
        <div className="xw-brief-stage">{stageHeading(view.stage!.id, view.stage!.title)}</div>
        <div className="xw-brief-head">{b?.headline ?? view.stage!.title}</div>
        {(b?.lines ?? []).map((l, i) => <p key={i}>{l}</p>)}
        <div className="xw-brief-wait">운영자가 「게임 시작」을 누르면 시작합니다</div>
      </div>
    </div>
  );
}

/**
 * Stage 2 완료 연출: 도서관 스테이지에서 완료가 기록되는 순간(같은 화면에서 본 경우만) 한 번.
 * 기억의 문 전용 그림은 없어 도서관 배경 + 글자 + 로비 열차 그림(재사용)으로 보여 준다.
 */
export function useLibraryClear(view: PublicView, durationMs = 6500): boolean {
  const last = useRef<{ cleared: number; library: boolean } | null>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const prev = last.current;
    const cleared = view.clearedStageIds.length;
    last.current = { cleared, library: view.phase === 'playing' && view.stage?.id === 2 && view.stageMode === 'sequence' };
    if (prev && cleared > prev.cleared && prev.library) {
      setShown(true);
      const t = setTimeout(() => setShown(false), durationMs);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [view, durationMs]);
  return shown;
}

export function LibraryClearOverlay() {
  const [train, setTrain] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    loadLobbyArt().then((art) => { if (alive) setTrain(art.train.canvas.toDataURL()); }, () => undefined);
    return () => { alive = false; };
  }, []);
  return (
    <div className="xw-screen s2 xw-clear">
      <LibraryBackdrop />
      <Shelves />
      <div className="xw-clear-text s2-clear-text">
        <div className="xw-clear-head">기억의 문이 열렸습니다!</div>
        <div className="xw-clear-sub">SPEED QUIZ 완료 · 다음 스테이지 입구로 이동합니다</div>
      </div>
      {train && <img className="xw-clear-train" src={train} alt="" />}
    </div>
  );
}
