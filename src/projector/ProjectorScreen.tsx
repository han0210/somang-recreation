/**
 * 프로젝터(TV) 화면.
 * - 아래 레이어: Phaser 캔버스 (배경·버스·캐릭터·효과)
 * - 위 레이어: React DOM 오버레이 (문제·정답·순위 등 글자가 많은 UI)
 *   → 긴 한글 문장 줄바꿈과 가독성은 DOM이 유리하고, 움직임은 Phaser가 유리해서 역할을 나눴다.
 * 16:9 고정 박스 안에서 컨테이너 쿼리 단위(cqw)로 크기를 잡아 어떤 해상도에서도 비율이 유지된다.
 */
import Phaser from 'phaser';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { drawBoss } from '../art/sprites';
import type { PublicView } from '../game/publicView';
import { loadFonts } from '../shared/fonts';
import type { ViewSource } from '../shared/gameStore';
import { GAME_TITLE } from '../shared/branding';
import { GameTitle } from '../shared/GameTitle';
import { JoinQr } from '../shared/JoinQr';
import { PixelAvatar } from '../shared/PixelAvatar';
import { DEFAULT_THEME_BY_STAGE, type ThemeKey } from '../art/themes';
import { levelProgress } from '../game/level';
import type { PublicParticipant } from '../game/publicView';
import type { StageId } from '../game/types';
import { BusScene, GAME_H, GAME_W, type SceneApi, type TravelInfo } from './BusScene';
import { type LobbyFeed, ProjectorLobby } from './ProjectorLobby';

const BOSS_URL = drawBoss().toDataURL(1);
const DIFFICULTY_LABEL = { easy: '쉬움', normal: '보통', hard: '어려움' } as const;

interface Props {
  source: ViewSource;
  /** 스테이지별 배경 테마 (STAGE 2 후보 비교용으로 바꿀 수 있음) */
  themeFor?: (stage: StageId) => ThemeKey;
  /** 정답자 클로즈업 카드 표시 (제안 기능, 기본 꺼짐) */
  closeupCards?: boolean;
  /** 디자인 데모에서 씬을 직접 조작하기 위한 콜백 */
  onSceneReady?: (api: SceneApi) => void;
  /** false면 문제·순위 패널을 숨겨 배경만 본다 (디자인 확인용) */
  showOverlay?: boolean;
  /** 로비 휴대폰 위치 (공개 화면의 허브). 없으면 로비에 캐릭터 없이 배경·포털만 */
  lobby?: LobbyFeed | null;
}

const defaultThemeFor = (stage: StageId) => DEFAULT_THEME_BY_STAGE[stage];

export function ProjectorScreen({ source, themeFor = defaultThemeFor, closeupCards = false, onSceneReady, showOverlay = true, lobby = null }: Props) {
  const view = useSyncExternalStore(source.subscribe, source.getView);
  // 씬은 한 번만 만들기 때문에 최신 콜백은 ref로 전달한다
  const themeForRef = useRef(themeFor);
  themeForRef.current = themeFor;
  const readyRef = useRef(onSceneReady);
  readyRef.current = onSceneReady;
  const closeup = useCloseupCards(view, closeupCards);
  const canvasHost = useRef<HTMLDivElement>(null);
  const [arrivedIndex, setArrivedIndex] = useState<number | null>(null);
  const [travel, setTravel] = useState<TravelInfo | null>(null);

  // Phaser 게임 생성/정리 (폰트 로드 후 생성해야 캔버스 글자가 픽셀 폰트로 그려진다)
  useEffect(() => {
    let game: Phaser.Game | null = null;
    let cancelled = false;
    void loadFonts().then(() => {
      if (cancelled || !canvasHost.current) return;
      const scene = new BusScene({
        source,
        themeFor: (stage) => themeForRef.current(stage),
        onReady: (api) => readyRef.current?.(api),
        onTravelStart: (info) => setTravel(info),
        onArrive: (index) => {
          setTravel(null);
          setArrivedIndex(index);
        },
      });
      game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: canvasHost.current,
        width: GAME_W,
        height: GAME_H,
        pixelArt: true,
        roundPixels: true,
        backgroundColor: '#000000',
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
        scene,
        banner: false,
      });
    });
    return () => {
      cancelled = true;
      game?.destroy(true);
    };
  }, [source]);

  const arrived = !travel && arrivedIndex === view.questionIndex;

  return (
    <div className="projector-frame">
      <div className="projector">
        <div className="projector-canvas" ref={canvasHost} />
        {view.phase === 'lobby' && <ProjectorLobby view={view} feed={lobby} />}
        <div className="overlay" hidden={!showOverlay}>
          {view.phase !== 'lobby' && <Hud view={view} />}
          {view.phase === 'lobby' && <LobbyPanel view={view} />}
          {travel && <TravelBanner info={travel} />}
          {view.phase === 'playing' && arrived && <QuestionPanel view={view} />}
          {view.phase === 'playing' && (view.boss ? <BossPanel boss={view.boss} /> : <TopPanel view={view} />)}
          {view.phase === 'finished' && <FinalRanking view={view} />}
          {closeup && <CloseupCard card={closeup} />}
        </div>
      </div>
    </div>
  );
}

