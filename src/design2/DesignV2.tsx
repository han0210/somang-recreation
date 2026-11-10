import { legacyLevel } from '../game/level';
/**
 * 디자인 시안 v2 (#/design2) — STAGE 1, 1920×1080 기준 화면 구성 검증용.
 * 기존 게임 엔진(이벤트 로그·공개 상태)을 그대로 쓰되 저장하지 않는 메모리 저장소를 사용한다.
 * 검증 항목: 10/15/20명, A안(1층)·B안(2층) 버스, 이름 표시 방식, 정답자 강조·레벨업·확대 초상화.
 */
import Phaser from 'phaser';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { type BusLayout, computeBusLayout, type Decks, slotPosition } from '../art/busLayout';
import { drawChibi } from '../art/chibi';
import { drawStageIcon } from '../art/icons';
import { DEFAULT_CONFIG, STAGES } from '../game/config';
import { createGameEngine } from '../game/engine';
import { levelProgress } from '../game/level';
import type { PublicParticipant, PublicView } from '../game/publicView';
import type { GameCommand, GameContext, GameEvent } from '../game/types';
import { DEMO_PARTICIPANTS } from '../data/participants';
import { DEMO_QUESTIONS } from '../data/questions';
import { loadFonts } from '../shared/fonts';
import { createHostStore, type HostStore } from '../shared/gameStore';
import { type CastMember, DEMO_CAST } from './demoCast';
import { busOrigin, type NameMode, SceneV2, type V2Api } from './sceneV2';

const DEMO_EXP = [275, 180, 150, 125, 225, 75, 50, 100, 0, 150, 25, 75, 200, 50, 0, 100, 125, 25, 50, 75];
const COUNTS = [10, 15, 20] as const;

export function buildStore(count: number): { store: HostStore; ctx: GameContext; cast: CastMember[] } {
  const ctx: GameContext = { participants: DEMO_PARTICIPANTS.slice(0, count), questions: DEMO_QUESTIONS, stages: STAGES, config: DEFAULT_CONFIG };
  const engine = createGameEngine(ctx);
  const run = (cmd: GameCommand) => engine.dispatch(cmd, 0);
  ctx.participants.forEach((p, i) => {
    run({ type: 'BOARD', participantId: p.id });
    if (DEMO_EXP[i]) run({ type: 'ADJUST_EXP', participantId: p.id, delta: DEMO_EXP[i]! });
  });
  run({ type: 'START_GAME' });
  const store = createHostStore(ctx, { persist: false });
  store.load([...engine.events] as GameEvent[]);
  return { store, ctx, cast: DEMO_CAST.slice(0, count) };
}

const portraitCache = new Map<string, string>();
export function portrait(c: CastMember, exp: 'happy' | 'cheer'): string {
  const key = `${c.id}:${exp}`;
  let url = portraitCache.get(key);
  if (!url) { url = drawChibi(c.chibi, exp).toDataURL(1); portraitCache.set(key, url); }
  return url;
}

export interface Gain { key: string; id: string; delta: number; levelUp: boolean; at: number }

/** 공개 상태 변화에서 EXP 획득을 감지 (이름표·확대 초상화용) */
export function useGains(view: PublicView): Gain[] {
  const prev = useRef(view);
  const [gains, setGains] = useState<Gain[]>([]);
  useEffect(() => {
    const before = new Map(prev.current.participants.map((p) => [p.id, p]));
    prev.current = view;
    const now = Date.now();
    const fresh = view.participants
      .filter((p) => p.points > (before.get(p.id)?.points ?? p.points))
      .map((p) => ({ key: `${p.id}:${p.points}`, id: p.id, delta: p.points - before.get(p.id)!.points, levelUp: legacyLevel(p.points) > legacyLevel(before.get(p.id)!.points), at: now }));
    if (fresh.length) setGains((g) => [...g.filter((x) => now - x.at < 2800), ...fresh]);
    const t = window.setTimeout(() => setGains((g) => g.filter((x) => Date.now() - x.at < 2800)), 2900);
    return () => window.clearTimeout(t);
  }, [view]);
  return gains;
}

