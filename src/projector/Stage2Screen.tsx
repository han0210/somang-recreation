/**
 * 프로젝터 STAGE 2 「기억의 도서관」 퀴즈쇼 화면 (공개 상태만 읽음, 조작 요소 없음) — 승인 시안 approved-concept-v1 (2026-11-11).
 *
 *  A 도착·미션 브리핑: 열린 통로 배경 + 짝 레일 + 왼쪽 미션 판 (「게임 시작」은 운영자 화면에만)
 *    도착 연출 (2026-11-11, STAGE 1과 같은 단계 계산·검은 화면 전환): 소망호가 왼쪽 밖에서 들어와 도서관 입구 앞 정차
 *    → 통로 빛이 한 번 밝아짐 → 미션 판 → (운영자 「게임 시작」) → 검은 화면 → SPEED QUIZ
 *  B 퀴즈:  ┌──────── STAGE 2 제목 판 ──────── 문제 n / N ┐
 *           │    작은 질문판 (n번 · 유형 / 문제 / 보기·상태)     │
 *           └ 형제 뒷줄·앞줄 단상 ── TOP 5 ── 자매 뒷줄·앞줄 단상 ┘ (최종 시안, Room 1 순위판·왕관 재사용)
 *  C 완료:  원래 도서관 벽 + 레일 + 가운데 완료 판
 *
 * - 배치: stage2Layout.ts (layout.json 1920 좌표). 그림: stage2Assets.ts (approved). 시안 PNG는 비교용일 뿐, 화면은 개별 그림 + 공개 상태로 조립한다.
 * - 문제·보기·진행·타이머·이름·점수는 모두 공개 상태에서 그린다. 정답은 view.answer가 생긴 뒤에만 표시한다
 *   (공개 전에는 어느 보기도 구별하지 않는다). 점수는 서버 값 그대로, 연출은 표시일 뿐이다.
 * - 타이머는 정보 표시용: 운영자가 시작했을 때만 보이고 줄어든다. 0이면 「시간 종료」만 보인다.
 */
import { stageHeading } from '../game/stageNames';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import type { PublicParticipant, PublicView } from '../game/publicView';
import { timerView } from '../game/timer';
import { isSafeIdleSpritePath } from '../lobby/assets/idleSprites';
import { PixelAvatar } from '../shared/PixelAvatar';
import { STAGE1_ASSETS } from './stage1Assets';
import { splitSides } from './stage1Layout';
import { nineSlice, STAGE2_ASSETS } from './stage2Assets';
import {
  answerJustRevealed, type Box, choiceFontPx, detectScoreGains, formatTimer, gainBox, gainSparkleBox, promptFontPx, px,
  questionProgress, type ScoreGain, seatBox, shortAnswerFontPx, STAGE2_LAYOUT as L, TEAMS, TOP5_TEXT_H, top5NameFontPx, top5Rows, seatNameFontPx,
  detectLibraryClear, type LibraryClearSnapshot, STAGE2_ARRIVAL_TRAIN, STAGE2_HUD_SCALE, STAGE2_DEPARTURE, stage2DepartureTotalMs,
} from './stage2Layout';
import { introTotalMs, STAGE1_BLACKOUT, STAGE2_INTRO } from './stage1Intro';
import type { Stage1IntroView } from './useStage1Intro';
import { TrainPassengers } from './TrainPassengers';
import { trainPassengers } from '../lobby/seatedPassengers';
import type { SeatedPassenger } from '../lobby/seatedPassengers';

/** 정답·점수 연출 시간 (Stage 1과 같은 값) */
const EFFECT_MS = 2600;
const box = (b: Box): CSSProperties => ({ left: px(b.x), top: px(b.y), width: px(b.w), height: px(b.h) });
const KIND_LABEL: Record<string, string> = { text: '객관식', image: '이미지 문제', name: '이름 문제' };
const A = STAGE2_ASSETS.approved;
/** 소망호 승인 그림 (Stage 1·로비와 같은 파일, 차체 글자 없음) */
const TRAIN_URL = STAGE1_ASSETS.train;