function Hud({ view }: { view: PublicView }) {
  const boarded = view.participants.filter((p) => p.boarded).length;
  return (
    <div className="hud">
      <span className="hud-pill">
        {view.phase === 'lobby' && '출발 대기 중'}
        {view.phase === 'playing' && view.stage && `STAGE ${view.stage.id} · ${view.stage.title}`}
        {view.phase === 'finished' && '도착! 최종 결과'}
      </span>
      <span className="hud-pill">
        {view.phase === 'playing'
          ? `문제 ${view.numberInStage}/${view.stageQuestionCount} · 전체 ${view.questionIndex + 1}/${view.totalQuestions}`
          : `탑승 ${boarded}명`}
      </span>
    </div>
  );
}

/** 로비 안내: 왼쪽 위 QR, 오른쪽 위 입장 인원과 대기 안내 (가운데 포털은 비워 둔다) */
function LobbyPanel({ view }: { view: PublicView }) {
  const entered = view.participants.filter((p) => p.boarded).length;
  return (
    <>
      <div className="panel lobby-qr">
        <JoinQr />
        <div>
          <GameTitle variant="panel" />
          <p className="big">QR을 찍고 이름을 입력한 뒤<br />가운데 포털에서 <b>입장하기</b>!</p>
        </div>
      </div>
      <div className="panel lobby-count">
        <div className="lobby-count-num">입장 {entered} / {view.participants.length}</div>
        <p className="muted">운영자가 모험을 시작하면<br />구원열차가 출발합니다</p>
      </div>
    </>
  );
}

function TravelBanner({ info }: { info: TravelInfo }) {
  if (info.label) {
    return (
      <div className="stage-card">
        <div className="stage-no">DESIGN PREVIEW</div>
        <div className="stage-title">{info.label}</div>
      </div>
    );
  }
  if (info.stageChanged && info.stage) {
    return (
      <div className="stage-card">
        <div className="stage-brand" lang="en">{GAME_TITLE}</div>
        <div className="stage-no">STAGE {info.stage.id}</div>
        <div className="stage-title">{info.stage.title}</div>
        <div className="stage-sub">{info.stage.subtitle}</div>
      </div>
    );
  }
  return <div className="panel travel">다음 장소로 이동 중…</div>;
}

function QuestionPanel({ view }: { view: PublicView }) {
  const q = view.question;
  if (!q) return null;
  const correct = view.participants.filter((p) => p.correctThisQuestion);
  return (
    <div className="panel question">
      <div className="q-meta">
        <span className={`badge ${q.difficulty}`}>{DIFFICULTY_LABEL[q.difficulty]}</span>
        <span className="badge exp">+{q.exp} EXP</span>
      </div>
      <p className="q-prompt">{q.prompt}</p>
      {q.maskedName && (
        <div className="masked-name">
          {Array.from(q.maskedName).map((ch, i) => (
            <span key={i} className={`name-cell ${view.answer ? 'revealed' : ''}`}>{ch}</span>
          ))}
        </div>
      )}
      {q.imageUrl && <img className="q-image" src={q.imageUrl} alt="" />}
      {q.hints.length > 0 && (
        <ul className="hints">
          {q.hints.map((h, i) => <li key={i}>힌트 {i + 1}. {h}</li>)}
        </ul>
      )}
      {view.answer && <div className="answer">정답: {view.answer}</div>}
      {correct.length > 0 && (
        <div className="correct-list">정답자: {correct.map((p) => p.name).join(', ')}</div>
      )}
    </div>
  );
}