export function DesignV2() {
  const [count, setCount] = useState<number>(20);
  const [decks, setDecks] = useState<Decks>(1);
  const [nameMode, setNameMode] = useState<NameMode>('always');
  const { store, ctx, cast } = useMemo(() => buildStore(count), [count]);
  const layout = useMemo(() => computeBusLayout(count, decks), [count, decks]);

  const pick = () => {
    const ps = store.getView().participants;
    return ps[Math.floor(Math.random() * ps.length)]!;
  };
  const gain = (levelUp: boolean, n = 1) => {
    for (let i = 0; i < n; i++) {
      const p = pick();
      const toNext = 100 - (p.points % 100);
      store.dispatch({ type: 'ADJUST_EXP', participantId: p.id, delta: levelUp ? toNext : toNext > 50 ? 50 : 25 });
    }
  };

  return (
    <div className="demo design">
      <div className="demo-projector">
        <ScreenV2 key={`${count}-${decks}`} store={store} layout={layout} cast={cast} nameMode={nameMode} />
      </div>
      <aside className="design-panel">
        <h1>STAGE 1 디자인 시안 v2</h1>
        <p className="hint">1920×1080 기준 실제 화면입니다. 기록은 저장되지 않습니다.</p>
        <section>
          <h2>탑승 인원</h2>
          <div className="seg">{COUNTS.map((c) => <button key={c} className={count === c ? 'active' : ''} onClick={() => setCount(c)}>{c}명</button>)}</div>
        </section>
        <section>
          <h2>버스 배치</h2>
          <div className="design-buttons">
            <button className={decks === 1 ? 'active' : ''} onClick={() => setDecks(1)}>A안 · 1층 버스 (창문 {Math.ceil(count / 2)}개, 좌석 폭 36px)</button>
            <button className={decks === 2 ? 'active' : ''} onClick={() => setDecks(2)}>B안 · 2층 버스 (층당 창문 {Math.ceil(count / 4)}개, 좌석 폭 70px)</button>
          </div>
        </section>
        <section>
          <h2>이름 표시</h2>
          <div className="seg">
            {([['always', '항상'], ['events', '정답 때만'], ['none', '숨김']] as const).map(([m, label]) => (
              <button key={m} className={nameMode === m ? 'active' : ''} onClick={() => setNameMode(m)}>{label}</button>
            ))}
          </div>
        </section>
        <section>
          <h2>연출</h2>
          <div className="design-buttons">
            <button onClick={() => gain(false)}>정답 효과 (1명)</button>
            <button onClick={() => gain(false, 3)}>동시 정답 (3명)</button>
            <button onClick={() => gain(true)}>레벨업 효과</button>
            <button onClick={() => store.dispatch({ type: 'REVEAL_HINT' })}>힌트 공개</button>
            <button onClick={() => store.dispatch({ type: 'REVEAL_ANSWER' })}>정답 공개</button>
            <button onClick={() => store.dispatch({ type: 'NEXT_QUESTION' })}>다음 문제 (버스 출발)</button>
          </div>
          <p className="hint">문제 {ctx.questions.length}개 중 STAGE 1 문제 3개까지가 이 시안의 범위입니다.</p>
        </section>
      </aside>
    </div>
  );
}

function ScreenV2({ store, layout, cast, nameMode }: { store: HostStore; layout: BusLayout; cast: CastMember[]; nameMode: NameMode }) {
  const view = useSyncExternalStore(store.subscribe, store.getView);
  const host = useRef<HTMLDivElement>(null);
  const apiRef = useRef<V2Api | null>(null);
  const [moving, setMoving] = useState(false);
  const gains = useGains(view);
  const modeRef = useRef(nameMode);
  modeRef.current = nameMode;

  useEffect(() => { apiRef.current?.setNameMode(nameMode); }, [nameMode]);
  useEffect(() => {
    let game: Phaser.Game | null = null;
    let cancelled = false;
    void loadFonts().then(() => {
      if (cancelled || !host.current) return;
      game = new Phaser.Game({
        type: Phaser.AUTO, parent: host.current, width: 960, height: 540, pixelArt: true, roundPixels: true, banner: false,
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
        scene: new SceneV2({ source: store, layout, cast, nameMode: modeRef.current, onTravel: setMoving, onReady: (api) => { apiRef.current = api; } }),
      });
    });
    return () => { cancelled = true; game?.destroy(true); };
  }, [store, layout, cast]);

  const origin = busOrigin(layout);
  const castById = new Map(cast.map((c) => [c.id, c]));
  const byId = new Map(view.participants.map((p) => [p.id, p]));
  const latest = gains.at(-1);
  const tall = layout.decks === 2;

  return (
    <div className="projector-frame">
      <div className={`projector v2 ${tall ? 'tall' : ''}`}>
        <div className="projector-canvas" ref={host} />
        <div className="overlay">
          <div className="hud">
            <span className="hud-pill">STAGE {view.stage?.id ?? 1} · {view.stage?.title ?? '기도의 숲'}</span>
            <span className="hud-pill">탑승 {view.participants.filter((p) => p.boarded).length}명</span>
          </div>
          {!moving && <QuestionV2 view={view} />}
          {moving && <div className="panel travel">다음 장소로 이동 중…</div>}
          {latest && castById.get(latest.id) && byId.get(latest.id)
            ? <PortraitCard key={latest.key} member={castById.get(latest.id)!} p={byId.get(latest.id)!} gain={latest} />
            : <TopV2 view={view} castById={castById} />}
          {placeTags(gains, (id) => { const c = castById.get(id); return c ? slotPosition(layout, c.seat).centerX : undefined; }).map(({ g, x, lift }) => {
            const c = castById.get(g.id)!;
            const p = byId.get(g.id);
            if (!p) return null;
            const pos = slotPosition(layout, c.seat);
            return <NameTag key={g.key} x={origin.x + x} y={origin.y + pos.windowY - (g.levelUp ? 46 : 18) - lift} p={p} />;
          })}
          <ProgressMap view={view} moving={moving} />
        </div>
      </div>
    </div>
  );
}

