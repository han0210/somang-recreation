/**
 * 프로젝터 STAGE 1 「기도의 숲」 십자말 화면 (공개 상태만 읽음, 조작 요소 없음) — 승인 시안 approved-concept-v1 (2026-11-11).
 *
 *  ┌──────────────── 제목 판 (STAGE 1 — CROSSWORD) ───────────────── 완성 n/21 ┐
 *  │ 형제 탑 │  문제판 (책 + 번호·방향·문제 문장 / 보기 4개 한 줄)       │ 자매 탑 │
 *  │ (아치   │  석재 틀 + 판 바탕 + Stage1CrosswordBoard (12 × 9, 가운데)    │ (아치   │
 *  │  10칸)  │  바닥 그림자 · 칸 상태 안내 판                            │  10칸)  │
 *  └────────────────────────────────────────────────────────────────────────┘
 *
 * - 배치: stage1Layout.ts의 STAGE1_V3·STAGE1_ARRIVAL·STAGE1_COMPLETE (layout.json ÷ 2). 그림: stage1Assets.ts.
 * - 시안 PNG(design-references/stage1-concept-v1)는 비교용일 뿐, 화면은 개별 그림 + 공개 상태로 조립한다.
 * - 전체 문제 목록은 프로젝터에 보이지 않는다 (운영자 화면에만). 선택한 문제 한 개만 공개 상태의 question으로 온다.
 * - 판 글자는 공개 상태의 풀린 칸만. 정답 문자열은 이 화면에 오지 않는다 (보기의 정답 표시는 view.answer가 생긴 뒤에만).
 * - 점수는 서버가 기록한 값만 표시한다. 정답 연출(+점수 배지·방금 해결 칸)은 표시일 뿐 점수에 영향이 없다.
 * - 미션 브리핑(도착: 숲길·덩굴 봉인·열차·미션 판)과 완료 연출(완성된 판 → 덩굴 열림 → 열차 출발, 뒤이어 블랙아웃 → Stage 2 도착 — useStageHandoff)도 여기서 그린다.
 * - 도착·시작 전환 (2026-11-11): 열차 이동 → 정차 → 봉인 → 브리핑 판 → (운영자 「게임 시작」) → 검은 화면 → 십자말.
 *   단계는 useStage1Intro(공개 상태 + 기준 시각)가 정하고, 움직임은 CSS 애니메이션을 그 지점부터 이어 튼다 (stage1Intro.ts).
 */
import { stageHeading } from '../game/stageNames';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import type { PublicCrossword, PublicParticipant, PublicView } from '../game/publicView';
import { isSafeIdleSpritePath } from '../lobby/assets/idleSprites';
import { STAGE1_BLACKOUT, stage1IntroTotalMs } from './stage1Intro';
import type { Stage1IntroView } from './useStage1Intro';
import { PixelAvatar } from '../shared/PixelAvatar';
import { TrainPassengers } from './TrainPassengers';
import { trainPassengers } from '../lobby/seatedPassengers';
import { imageFill, spriteFrame, STAGE1_ASSETS, type Stage1Assets } from './stage1Assets';
import {
  boardTiles, detectSolveFeedback, feedbackBadgeRect, fitBoard, pct, promptFont, type Rect, type SolveFeedback,
  relPct, splitSides, STAGE1_ARRIVAL, STAGE1_COMPLETE, STAGE1_V3, TILE_STATES, tileFrameX, TOWER_CHARACTER, towerCharacterClip, towerCharacterRect, towerImageRect,
  type TowerSlot, towerSlots,
} from './stage1Layout';

const u = (n: number) => `calc(var(--px) * ${n})`;
/** 정답 연출 시간 (기존 값 유지) */
export const FEEDBACK_MS = 2600;
const box = (r: Rect): CSSProperties => ({ left: u(r.x), top: u(r.y), width: u(r.w), height: u(r.h) });

