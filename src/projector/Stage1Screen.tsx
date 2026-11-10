/**
 * 프로젝터 STAGE 1 「기도의 숲」 십자말 화면 (공개 상태만 읽음, 조작 요소 없음) — v3 시안 (2026-11-05).
 *
 *  ┌ 제목 ─────────────── STAGE 1 · 기도의 숲 ─────────────── 완성 n/21 ┐
 *  │ 형제 탑 │  Stage1QuestionPanel (번호·방향 + 문제 문장 + 보기 2×2)  │ 자매 탑 │
 *  │ (아치   │  석재 틀 + Stage1CrosswordBoard (19 × 11, 209칸 직사각형) │ (아치   │
 *  │  10칸)  │  칸 상태 안내                                            │  10칸)  │
 *  └─────────────────────────────────────────────────────────────────────┘
 *
 * - 배치: stage1Layout.ts의 STAGE1_V3 (게임 좌표, v3 명세 ÷ 2). 그림: stage1Assets.ts (public/assets/stage1/v3).
 * - 전체 문제 목록은 프로젝터에 보이지 않는다 (운영자 화면에만). 선택한 문제 한 개만 공개 상태의 question으로 온다.
 * - 판 글자는 공개 상태의 풀린 칸만. 정답 문자열은 이 화면에 오지 않는다 (보기의 정답 표시는 view.answer가 생긴 뒤에만).
 * - 점수는 서버가 기록한 값만 표시한다. 정답 연출(+점수 배지·방금 해결 칸)은 표시일 뿐 점수에 영향이 없다.
 * - 미션 브리핑과 완료 연출(완성된 판 → 숲길 개방 → 단계 사이 로비)도 여기서 그린다.
 */
import { stageHeading } from '../game/stageNames';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import type { PublicCrossword, PublicParticipant, PublicView } from '../game/publicView';
import { isSafeIdleSpritePath } from '../lobby/assets/idleSprites';
import { loadLobbyArt } from '../lobby/assets/lobbyArt';
import { GAME_TITLE } from '../shared/branding';
import { PixelAvatar } from '../shared/PixelAvatar';
import { imageFill, spriteFrame, STAGE1_ASSETS, type Stage1Assets } from './stage1Assets';
import {
  boardTiles, clueFontSize, detectSolveFeedback, feedbackBadgeRect, pct, type Rect, type SolveFeedback,
  relPct, splitSides, STAGE1_V3, TILE_STATES, tileFrameX, TOWER_CHARACTER, towerCharacterClip, towerCharacterRect, TOWER_HEADER, towerImageRect,
  type TowerSlot, towerSlots,
} from './stage1Layout';

const DIR = { across: '가로', down: '세로' } as const;
const u = (n: number) => `calc(var(--px) * ${n})`;
/** 정답 연출 시간 (기존 값 유지) */
export const FEEDBACK_MS = 2600;
const box = (r: Rect): CSSProperties => ({ left: u(r.x), top: u(r.y), width: u(r.w), height: u(r.h) });

export function Stage1Screen({ view, assets = STAGE1_ASSETS }: { view: PublicView; assets?: Stage1Assets }) {
  const feedback = useSolveFeedback(view);
  const xw = view.crossword;
  if (!xw || !view.stage) return null;
  if (view.stagePhase === 'briefing') return <Stage1Briefing view={view} assets={assets} />;
  return (
    <div className="xw-screen s1v3">
      <ForestBackdrop assets={assets} />
      <Stage1Header view={view} xw={xw} assets={assets} />
      <Stage1ParticipantTowers view={view} feedback={feedback} assets={assets} />
      <Stage1QuestionPanel view={view} xw={xw} assets={assets} />
      <div className="s1-frame" style={{ ...box(STAGE1_V3.frame), ...imageFill(assets.boardFrame) }} aria-hidden />
      <Stage1CrosswordBoard xw={xw} selectedId={view.question?.id ?? null} newlySolvedId={feedback?.entryId ?? null} assets={assets} />
      <Stage1Legend assets={assets} />
    </div>
  );
}