/**
 * @param intro 도착·시작 전환 연출 단계 (ProjectorScreen의 useStageIntro, STAGE 1과 같은 훅). 없으면(미리보기 등) 연출 없이 끝 상태
 */
export function Stage2Screen({ view, intro = null }: { view: PublicView; intro?: Stage1IntroView | null }) {
  const gains = useScoreGains(view);
  const revealFx = useRevealEffect(view);
  if (!view.stage) return null;
  // 「게임 시작」 직후 검게 닫히는 동안은 브리핑 화면을 그대로 두고, 완전히 검어진 뒤 퀴즈 화면으로 바꾼다 (STAGE 1과 같음)
  if (view.stagePhase === 'briefing' || intro?.phase === 'blackoutOut') {
    return <Stage2Briefing key={intro?.enterAnchor ?? 'settled'} view={view} intro={intro} />;
  }
  const Q = L.quiz;
  return (
    <div className="xw-screen s2 s2v2">
      {intro?.phase === 'blackoutIn' && (
        <div className="s1-blackout in" aria-hidden
          style={{ '--s1-b': `${STAGE1_BLACKOUT.outMs + STAGE1_BLACKOUT.holdMs - intro.elapsedMs}ms` } as CSSProperties} />
      )}
      <Img url={A.library} r={{ x: 0, y: 0, w: 1920, h: 1080 }} />
      <Img url={A.panel} r={Q.panel} />
      <QuizBoard view={view} revealFx={revealFx} />
      <TitlePlate view={view} />
      <Stage2Progress view={view} />
      {view.timer !== null && <Stage2Timer view={view} />}
      <Stage2Seats view={view} gains={gains} />
      <Top5Board ranking={view.ranking} />
    </div>
  );
}

/** 그림 한 장: 상자에 맞춰 늘려 그린다 (시안 layout.json과 같은 변환). 그림 주소가 없으면 그리지 않는다 */
function Img({ url, r, className = '' }: { url?: string; r: Box; className?: string }) {
  if (!url) return null;
  return <img className={`s2-img ${className}`} src={url} alt="" aria-hidden draggable={false} style={box(r)} />;
}

/** 제목 판 + 「STAGE 2 — 기억의 도서관」 (모든 화면 공통) */
function TitlePlate({ view }: { view: PublicView }) {
  return (
    <>
      <div className="s2-hud-frame" style={{ ...box(L.title), ...nineSlice(STAGE2_ASSETS.hudStage, STAGE2_HUD_SCALE.stage) }} aria-hidden />
      <div className="s2-title-text" style={box(L.title)}>{stageHeading(view.stage?.id ?? 2, view.stage?.title)}</div>
    </>
  );
}

/** 문제 n / N + 막대 (진행도 판) */
function Stage2Progress({ view }: { view: PublicView }) {
  const Q = L.quiz;
  const { n, total, ratio } = questionProgress(view);
  return (
    <>
      <div className="s2-hud-frame" style={{ ...box(Q.progress), ...nineSlice(STAGE2_ASSETS.hudProgress, STAGE2_HUD_SCALE.progress) }} aria-hidden />
      <div className="s2-progress-text" style={box(Q.progressText)}>문제 {n} / {total}</div>
      <div className="s2-progress-bar" style={box(Q.progressBar)} role="progressbar" aria-valuenow={n} aria-valuemin={0} aria-valuemax={total}>
        <span style={{ width: `${100 * ratio}%` }} />
      </div>
    </>
  );
}