function TopPanel({ view }: { view: PublicView }) {
  const top = view.ranking.slice(0, 5);
  return (
    <div className="panel side">
      <div className="side-title">TOP 5</div>
      <ol className="top-list">
        {top.map((p) => (
          <li key={p.id}>
            <span className="rank">{p.rank}</span>
            <PixelAvatar spec={p.avatar} width="calc(var(--px) * 18)" />
            <span className="name">{p.name}</span>
            <span className="lv">Lv.{p.level}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function BossPanel({ boss }: { boss: { hp: number; maxHp: number } }) {
  const ratio = boss.maxHp ? boss.hp / boss.maxHp : 0;
  return (
    <div className="panel side boss">
      <div className="side-title">그림자 구름왕</div>
      {/* key로 HP가 바뀔 때마다 피격 애니메이션 재생 */}
      <img key={boss.hp} className={`boss-img ${boss.hp === 0 ? 'defeated' : 'hit'}`} src={BOSS_URL} alt="보스" />
      <div className="hp-bar"><div className="hp-fill" style={{ width: `${ratio * 100}%` }} /></div>
      <div className="muted">HP {boss.hp} / {boss.maxHp}</div>
    </div>
  );
}

function FinalRanking({ view }: { view: PublicView }) {
  // 1등을 가운데에 두고 나머지를 왼쪽·오른쪽 번갈아 배치 (공동 순위도 자연스럽게 배치)
  const podium: PublicView['ranking'] = [];
  view.ranking.filter((p) => p.rank !== null && p.rank <= 3).forEach((p, i) => {
    if (i % 2 === 1) podium.unshift(p);
    else podium.push(p);
  });
  const rest = view.ranking.filter((p) => p.rank !== null && p.rank > 3);
  return (
    <div className="panel final">
      <h1 className="title">최종 순위</h1>
      <div className="podium">
        {podium.map((p) => (
          <div key={p.id} className={`podium-item rank-${p.rank}`} style={{ animationDelay: `${(3 - p.rank!) * 0.4 + 0.1}s` }}>
            <div className="podium-rank">{p.rank}등</div>
            <PixelAvatar spec={p.avatar} width="calc(var(--px) * 48)" />
            <div className="podium-name">{p.name}</div>
            <div className="muted">Lv.{p.level} · {p.exp} EXP</div>
          </div>
        ))}
      </div>
      <ol className="rest-list">
        {rest.map((p) => (
          <li key={p.id}><b>{p.rank}</b> {p.name} <span className="muted">Lv.{p.level}</span></li>
        ))}
      </ol>
      <div className="final-brand"><GameTitle variant="inline" as="div" /></div>
    </div>
  );
}

// ───────────────────────── 정답자 클로즈업 카드 (제안 기능) ─────────────────────────

interface Closeup {
  key: string;
  participant: PublicParticipant;
  delta: number;
  levelUp: boolean;
}

/**
 * EXP가 오른 참가자를 감지해 가장 최근 1명의 카드를 2.4초간 보여 준다.
 * 버스 안 캐릭터(24px)보다 크게 보여 줘서 표정과 이름이 TV에서 잘 보이도록 하는 보완책.
 */
function useCloseupCards(view: PublicView, enabled: boolean): Closeup | null {
  const prevRef = useRef(view);
  const [card, setCard] = useState<Closeup | null>(null);
  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = view;
    if (!enabled || prev === view) return;
    const before = new Map(prev.participants.map((p) => [p.id, p]));
    const gained = view.participants.filter((p) => p.boarded && p.exp > (before.get(p.id)?.exp ?? p.exp));
    const last = gained.at(-1);
    if (!last) return;
    const b = before.get(last.id)!;
    setCard({ key: `${last.id}:${last.exp}`, participant: last, delta: last.exp - b.exp, levelUp: last.level > b.level });
    const timer = window.setTimeout(() => setCard(null), 2400);
    return () => window.clearTimeout(timer);
  }, [view, enabled]);
  return card;
}

function CloseupCard({ card }: { card: Closeup }) {
  const p = card.participant;
  const progress = levelProgress(p.exp, 100);
  return (
    <div key={card.key} className={`panel closeup ${card.levelUp ? 'level-up' : ''}`}>
      <PixelAvatar spec={p.avatar} width="calc(var(--px) * 48)" />
      <div className="closeup-body">
        <div className="closeup-name">{p.name}</div>
        <div className="closeup-gain">+{card.delta} EXP {card.levelUp && <b>LEVEL UP!</b>}</div>
        <div className="closeup-level">
          <span>Lv.{p.level}</span>
          <span className="exp-bar"><span style={{ width: `${(progress.current / progress.needed) * 100}%` }} /></span>
        </div>
      </div>
    </div>
  );
}