function Stage1Header({ view, xw, assets }: { view: PublicView; xw: PublicCrossword; assets: Stage1Assets }) {
  const L = STAGE1_V3;
  const ratio = xw.solved / Math.max(1, xw.total);
  return (
    <>
      <div className="s1-brand" style={box(L.brand)}>
        <span className="s1-brand-title" lang="en">{GAME_TITLE}</span>
        <span className="s1-brand-sub">{view.stage!.title} · {view.stage!.subtitle ?? '함께 푸는 기도의 십자말'}</span>
      </div>
      <div className="s1-stage-title" style={box(L.stageTitle)}>{stageHeading(view.stage!.id, view.stage!.title)}</div>
      <div className={`s1-progress ${assets.progressPanel ? '' : 'plain'}`} style={{ ...box(L.progress), ...imageFill(assets.progressPanel) }}>
        <span className="s1-progress-text">완성 {xw.solved} / {xw.total}</span>
      </div>
      <div className="s1-progress-bar" style={box(L.progressBar)} role="progressbar" aria-valuenow={xw.solved} aria-valuemin={0} aria-valuemax={xw.total}>
        <span style={{ width: `${100 * ratio}%` }} />
      </div>
    </>
  );
}

/** 선택한 문제 한 개 (없으면 중립 안내). 문제 문장은 공개 상태의 question.prompt — 선택된 문제만 온다 */
function Stage1QuestionPanel({ view, xw, assets }: { view: PublicView; xw: PublicCrossword; assets: Stage1Assets }) {
  const L = STAGE1_V3;
  const sel = xw.entries.find((e) => e.id === view.question?.id) ?? null;
  const prompt = sel && view.question ? view.question.prompt : '함께 풀 낱말의 번호와 방향을 골라 주세요 (예: 「4 가로」)';
  return (
    <div className={`s1-question ${assets.questionPanel ? '' : 'plain'}`} style={{ ...box(L.question), ...imageFill(assets.questionPanel) }}>
      <div className="s1-clue-row" style={box({ ...L.clueRow, x: L.clueRow.x - L.question.x, y: L.clueRow.y - L.question.y })}>
        {sel && <span className="s1-clue-tag">{DIR[sel.direction]} {sel.number}번{sel.solved ? ' · 정답!' : ''}</span>}
        <span className={`s1-clue-text ${sel ? '' : 'idle'}`} style={{ fontSize: u(clueFontSize(prompt)) }}>{prompt}</span>
      </div>
      {sel && view.question?.choices && (
        <Stage1Choices choices={view.question.choices} answer={sel.solved ? view.answer : null} />
      )}
    </div>
  );
}

/**
 * 보기 4개 (2 × 2, 말로 답한다: 「2번 김민정」). 색은 보기 번호 순서(파랑·갈색·초록·분홍)일 뿐 정답과 무관하다.
 * 정답이 공개되기 전에는 어떤 보기도 구별해 표시하지 않는다 (v3 시안의 1번 금색 테두리는 따르지 않음).
 * answer는 공개 상태의 view.answer (정답 공개 후에만 값이 있다).
 */