export function QuestionV2({ view }: { view: PublicView }) {
  const q = view.question;
  if (!q) return null;
  return (
    <div className="panel question v2q">
      <div className="q-meta"><span className={`badge ${q.difficulty}`}>{{ easy: '쉬움', normal: '보통', hard: '어려움' }[q.difficulty]}</span><span className="badge exp">+{q.points} EXP</span></div>
      <p className="q-prompt">{q.prompt}</p>
      {q.maskedName && <div className="masked-name">{Array.from(q.maskedName).map((ch, i) => <span key={i} className={`name-cell ${view.answer ? 'revealed' : ''}`}>{ch}</span>)}</div>}
      {q.hints.length > 0 && <ul className="hints">{q.hints.map((h, i) => <li key={i}>힌트 {i + 1}. {h}</li>)}</ul>}
      {view.answer && !q.maskedName && <div className="answer">정답: {view.answer}</div>}
    </div>
  );
}

export function TopV2({ view, castById }: { view: PublicView; castById: Map<string, CastMember> }) {
  return (
    <div className="panel side v2side">
      <div className="side-title">TOP 5</div>
      <ol className="top-list">
        {view.ranking.slice(0, 5).map((p) => {
          const c = castById.get(p.id);
          return (
            <li key={p.id}>
              <span className="rank">{p.rank}</span>
              {c && <img className="mini" src={portrait(c, 'happy')} alt="" />}
              <span className="name">{p.name}</span>
              <span className="lv">Lv.{legacyLevel(p.points)}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** 정답자 확대 초상화 (캐릭터 스프라이트를 정수 3배로) */
export function PortraitCard({ member, p, gain }: { member: CastMember; p: PublicParticipant; gain: Gain }) {
  const prog = levelProgress(p.points, DEFAULT_CONFIG.expPerLevel);
  return (
    <div className={`panel side v2side portrait ${gain.levelUp ? 'level-up' : ''}`}>
      <img className="portrait-img" src={portrait(member, gain.levelUp ? 'cheer' : 'happy')} alt="" />
      <div className="portrait-body">
        <div className="portrait-label">{gain.levelUp ? 'LEVEL UP!' : '정답!'}</div>
        <div className="portrait-name">{p.name}</div>
        <div className="closeup-gain">+{gain.delta} EXP</div>
        <div className="closeup-level"><span>Lv.{legacyLevel(p.points)}</span><span className="exp-bar"><span style={{ width: `${(prog.current / prog.needed) * 100}%` }} /></span></div>
      </div>
    </div>
  );
}

/**
 * 이름표 배치: 옆자리 정답자끼리 이름표가 겹치지 않도록 가까우면 한 칸씩 위로 올린다.
 * @returns 좌석 x와 위로 올릴 높이(논리 px)
 */
export function placeTags(gains: Gain[], xOf: (id: string) => number | undefined) {
  const items = gains
    .filter((g) => xOf(g.id) !== undefined)
    .map((g) => ({ g, x: xOf(g.id)!, lift: 0 }))
    .sort((a, b) => a.x - b.x);
  for (let i = 1; i < items.length; i++) {
    if (items[i]!.x - items[i - 1]!.x < 66) items[i]!.lift = items[i - 1]!.lift === 0 ? 42 : 0;
  }
  return items;
}

/** 정답자 머리 위 이름표 (레퍼런스의 이름+레벨 말풍선) */
export function NameTag({ x, y, p }: { x: number; y: number; p: PublicParticipant }) {
  const prog = levelProgress(p.points, DEFAULT_CONFIG.expPerLevel);
  return (
    <div className="name-tag" style={{ left: `calc(var(--px) * ${x})`, top: `calc(var(--px) * ${y})` }}>
      <div className="tag-name">{p.name}</div>
      <div className="tag-level">Lv.{legacyLevel(p.points)}<span className="exp-bar"><span style={{ width: `${(prog.current / prog.needed) * 100}%` }} /></span></div>
    </div>
  );
}

/** 하단 진행 지도: 스테이지 3개 × 문제 점, 버스 아이콘이 현재 위치 */
export function ProgressMap({ view, moving }: { view: PublicView; moving: boolean }) {
  const icons = useMemo(() => ([1, 2, 3] as const).map((s) => drawStageIcon(s).toDataURL(1)), []);
  return (
    <div className="progress-map">
      {STAGES.map((s, si) => {
        const qs = DEMO_QUESTIONS.map((q, i) => ({ q, i })).filter((x) => x.q.stageId === s.id);
        return (
          <div key={s.id} className={`pm-stage ${view.stage?.id === s.id ? 'current' : ''}`}>
            <span className="pm-label"><img className="pm-icon" src={icons[si]} alt="" /> {s.title}</span>
            <span className="pm-dots">
              {qs.map(({ i }) => (
                <span key={i} className={`pm-dot ${i < view.questionIndex ? 'done' : ''} ${i === view.questionIndex ? (moving ? 'next' : 'now') : ''}`} />
              ))}
            </span>
          </div>
        );
      })}
    </div>
  );
}