/**
 * @param intro 도착·시작 전환 연출 단계 (ProjectorScreen의 useStage1Intro). 없으면(미리보기 등) 연출 없이 끝 상태
 */
export function Stage1Screen({ view, assets = STAGE1_ASSETS, intro = null }: { view: PublicView; assets?: Stage1Assets; intro?: Stage1IntroView | null }) {
  const feedback = useSolveFeedback(view);
  const xw = view.crossword;
  if (!xw || !view.stage) return null;
  // 「게임 시작」 직후 검게 닫히는 동안은 브리핑 화면을 그대로 두고, 완전히 검어진 뒤 십자말로 바꾼다
  if (view.stagePhase === 'briefing' || intro?.phase === 'blackoutOut') {
    return <Stage1Briefing key={intro?.enterAnchor ?? 'settled'} view={view} assets={assets} intro={intro} />;
  }
  const L = STAGE1_V3;
  return (
    <div className="xw-screen s1v3">
      {intro?.phase === 'blackoutIn' && (
        <div className="s1-blackout in" aria-hidden
          style={{ '--s1-b': `${STAGE1_BLACKOUT.outMs + STAGE1_BLACKOUT.holdMs - intro.elapsedMs}ms` } as CSSProperties} />
      )}
      <ForestBackdrop assets={assets} />
      {L.contactShadows.map((r, i) => <Img key={i} url={assets.contactShadow} r={r} className="s1-shadow" />)}
      <Stage1Header view={view} xw={xw} assets={assets} />
      <Stage1ParticipantTowers view={view} feedback={feedback} assets={assets} />
      <Stage1QuestionPanel view={view} xw={xw} assets={assets} />
      {/* 석재 틀 → 판 바탕(시안의 뚫린 자리 [502, 368, 916, 532], 틀 안쪽 테를 덮음) → 칸 (시안과 같은 순서, 칸은 잘리지 않는다) */}
      <div className="s1-frame" style={{ ...box(L.frame), ...imageFill(assets.boardFrame) }} aria-hidden />
      <div className="s1-board-backing" style={box(L.boardOpening)} aria-hidden />
      <Stage1CrosswordBoard xw={xw} selectedId={view.question?.id ?? null} newlySolvedId={feedback?.entryId ?? null} assets={assets} />
      <Stage1Legend assets={assets} />
      {(() => {
        const ch = selectedChoices(view, xw);
        return ch && <Stage1Choices choices={ch.choices} answer={ch.answer} />;
      })()}
    </div>
  );
}

/** 그림 한 장 (layout 자리 그대로). 그림이 없으면 그리지 않는다 */
function Img({ url, r, className = '' }: { url?: string; r: Rect; className?: string }) {
  if (!url) return null;
  return <img className={`s1-img ${className}`} src={url} alt="" draggable={false} style={box(r)} />;
}

/** 제목 판 + 스테이지 제목 (공통) */
function TitlePlate({ view, assets }: { view: PublicView; assets: Stage1Assets }) {
  return (
    <div className={`s1-stage-title ${assets.titlePlate ? 'art' : ''}`} style={{ ...box(STAGE1_V3.stageTitle), ...imageFill(assets.titlePlate) }}>
      {stageHeading(view.stage!.id, view.stage!.title)}
    </div>
  );
}

function Stage1Header({ view, xw, assets }: { view: PublicView; xw: PublicCrossword; assets: Stage1Assets }) {
  const L = STAGE1_V3;
  return (
    <>
      <TitlePlate view={view} assets={assets} />
      <ProgressPlate solved={xw.solved} total={xw.total} plate={L.progress} text={L.progressText} bar={L.progressBar} url={assets.progressPanel} />
    </>
  );
}