function Stage1Choices({ choices, answer }: { choices: string[]; answer: string | null }) {
  const L = STAGE1_V3.choices;
  const w = (L.w - L.gapX) / 2;
  const h = (L.h - L.gapY) / 2;
  return (
    <ol className="s1-choices" style={box({ x: L.x - STAGE1_V3.question.x, y: L.y - STAGE1_V3.question.y, w: L.w, h: L.h })}>
      {choices.map((c, i) => (
        <li
          key={c}
          className={`s1-choice c${(i % 4) + 1} ${answer === null ? '' : c === answer ? 'correct' : 'dim'}`}
          style={box({ x: (i % 2) * (w + L.gapX), y: Math.floor(i / 2) * (h + L.gapY), w, h })}
        >
          <span className="s1-choice-no">{i + 1}</span>
          <span className="s1-choice-text">{c}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * 십자말 판: 19 × 11의 모든 위치(209칸)를 같은 크기의 정사각형 칸으로, 간격 없이 한 직사각형으로.
 * 낱말이 지나지 않는 위치는 비활성 칸(불투명). 칸 상태·글자는 boardTiles() (공개 상태만 사용).
 */
export function Stage1CrosswordBoard({ xw, selectedId, newlySolvedId = null, assets = STAGE1_ASSETS, cell = STAGE1_V3.board.cell, at = { x: STAGE1_V3.board.x, y: STAGE1_V3.board.y } }: {
  xw: PublicCrossword; selectedId: string | null; newlySolvedId?: string | null; assets?: Stage1Assets; cell?: number; at?: { x: number; y: number };
}) {
  const tiles = boardTiles(xw, selectedId, newlySolvedId);
  return (
    <div
      className="xw-board s1-board"
      data-cells={tiles.length}
      style={{ ...box({ x: at.x, y: at.y, w: xw.cols * cell, h: xw.rows * cell }), gridTemplateColumns: `repeat(${xw.cols}, 1fr)`, gridTemplateRows: `repeat(${xw.rows}, 1fr)` }}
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

function Stage1Legend({ assets }: { assets: Stage1Assets }) {
  const items: Array<[typeof TILE_STATES[number], string]> = [['selected', '선택'], ['crossing', '교차 공개'], ['solved', '해결'], ['newlySolved', '방금 해결']];
  return (
    <div className="s1-legend" style={box(STAGE1_V3.legend)}>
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
        <div className={`s1-tower ${assets.tower ? '' : 'plain'}`} style={{ ...box(img), ...imageFill(assets.tower) }}>
          <div className={`s1-team ${which}`} style={pct(TOWER_HEADER)}>{label} · {list.length}명</div>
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

function Stage1Briefing({ view, assets }: { view: PublicView; assets: Stage1Assets }) {
  const b = view.stage!.briefing;
  return (
    <div className="xw-screen s1v3">
      <ForestBackdrop assets={assets} />
      <div className={`s1-briefing ${assets.questionPanel ? '' : 'plain'}`}>
        <div className="xw-brief-stage">{stageHeading(view.stage!.id, view.stage!.title)}</div>
        <div className="xw-brief-head">{b?.headline ?? view.stage!.title}</div>
        {(b?.lines ?? []).map((l, i) => <p key={i}>{l}</p>)}
        <div className="xw-brief-wait">운영자가 「게임 시작」을 누르면 시작합니다</div>
      </div>
    </div>
  );
}

/** 배경: 승인된 숲 그림 (없으면 임시 CSS 숲). open이면 덩굴이 좌우로 열린다 (완료 연출) */
function ForestBackdrop({ assets = STAGE1_ASSETS, vines = false, open = false }: { assets?: Stage1Assets; vines?: boolean; open?: boolean }) {
  return (
    <div className={`xw-forest ${assets.background ? 'art' : ''} ${open ? 'open' : ''}`} style={imageFill(assets.background)} aria-hidden>
      {!assets.background && <><div className="xw-forest-trees" /><div className="xw-forest-ground" /></>}
      {assets.background && <div className="s1-shade" />}
      {vines && <><div className="xw-vines left" /><div className="xw-vines right" /></>}
    </div>
  );
}

/**
 * 완료 연출: 스테이지가 완료되어 다음 스테이지로 바뀌는 순간(같은 화면 안에서 본 경우만) 한 번 보여 준다.
 * 새로 연 화면에서는 이미 지난 일이라 보여 주지 않는다. 단계 사이 로비 전환은 서버가 이미 한 번 기록했다.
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

export function StageClearOverlay({ title, board = null, assets = STAGE1_ASSETS }: { title: string; board?: PublicCrossword | null; assets?: Stage1Assets }) {
  // 승인된 로비 열차 그림을 그대로 재사용 (새 그림 없음). 못 불러오면 글자 연출만
  const [train, setTrain] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    loadLobbyArt().then((art) => { if (alive) setTrain(art.train.canvas.toDataURL()); }, () => undefined);
    return () => { alive = false; };
  }, []);
  const cell = 16;
  return (
    <div className="xw-screen xw-clear s1v3">
      <ForestBackdrop assets={assets} vines open />
      <div className="xw-clear-text">
        <div className="xw-clear-head">숲길이 열렸습니다!</div>
        <div className="xw-clear-sub">{title} 완료 · 다음 스테이지 입구로 이동합니다</div>
      </div>
      {board && <Stage1CrosswordBoard xw={board} selectedId={null} assets={assets} cell={cell} at={{ x: 480 - (board.cols * cell) / 2, y: 140 }} />}
      {train && <img className="xw-clear-train" src={train} alt="" />}
    </div>
  );
}