/** 정보용 타이머: 운영자가 시작한 뒤에만 보이고 줄어든다. 0이면 「시간 종료」 (D4) */
function Stage2Timer({ view }: { view: PublicView }) {
  const now = useNow(view.timer?.runningSince != null ? 250 : null);
  const t = timerView(view.timer, view.timerDefaultMs, now);
  const r = L.quiz.timer;
  return (
    <>
      <Img url={STAGE2_ASSETS.hudTimer.url} r={r} />
      <div className={`s2-timer ${t.timeUp ? 'up' : ''} ${t.running ? 'running' : ''}`} style={box({ x: r.x + 72, y: r.y + 8, w: r.w - 86, h: r.h - 16 })} role="timer">
        {t.timeUp ? <span className="s2-timer-up">시간 종료</span> : (
          <>
            <span className="s2-timer-label">남은 시간</span>
            <span className="s2-timer-value">{formatTimer(t.remainingMs)}</span>
          </>
        )}
      </div>
    </>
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

/**
 * 큰 질문판 안: 「n번 · 유형」 · 문제 문장(또는 한 줄 + 그림) · 보기 2 × 2 또는 주관식 상태.
 * 주관식(시안 B): 큰 문제 문장 + 「정답 공개 대기」 → 공개 뒤 정답 칸. 객관식·이미지는 기존 배치(보기 카드)를 질문판 안에 맞췄다.
 * 정답은 공개 뒤에만 표시한다.
 */
function QuizBoard({ view, revealFx }: { view: PublicView; revealFx: string | null }) {
  const Q = L.quiz;
  const q = view.question;
  const isImage = !!q && (q.kind === 'image' || !!q.imageUrl);
  const cardYs = isImage ? Q.image.cardYs : Q.cards.ys;
  const cardH = isImage ? Q.image.cardH : Q.cards.h;
  const choices = q?.choices ?? [];
  const correctIndex = view.answer !== null ? choices.indexOf(view.answer) : -1;
  // 주관식: 보기 없이 말로 답하고 운영자가 판정 (공개 상태에는 보기가 오지 않는다)
  const isShort = !!q && choices.length === 0;
  const { n } = questionProgress(view);
  if (!q) return <div className="s2-prompt idle" style={{ ...box(Q.prompt), fontSize: px(32) }}>잠시 후 문제가 시작됩니다</div>;
  const textBox = isShort ? Q.prompt : Q.promptChoice;
  return (
    <>
      <div className="s2-tag" style={box(Q.tag)}>{n}번 · {isShort && !isImage ? '주관식' : KIND_LABEL[q.kind] ?? '문제'}</div>
      {q.hints.length > 0 && (
        <div className="s2-hints" style={box(Q.hints)}>{q.hints.map((h, i) => <span key={i}>힌트 {i + 1}. {h}</span>)}</div>
      )}
      {!isImage && (
        <div className={`s2-prompt ${isShort ? 'big' : ''}`}
          style={{ ...box(textBox), fontSize: px(isShort ? promptFontPx(q.prompt, textBox.w, textBox.h, 46, 26, 1.5) : promptFontPx(q.prompt, textBox.w, textBox.h, 40, 24)) }}>
          <span>{q.prompt}</span>
        </div>
      )}
      {isImage && (
        <>
          <div className="s2-prompt line" style={{ ...box(Q.image.line), fontSize: px(promptFontPx(q.prompt, Q.image.line.w, Q.image.line.h + 20, 30, 18, 1.15)) }}>
            <span>{q.prompt}</span>
          </div>
          <QuestionImage key={q.id} url={q.imageUrl} />
        </>
      )}
      {choices.map((c, i) => {
        const r: Box = { x: Q.cards.xs[i % 2]!, y: cardYs[Math.floor(i / 2)]!, w: Q.cards.w, h: cardH };
        const state = correctIndex < 0 ? '' : i === correctIndex ? 'correct' : 'dim';
        const no = Math.min(56, cardH - 12);
        return (
          <div key={`${q.id}:${i}`} className={`s2-card ${state}`} style={box(r)}>
            <div className="s2-card-bg" style={nineSlice(STAGE2_ASSETS.cards[i % 4]!, 0.5)} aria-hidden />
            <span className="s2-card-no" style={{ left: px(18), top: px(cardH / 2 - no / 2), width: px(no), height: px(no), fontSize: px(no * 0.48) }}>{i + 1}</span>
            <span className="s2-card-text" style={{ left: px(no + 34), right: px(22), fontSize: px(choiceFontPx(c, Q.cards.w, cardH)) }}>{c}</span>
          </div>
        );
      })}
      {revealFx && correctIndex >= 0 && (
        <img key={revealFx} className="s2-sparkle" src={STAGE2_ASSETS.sparkle} alt="" aria-hidden
          style={box({ x: Q.cards.xs[correctIndex % 2]! + Q.cards.w - 150, y: cardYs[Math.floor(correctIndex / 2)]! - 40, w: 161, h: 129 })} />
      )}
      {isShort && <ShortAnswerState answer={view.answer} revealFx={revealFx} image={isImage} />}
      {view.answer !== null && correctIndex < 0 && choices.length > 0 && (
        <div className="s2-answer-line" style={box(Q.answerLine)}>정답: {view.answer}</div>
      )}
    </>
  );
}

/**
 * 주관식 상태 (시안 B): 공개 전 「정답 공개 대기」 작은 판, 공개 뒤 정답 칸 (「정답」 + 공개 상태로 온 정답).
 * 정답 판정·점수는 운영자가 한다.
 */
function ShortAnswerState({ answer, revealFx, image }: { answer: string | null; revealFx: string | null; image: boolean }) {
  const Q = L.quiz;
  if (answer === null) return <div className="s2-status" style={box(image ? Q.image.status : Q.status)}>정답 공개 대기</div>;
  const r: Box = image ? { ...Q.answer, y: Q.image.status.y - 6 } : Q.answer;
  return (
    <>
      <div className="s2-answer" style={box(r)}>
        <span className="s2-answer-label">정답</span>
        <span className="s2-answer-text" style={{ fontSize: px(shortAnswerFontPx(answer)) }}>{answer}</span>
      </div>
      {revealFx && <img key={revealFx} className="s2-sparkle" src={STAGE2_ASSETS.sparkle} alt="" aria-hidden style={box({ x: r.x + r.w - 150, y: r.y - 46, w: 161, h: 129 })} />}
    </>
  );
}

/** 이미지 문제: 비율 유지(contain). 주소가 없거나 불러오지 못하면 조용한 대체 패널 (FR-019) */
function QuestionImage({ url }: { url?: string }) {
  const [failed, setFailed] = useState(false);
  const a = L.quiz.image.area;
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

/** 참가자 캐릭터: 승인된 Idle PNG가 있으면 그 그림(128 칸 전체), 없으면 기존 픽셀 아바타 (기존 높이 96, 발을 스프라이트 발 위치에 맞춤) */
function SeatCharacter({ p }: { p: PublicParticipant }) {
  const sprite = p.avatar.idleSprite;
  if (isSafeIdleSpritePath(sprite)) return <img className="s2-char-img" src={sprite} alt="" />;
  return (
    <span className="s2-char-fallback" style={{ height: px(L.character.fallbackH), marginBottom: px(L.character.footInset) }}>
      <PixelAvatar spec={p.avatar} width="auto" className="s2-char-avatar" />
    </span>
  );
}

/**
 * 형제·자매 단상 (최종 시안): 팀 이름판 + 뒷줄 캐릭터 → 뒷줄 단상 → 뒷줄 이름판 → 앞줄 캐릭터 → 앞줄 단상 → 앞줄 이름판 (뒷줄부터 그림).
 * 2026-11-14: 캐릭터를 단상(책상) 그림 뒤로 — 책상 뒤에 선 모습 (예전: 단상 위에 캐릭터).
 * 입장한 참가자만 좌석 순(0–4 뒷줄, 5–9 앞줄)으로. 빈 좌석은 단상 그림의 빈 책상 그대로.
 * 캐릭터는 128 칸을 좌석의 잘림 칸(layout.json clip)으로 잘라 그리고, 이름·EXP는 빈 좌석 이름판 그림 위에 앱이 쓴다.
 */
function Stage2Seats({ view, gains }: { view: PublicView; gains: ScoreGain[] }) {
  const { left, right } = splitSides(view.participants);
  /** 좌석 캐릭터 (2026-11-14: 단상 그림보다 먼저 그려 책상 뒤에 선 모습 — 다리는 책상에 가려짐) */
  const seatChar = (side: 'left' | 'right', p: PublicParticipant, i: number) => {
    const s = seatBox(side, i);
    const gain = gains.find((g) => g.participantId === p.id);
    return (
      <div key={`${p.id}-char`} className={`s2-seat ${side} ${gain ? 'scored' : ''}`}>
        <div className="s2-char" style={box(s.clip)}>
          <div className="s2-char-body" style={{ left: px(s.cx - L.character.size / 2 - s.clip.x), top: px(s.spriteTop - s.clip.y), width: px(L.character.size), height: px(L.character.size) }}>
            <SeatCharacter p={p} />
          </div>
        </div>
      </div>
    );
  };
  /** 좌석 이름판·점수 연출 (단상 그림 위) */
  const seat = (side: 'left' | 'right', p: PublicParticipant, i: number) => {
    const s = seatBox(side, i);
    const gain = gains.find((g) => g.participantId === p.id);
    return (
      <div key={p.id} className={`s2-seat ${side} ${gain ? 'scored' : ''}`} data-participant={p.id}>
        <div className="s2-seat-plate" style={{ ...box(s.plate), backgroundImage: `url(${A.seatNameplate})` }}>
          <span className="s2-seat-name" style={{ fontSize: px(seatNameFontPx(p.name)) }}>{p.name}</span>
          <span className="s2-seat-score">{p.points} EXP</span>
        </div>
        {gain && (
          <>
            <img key={`fx${gain.key}`} className="s2-sparkle small" src={STAGE2_ASSETS.sparkle} alt="" aria-hidden style={box(gainSparkleBox(s))} />
            <div key={gain.key} className="s2-gain" style={box(gainBox(s))} role="status">+{gain.delta}점</div>
          </>
        )}
      </div>
    );
  };
  const team = (side: 'left' | 'right', list: PublicParticipant[]) => {
    const art = side === 'left' ? [A.brothersRear, A.brothersFront] : [A.sistersRear, A.sistersFront];
    return (
      <div key={side} className="s2-team">
        <Img url={side === 'left' ? A.teamPlaquebrothers : A.teamPlaquesisters} r={TEAMS[side].plaque} />
        <div className="s2-group" style={box(TEAMS[side].plaque)}>{side === 'left' ? '형제' : '자매'}</div>
        {([0, 1] as const).map((row) => (
          <div key={row} className="s2-team-row">
            {list.slice(row * 5, row * 5 + 5).map((p, k) => seatChar(side, p, row * 5 + k))}
            <Img url={art[row]} r={TEAMS[side].rows[row]} />
            {list.slice(row * 5, row * 5 + 5).map((p, k) => seat(side, p, row * 5 + k))}
          </div>
        ))}
      </div>
    );
  };
  return <>{team('left', left)}{team('right', right)}</>;
}

/**
 * 가운데 TOP 5 (Room 1 순위판·왕관 그림 재사용): 제목 · 열 이름(순위·이름·레벨) · 다섯 줄.
 * 공개 순위(공동 순위) 앞 5명, 이름 전체(2026-11-14, 가리지 않음), 레벨은 기존 계산. 5명 미만이면 나머지 줄은 빈 칸으로 둔다 (top5Rows).
 */
function Top5Board({ ranking }: { ranking: PublicView['ranking'] }) {
  const T = L.top5;
  const crowns = [A.crownGold, A.crownSilver, A.crownBronze];
  const col = (k: keyof typeof T.columns, y: number, h = TOP5_TEXT_H): Box => ({ x: T.columns[k][0], y, w: T.columns[k][1], h });
  return (
    <div className="s2-top5" aria-label="TOP 5">
      <div className="s2-top5-shadow" style={box(T.shadow)} aria-hidden />
      <Img url={A.rankingPanel} r={T.panel} />
      <div className="s2-top5-title" style={box(T.title)}>TOP 5</div>
      <div className="s2-top5-label" style={box(col('rank', T.headerY, 20))}>순위</div>
      <div className="s2-top5-label" style={box(col('name', T.headerY, 20))}>이름</div>
      <div className="s2-top5-label" style={box(col('level', T.headerY, 20))}>레벨</div>
      {top5Rows(ranking).map((r, i) => r && (
        <div key={r.id} className={`s2-top5-row${r.crown !== null ? ` medal-${r.crown + 1}` : ''}`}>
          {r.crown !== null && <img className="s2-top5-crown" src={crowns[r.crown]} alt="" aria-hidden style={box({ ...col('crown', T.rowY[i]! + 7, 22) })} />}
          <span className="s2-top5-rank" style={box(col('rank', T.rowY[i]!))}>{r.rank}</span>
          <span className="s2-top5-name" style={{ ...box(col('name', T.rowY[i]!)), fontSize: px(top5NameFontPx(r.name)) }}>{r.name}</span>
          <span className="s2-top5-lv" style={box(col('level', T.rowY[i]!))}>Lv. {r.level}</span>
        </div>
      ))}
    </div>
  );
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

/**
 * A · 도착·미션 브리핑: 열린 통로 배경 + 짝 레일 + 도서관 입구 앞에 선 소망호 + 왼쪽 미션 판. 브리핑 문구는 공개 상태(stage.briefing) 그대로.
 * 도착 연출 (STAGE2_INTRO): 열차가 왼쪽 밖에서 들어와 천천히 멈춤 → 통로 빛이 한 번 밝아짐 → 미션 판이 나타남.
 * 처음 그릴 때 이미 지난 시간(t0)만큼 애니메이션을 앞당겨 틀어서, 새로고침해도 처음부터 다시 틀지 않는다 (STAGE 1과 같은 방식).
 * 「게임 시작」 뒤(blackoutOut)에는 미션 판이 닫히고 화면 전체가 검게 덮인다. 「게임 시작」은 운영자 화면에만 있다.
 */
function Stage2Briefing({ view, intro }: { view: PublicView; intro: Stage1IntroView | null }) {
  const b = view.stage!.briefing;
  const R = L.arrival;
  const T = STAGE2_INTRO;
  const [t0] = useState(() => (intro && view.stagePhase === 'briefing' ? intro.elapsedMs : Number.POSITIVE_INFINITY));
  const settled = t0 >= introTotalMs(T);
  const closing = intro?.phase === 'blackoutOut';
  const ms = (v: number) => `${v}ms`;
  const vars = settled ? undefined : ({
    '--s2-t': ms(-t0), '--s2-train': ms(T.trainMs), '--s2-entrance-at': ms(T.sealAtMs), '--s2-entrance': ms(T.sealMs),
    '--s2-brief-at': ms(T.briefingAtMs), '--s2-brief': ms(T.briefingFadeMs), '--s2-arrive-from': px(STAGE2_ARRIVAL_TRAIN.from),
  } as CSSProperties);
  return (
    <div className={`xw-screen s2 s2v2 s2-arrival ${settled ? 'settled' : 'arriving'}${closing ? ' closing' : ''}`} style={vars}>
      <Img url={A.libraryOpen} r={{ x: 0, y: 0, w: 1920, h: 1080 }} className="s2-arrival-bg" />
      <Img url={A.railwayOpen} r={R.railway} />
      <Img url={TRAIN_URL} r={STAGE2_ARRIVAL_TRAIN.stop} className="s2-arrive-train" />
      <TrainPassengers seated={trainPassengers(view.participants)} className="s2-arrive-train" style={box(STAGE2_ARRIVAL_TRAIN.stop)} />
      <div className="s2-brief-card">
        <Img url={A.panel} r={R.panel} />
        <div className="s2-tag" style={box(R.tag)}>미션 안내</div>
        <div className="s2-brief-text" style={box(R.text)}>
          <div className="s2-brief-head">{b?.headline ?? view.stage!.title}</div>
          {(b?.lines ?? []).map((l, i) => <p key={i}>{l}</p>)}
        </div>
        <div className="s2-brief-wait" style={box(R.wait)}>운영자가 「게임 시작」을 누르면 시작합니다</div>
      </div>
      <TitlePlate view={view} />
      {closing && <div className="s1-blackout out" aria-hidden style={{ '--s1-b': ms(-intro!.elapsedMs) } as CSSProperties} />}
    </div>
  );
}

/**
 * Stage 2 완료 연출: 도서관 스테이지에서 완료가 기록되는 순간(같은 화면에서 본 경우만) 한 번 (detectLibraryClear).
 * 숨기는 타이머는 시작할 때 한 번만 건다 → 그동안 공개 상태가 바뀌어도(로비 이동 등) 다시 시작하거나 멈추지 않는다.
 * @returns 보여 줄 동안 { total: 그 스테이지 문제 수 }, 아니면 null. 끝나면 블랙아웃 뒤 다음 스테이지가 보인다 (2026-11-14)
 */
export function useLibraryClear(view: PublicView, durationMs = stage2DepartureTotalMs()): { total: number } | null {
  const last = useRef<LibraryClearSnapshot | null>(null);
  const [shown, setShown] = useState<{ total: number } | null>(null);
  useEffect(() => {
    const r = detectLibraryClear(last.current, view);
    last.current = r.next;
    if (r.started) setShown(r.started);
  }, [view]);
  useEffect(() => {
    if (!shown) return undefined;
    const t = setTimeout(() => setShown(null), durationMs);
    return () => clearTimeout(t);
  }, [shown, durationMs]);
  return shown;
}

/**
 * C · 퀴즈 완료 → 소망호 통과: 원래 도서관 벽 + 레일 + 가운데 완료 판(「퀴즈 완료 N / N」 · 문구)이 잠깐 보인 뒤 사라지고,
 * 소망호가 장면 왼쪽 밖에서 오른쪽 밖까지 일정한 속도로 지나간다 (가운데에서 시작·정지하지 않음, 그림 반전 없음).
 * 시간은 STAGE2_DEPARTURE. 다음 스테이지 진입은 서버가 이미 기록했고, 이 화면 → 블랙아웃 뒤 보인다 (2026-11-14).
 */
/** @param seated 열차 창가 탑승자 (없으면 빈 창) */
export function LibraryClearOverlay({ total, seated = [] }: { total: number; seated?: readonly SeatedPassenger[] }) {
  const R = L.complete;
  const D = STAGE2_DEPARTURE;
  const ms = (v: number) => `${v}ms`;
  return (
    <div className="xw-screen s2 s2v2 xw-clear s2-complete"
      style={{ '--s2-fade-at': ms(D.panelMs), '--s2-fade': ms(D.fadeMs), '--s2-train-at': ms(D.trainDelayMs), '--s2-train': ms(D.trainMs), '--s2-travel': px(D.travel) } as CSSProperties}>
      <Img url={A.library} r={{ x: 0, y: 0, w: 1920, h: 1080 }} />
      <Img url={A.railway} r={R.railway} />
      <div className="s2-complete-card">
        <Img url={A.panel} r={R.panel} />
        <div className="s2-tag done" style={box(R.tag)}>퀴즈 완료 {total} / {total}</div>
        <div className="s2-complete-head" style={box(R.head)}>기억의 문이 열렸습니다!</div>
        <div className="s2-complete-sub" style={box(R.sub)}>다음 스테이지 입구로 이동합니다</div>
      </div>
      <Img url={TRAIN_URL} r={D.train} className="s2-depart-train" />
      <TrainPassengers seated={seated} className="s2-depart-train" style={box(D.train)} />
      <div className="s2-hud-frame" style={{ ...box(L.title), ...nineSlice(STAGE2_ASSETS.hudStage, STAGE2_HUD_SCALE.stage) }} aria-hidden />
      <div className="s2-title-text" style={box(L.title)}>{stageHeading(2)}</div>
    </div>
  );
}