/** 완성 n / 전체 (전체는 공개 상태의 total) + 막대 */
function ProgressPlate({ solved, total, plate, text, bar, url }: { solved: number; total: number; plate: Rect; text: Rect; bar: Rect; url?: string }) {
  return (
    <>
      <div className={`s1-progress ${url ? '' : 'plain'}`} style={{ ...box(plate), ...imageFill(url) }} aria-hidden />
      <div className="s1-progress-text" style={box(text)}>완성 {solved} / {total}</div>
      <div className="s1-progress-bar" style={box(bar)} role="progressbar" aria-valuenow={solved} aria-valuemin={0} aria-valuemax={total}>
        <span style={{ width: `${(100 * solved) / Math.max(1, total)}%` }} />
      </div>
    </>
  );
}

/**
 * 선택한 문제 한 개 (없으면 중립 안내). 문제 문장은 공개 상태의 question.prompt — 선택된 문제만 온다.
 * (2026-11-11) 문제판 양피지에는 큰 문제 문장(두 줄까지)만 — 어느 낱말인지는 판의 선택 칸으로 보인다. 보기는 문제판 바로 밑 한 줄(Stage1Choices).
 */
function Stage1QuestionPanel({ view, xw, assets }: { view: PublicView; xw: PublicCrossword; assets: Stage1Assets }) {
  const L = STAGE1_V3;
  const sel = xw.entries.find((e) => e.id === view.question?.id) ?? null;
  const prompt = sel && view.question ? view.question.prompt : '함께 풀 낱말의 번호와 방향을 골라 주세요 (예: 「4 가로」)';
  const rel = (r: Rect): Rect => ({ ...r, x: r.x - L.question.x, y: r.y - L.question.y });
  const font = promptFont(prompt, L.cluePrompt.w, false);
  return (
    <div className={`s1-question ${assets.questionPanel ? '' : 'plain'}`} style={{ ...box(L.question), ...imageFill(assets.questionPanel) }}>
      <div className={`s1-clue-row big ${sel ? '' : 'center'}`} style={box(rel(L.cluePrompt))}>
        <span className={`s1-clue-text ${sel ? '' : 'idle'} l${font.lines}`} style={{ fontSize: u(font.size) }}>{prompt}</span>
      </div>
    </div>
  );
}

/** 선택한 낱말의 보기 (없으면 null) */
function selectedChoices(view: PublicView, xw: PublicCrossword): { choices: string[]; answer: string | null } | null {
  const sel = xw.entries.find((e) => e.id === view.question?.id) ?? null;
  const choices = sel ? view.question?.choices ?? null : null;
  return sel && choices?.length ? { choices, answer: sel.solved ? view.answer : null } : null;
}

/**
 * 보기 4개 (한 줄, 문제판 바로 밑 — 석재 틀 윗부분 위에 겹침. 말로 답한다: 「2번 김민정」). 색은 보기 번호 순서(파랑·갈색·초록·분홍)일 뿐 정답과 무관하다.
 * 정답이 공개되기 전에는 어떤 보기도 구별해 표시하지 않는다. answer는 공개 상태의 view.answer (정답 공개 후에만 값이 있다).
 */
function Stage1Choices({ choices, answer }: { choices: string[]; answer: string | null }) {
  const L = STAGE1_V3.choices;
  const n = Math.max(1, choices.length);
  const w = (L.w - L.gapX * (n - 1)) / n;
  return (
    <>
      <ol className="s1-choices under" style={box({ x: L.x, y: L.y, w: L.w, h: L.h })}>
        {choices.map((c, i) => (
          <li
            key={c}
            className={`s1-choice c${(i % 4) + 1} ${answer === null ? '' : c === answer ? 'correct' : 'dim'}`}
            style={box({ x: i * (w + L.gapX), y: 0, w, h: L.h })}
          >
            <span className="s1-choice-no">{i + 1}</span>
            <span className="s1-choice-text">{c}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

/**
 * 십자말 판: 판의 모든 위치(활성 판 12 × 9 = 108칸)를 같은 크기의 정사각형 칸으로, 간격 없이 한 직사각형으로 (자리 가운데).
 * 낱말이 지나지 않는 위치는 비활성 칸(불투명). 칸 상태·글자는 boardTiles() (공개 상태만 사용).
 */
export function Stage1CrosswordBoard({ xw, selectedId, newlySolvedId = null, assets = STAGE1_ASSETS, area = STAGE1_V3.board }: {
  xw: PublicCrossword; selectedId: string | null; newlySolvedId?: string | null; assets?: Stage1Assets; area?: Rect;
}) {
  const tiles = boardTiles(xw, selectedId, newlySolvedId);
  const { x, y, cell } = fitBoard(xw.cols, xw.rows, area); // 판 크기(공개 상태)에 맞춰 자리 가운데, 정사각형 칸
  return (
    <div
      className="xw-board s1-board"
      data-cells={tiles.length}
      style={{ ...box({ x, y, w: xw.cols * cell, h: xw.rows * cell }), gridTemplateColumns: `repeat(${xw.cols}, 1fr)`, gridTemplateRows: `repeat(${xw.rows}, 1fr)` }}
    >
      {tiles.map((t) => (
        <div
          key={`${t.row},${t.col}`}
          className={`xw-cell s1-tile ${t.state} ${assets.tiles ? '' : 'plain'}`}
          data-state={t.state}
          style={spriteFrame(assets.tiles, TILE_STATES.length, tileFrameX(t.state))}
        >
          {t.number !== null && <span className="xw-num" style={{ fontSize: u(cell * 0.27) }}>{t.number}</span>}
          {t.letter && <span className="xw-letter" style={{ fontSize: u(cell * 0.54) }}>{t.letter}</span>}
        </div>
      ))}
    </div>
  );
}

/** 칸 상태 안내 (판 그림 위, 견본은 실제 칸 그림 프레임) */
function Stage1Legend({ assets }: { assets: Stage1Assets }) {
  const items: Array<[typeof TILE_STATES[number], string]> = [['unsolved', '미해결'], ['selected', '선택'], ['crossing', '교차 공개'], ['solved', '해결'], ['newlySolved', '방금 해결']];
  return (
    <div className={`s1-legend ${assets.legendPlate ? 'art' : ''}`} style={{ ...box(STAGE1_V3.legend), ...imageFill(assets.legendPlate) }}>
      {items.map(([state, label]) => (
        <span key={state} className="s1-legend-item">
          <span className={`s1-legend-swatch s1-tile ${state} ${assets.tiles ? '' : 'plain'}`} style={spriteFrame(assets.tiles, TILE_STATES.length, tileFrameX(state))} />
          {label}
        </span>
      ))}
    </div>
  );
}

/**
 * 참가자 캐릭터: 승인된 Idle PNG가 있으면 그 그림, 없으면 기존 픽셀 아바타 (로비와 같은 자료, 새 그림 없음).
 * 그림 칸은 1920 화면 128px(스프라이트 2배)이고 아치 창문(.s1-char)에서 잘려 머리~가슴만 보인다.
 * 기본 아바타는 칸 높이의 75%로, 머리 꼭대기를 스프라이트와 같은 높이에 맞춘다.
 */
function Character({ p, slot }: { p: PublicParticipant; slot: TowerSlot }) {
  const sprite = p.avatar.idleSprite;
  const body = relPct(towerCharacterRect(slot), towerCharacterClip(slot));
  return (
    <div className="s1-char-body" style={body}>
      {isSafeIdleSpritePath(sprite) ? <img className="s1-char-img" src={sprite} alt="" /> : (
        <span className="s1-char-fallback" style={{ height: `${TOWER_CHARACTER.fallbackRatio * 100}%`, marginTop: `${(TOWER_CHARACTER.headInset / 64) * 100}%` }}>
          <PixelAvatar spec={p.avatar} width="auto" />
        </span>
      )}
    </div>
  );
}

/**
 * 좌우 참가자 탑: 승인된 탑 그림의 아치 10칸 (2열 × 5줄)에 입장한 참가자를 좌석 순으로.
 * - 이름판에 이름, 아치 아래쪽에 총점(서버 값). 빈 칸은 아무것도 쓰지 않는다 (대기 문구 반복 없음).
 * - 정답자: 칸 주변 효과 + 이름판 강조 + 바깥쪽 석재 위 +점수 배지 (이름·캐릭터를 가리지 않음).
 */
function Stage1ParticipantTowers({ view, feedback, assets }: { view: PublicView; feedback: SolveFeedback | null; assets: Stage1Assets }) {
  const { left, right } = splitSides(view.participants);
  const slots = towerSlots();
  const tower = (list: PublicParticipant[], which: 'left' | 'right', label: string) => {
    const area = which === 'left' ? STAGE1_V3.towerLeft : STAGE1_V3.towerRight;
    const img = towerImageRect(area);
    const hitIndex = feedback?.participantId ? list.findIndex((p) => p.id === feedback.participantId) : -1;
    return (
      <div className={`s1-tower-side ${which}`} key={which}>
        <div className={`s1-team ${which}`} style={box(which === 'left' ? STAGE1_V3.teamLeft : STAGE1_V3.teamRight)}>{label} · {list.length}명</div>
        <div className={`s1-tower ${assets.tower ? '' : 'plain'}`} style={{ ...box(img), ...imageFill(assets.tower) }}>
          {slots.map((slot) => {
            const p = list[slot.index];
            if (!p) return null; // 빈 칸: 조용히 비워 둔다
            const hit = slot.index === hitIndex;
            return (
              <div key={p.id} className={`s1-slot ${hit ? 'scored' : ''}`} data-participant={p.id}>
                {hit && assets.correctEffect && (
                  <img className="s1-slot-effect" src={assets.correctEffect} alt="" style={pct({ x: slot.arch.x - 22, y: slot.arch.y - 18, w: slot.arch.w + 44, h: slot.arch.h + 36 })} />
                )}
                <div className="s1-char" style={pct(towerCharacterClip(slot))}><Character p={p} slot={slot} /></div>
                <div className="s1-points" style={pct({ x: slot.arch.x + 8, y: slot.arch.y + slot.arch.h - 15, w: slot.arch.w - 16, h: 15 })}>{p.points}점</div>
                <div className="s1-name" style={pct(slot.plate)}>{p.name}</div>
              </div>
            );
          })}
        </div>
        {hitIndex >= 0 && feedback?.points != null && (
          <div className={`s1-score-badge col${slots[hitIndex]!.column}`} key={feedback.key} style={box(feedbackBadgeRect(area, slots[hitIndex]!))} role="status">
            +{feedback.points}점
          </div>
        )}
      </div>
    );
  };
  return <>{tower(left, 'left', '형제팀')}{tower(right, 'right', '자매팀')}</>;
}

/**
 * 같은 화면 안에서 새로 풀린 낱말만 한 번 연출 (처음 연 화면·재접속은 연출 없음).
 * 한 번에 여러 개가 들어오면(잠깐 끊겼다 돌아온 경우 등) 지난 것을 줄줄이 틀지 않고 가장 최근 것만 보여 준다.
 */
function useSolveFeedback(view: PublicView): SolveFeedback | null {
  const prev = useRef<PublicView | null>(null);
  const shown = useRef(new Set<string>());
  const [current, setCurrent] = useState<SolveFeedback | null>(null);
  useEffect(() => {
    const fresh = detectSolveFeedback(prev.current, view).filter((f) => !shown.current.has(f.key));
    prev.current = view;
    if (!fresh.length) return;
    fresh.forEach((f) => shown.current.add(f.key));
    setCurrent(fresh.at(-1)!);
  }, [view]);
  useEffect(() => {
    if (!current) return;
    const t = setTimeout(() => setCurrent(null), FEEDBACK_MS);
    return () => clearTimeout(t);
  }, [current]);
  return current;
}

/**
 * 미션 브리핑 (도착): 열린 숲길 배경 + 열차 + 열차 위 덩굴 봉인 + 미션 판. 「게임 시작」은 운영자 화면에만 있다.
 * 도착 연출: 열차가 왼쪽 밖에서 들어와 멈춤 → 덩굴 두 쪽이 열차를 감싸고 「봉인」 판이 붙음 → 미션 판이 나타남 (stage1Intro.ts 시간).
 * 처음 그릴 때 이미 지난 시간(t0)만큼 애니메이션을 앞당겨 틀어서, 새로고침해도 처음부터 다시 틀지 않는다.
 * 「게임 시작」 뒤(blackoutOut)에는 미션 판이 닫히고 화면 전체가 검게 덮인다.
 */
function Stage1Briefing({ view, assets, intro }: { view: PublicView; assets: Stage1Assets; intro: Stage1IntroView | null }) {
  const b = view.stage!.briefing;
  const A = STAGE1_ARRIVAL;
  // 이 화면을 처음 그린 순간의 도착 연출 위치 (이후 다시 계산하지 않음 → 다시 그려도 애니메이션이 처음부터 시작되지 않음)
  const [t0] = useState(() => (intro && view.stagePhase === 'briefing' ? intro.elapsedMs : Number.POSITIVE_INFINITY));
  const settled = t0 >= stage1IntroTotalMs();
  const closing = intro?.phase === 'blackoutOut';
  return (
    <div className={`xw-screen s1v3 s1-arrival ${settled ? 'settled' : 'arriving'}${closing ? ' closing' : ''}`}
      style={settled ? undefined : ({ '--s1-t': `${-t0}ms` } as CSSProperties)}>
      {/* 겹침 순서: 그림자 → 열차 → 열차 위 봉인(덩굴 두 쪽 → 「봉인」 판) */}
      <ForestBackdrop assets={assets} path />
      <Img url={assets.contactShadow} r={A.trainShadow} className="s1-shadow s1-arrive" />
      <Img url={assets.train} r={A.train} className="s1-train s1-arrive" />
      {/* 로비에서 탑승한 사람이 창가에 (열차와 같은 상자·같은 도착 움직임) */}
      <TrainPassengers seated={trainPassengers(view.participants)} className="s1-arrive" style={box(A.train)} />
      <Img url={assets.vinesLeft} r={A.vineLeft} className="s1-seal-close left" />
      <Img url={assets.vinesRight} r={A.vineRight} className="s1-seal-close right" />
      <div className={`s1-seal s1-seal-pop ${assets.sealPlate ? 'art' : ''}`} style={{ ...box(A.seal), ...imageFill(assets.sealPlate) }}>봉인</div>
      <div className={`s1-mission s1-brief-in ${assets.missionPlate ? 'art' : 'plain'}`} style={{ ...box(A.mission), ...imageFill(assets.missionPlate) }} />
      <div className="s1-mission-text s1-brief-in" style={box(A.missionText)}>
        <div className="xw-brief-head">{b?.headline ?? view.stage!.title}</div>
        {(b?.lines ?? []).map((l, i) => <p key={i}>{l}</p>)}
        <div className="xw-brief-wait">운영자가 「게임 시작」을 누르면 시작합니다</div>
      </div>
      <TitlePlate view={view} assets={assets} />
      {closing && <div className="s1-blackout out" aria-hidden style={{ '--s1-b': `${-intro!.elapsedMs}ms` } as CSSProperties} />}
    </div>
  );
}

/** 배경: 승인된 숲 그림 (없으면 임시 CSS 숲). path = 열린 숲길(도착·완료), 아니면 십자말 숲 */
function ForestBackdrop({ assets = STAGE1_ASSETS, path = false }: { assets?: Stage1Assets; path?: boolean }) {
  const url = path ? assets.pathBackground ?? assets.background : assets.background;
  return (
    <div className={`xw-forest ${url ? 'art' : ''}`} style={imageFill(url)} aria-hidden>
      {!url && <><div className="xw-forest-trees" /><div className="xw-forest-ground" /></>}
    </div>
  );
}

/**
 * 완료 연출: 스테이지가 완료되어 다음 스테이지로 바뀌는 순간(같은 화면 안에서 본 경우만) 한 번 보여 준다.
 * 새로 연 화면에서는 이미 지난 일이라 보여 주지 않는다. 다음 스테이지 진입은 서버가 완료와 함께 한 번 기록했다 (2026-11-14).
 * 완성된 판은 서버 공개 상태의 clearedCrossword(모든 낱말이 풀린 뒤에만 있음)를 쓴다. 예전 서버라 없으면 판 없이 글자 연출만.
 */
export function useStageClear(view: PublicView, durationMs = 6500): PublicCrossword | 'no-board' | null {
  const last = useRef<{ cleared: number; hadCrossword: boolean } | null>(null);
  const [shown, setShown] = useState<PublicCrossword | 'no-board' | null>(null);
  useEffect(() => {
    const prev = last.current;
    const cleared = view.clearedStageIds.length;
    last.current = { cleared, hadCrossword: !!view.crossword };
    if (prev && cleared > prev.cleared && prev.hadCrossword) {
      setShown(view.clearedCrossword ?? 'no-board');
      const t = setTimeout(() => setShown(null), durationMs);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [view, durationMs]);
  return shown;
}

/**
 * 완료 연출 (useStageClear 시간 그대로): 열린 숲길 배경 → 덩굴 두 쪽이 좌우로 열리며 사라짐 → 왼쪽 틀에 완성된 판(전체 「완료」 칸),
 * 오른쪽에 완료 문구, 열차가 오른쪽으로 출발. 운영자 조작 없음 (다음 스테이지 진입은 서버가 이미 기록, 화면은 이 연출 뒤 블랙아웃 → 도착).
 */
export function StageClearOverlay({ title, board = null, assets = STAGE1_ASSETS }: { title: string; board?: PublicCrossword | null; assets?: Stage1Assets }) {
  const C = STAGE1_COMPLETE;
  return (
    <div className="xw-screen xw-clear s1v3 s1-complete">
      <ForestBackdrop assets={assets} path />

      <div className={`s1-stage-title ${assets.titlePlate ? 'art' : ''}`} style={{ ...box(STAGE1_V3.stageTitle), ...imageFill(assets.titlePlate) }}>{stageHeading(1, title)}</div>
      {board && (
        <>
          <ProgressPlate solved={board.solved} total={board.total} plate={C.progress} text={C.progressText} bar={C.progressBar} url={assets.transitionProgress} />
          <div className="s1-frame" style={{ ...box(C.frame), ...imageFill(assets.boardFrame) }} aria-hidden />
          <div className="s1-board-backing" style={box(C.frameBacking)} aria-hidden />
          <Stage1CrosswordBoard xw={board} selectedId={null} assets={assets} area={C.board} />
        </>
      )}
      <div className={`s1-complete-plate ${assets.completionPlate ? 'art' : 'plain'}`} style={{ ...box(C.message), ...imageFill(assets.completionPlate) }} />
      <div className="s1-complete-text" style={box(C.messageText)}>
        <div className="xw-clear-head">숲길이 열렸습니다!</div>
        <p>낱말퀴즈를 모두 완성했습니다.</p>
        <p className="s1-complete-go">소망호가 곧 출발합니다</p>
      </div>
      <Img url={assets.contactShadow} r={C.trainShadow} className="s1-shadow s1-depart" />
      <Img url={assets.train} r={C.train} className="s1-train s1-depart" />
      {/* 열차 위 봉인 덩굴이 좌우로 열리며 사라진 뒤 열차가 떠난다 (기존 연출·시간 그대로, 자리만 열차 위) */}
      <Img url={assets.vinesLeft} r={C.vineLeft} className="s1-vine-open left" />
      <Img url={assets.vinesRight} r={C.vineRight} className="s1-vine-open right" />
    </div>
  );
}
