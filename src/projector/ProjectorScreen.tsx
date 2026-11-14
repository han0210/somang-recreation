/**
 * 프로젝터(TV) 화면.
 * - 아래 레이어: Phaser 캔버스 (배경·버스·캐릭터·효과)
 * - 위 레이어: React DOM 오버레이 (문제·정답·순위 등 글자가 많은 UI)
 *   → 긴 한글 문장 줄바꿈과 가독성은 DOM이 유리하고, 움직임은 Phaser가 유리해서 역할을 나눴다.
 * 16:9 고정 박스 안에서 컨테이너 쿼리 단위(cqw)로 크기를 잡아 어떤 해상도에서도 비율이 유지된다.
 */
import { APPROVED_STAGE_TITLES, stageHeading } from '../game/stageNames';
import Phaser from 'phaser';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { drawBoss } from '../art/sprites';
import type { PublicView } from '../game/publicView';
import { loadFonts } from '../shared/fonts';
import type { ViewSource } from '../shared/gameStore';
import { GAME_TITLE } from '../shared/branding';
import { GameTitle } from '../shared/GameTitle';
import { PixelAvatar } from '../shared/PixelAvatar';
import { DEFAULT_THEME_BY_STAGE, type ThemeKey } from '../art/themes';
import type { PublicParticipant } from '../game/publicView';
import type { StageId } from '../game/types';
import { BusScene, GAME_H, GAME_W, type SceneApi, type TravelInfo } from './BusScene';
import { rankingLayout } from './finalRankingLayout';
import { FinalRankingOverlay } from './FinalRankingOverlay';
import { LobbyHud } from './LobbyHud';
import { type LobbyFeed, ProjectorLobby } from './ProjectorLobby';
import { Stage1Screen, StageClearOverlay, useStageClear } from './Stage1Screen';
import { useStageHandoff } from './useStageHandoff';
import { useStageIntro } from './useStage1Intro';
import { LibraryClearOverlay, Stage2Screen, useLibraryClear } from './Stage2Screen';
import { isLibraryStage } from '../game/stage2';
import { PhotoRoomScreen } from './PhotoRoomScreen';
import { SeasonsRoomScreen } from './SeasonsRoomBoard';
import { FinalStageScreen, PlazaEntryBanner, Stage3ArrivalScreen } from './FinalJourneyScene';
import { EndingPlazaOverlay } from './EndingPlazaOverlay';
import { useBlackoutReveal } from './useBlackoutReveal';
import { DOOR_OPEN_MS, StageDoor } from './StageDoor';
import { trainPassengers } from '../lobby/seatedPassengers';
import { usePhotoPhase } from '../shared/photoPhase';
import { endingScene, transitScene } from '../lobby/geometry';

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
  /** 로비 QR 패널 표시 (운영자가 숨기면 포털이 보인다). 기본 표시 */
  qrVisible?: boolean;
}

const defaultThemeFor = (stage: StageId) => DEFAULT_THEME_BY_STAGE[stage];

export function ProjectorScreen({ source, themeFor = defaultThemeFor, closeupCards = false, onSceneReady, showOverlay = true, lobby = null, qrVisible = true }: Props) {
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
  // Stage 1 십자말: 전용 화면이 기존 문제·순위 패널을 대신한다
  // 단계 사이 로비 (2026-11-06): 완료 연출(약 6.5초)이 끝나면 공유 로비를 보여 준다. 공유 상태만 따르고 첫 입장자를 따라가지 않는다
  const transit = view.phase === 'playing' && view.stagePhase === 'transit' ? view.transit ?? null : null;
  // 스테이지 사이 전환 (2026-11-14): 완료 연출 → 블랙아웃 동안 다음 스테이지 화면을 그리지 않는다 (검은 화면이 걷힐 때 도착 연출 시작)
  const handoff = useStageHandoff(view);
  const hold = !!handoff?.holdNext;
  // ROOM 3 힌트 기부자 이름 표시용 (공개 명단의 화면 이름만)
  const participantNames = useMemo(() => Object.fromEntries(view.participants.map((p) => [p.id, p.name])), [view.participants]);
  const transitLobby = useMemo(() => (transit ? transitScene(transit.toStageId, transit.toTitle) : null), [transit?.toStageId, transit?.toTitle]); // eslint-disable-line react-hooks/exhaustive-deps
  const crossword = view.phase === 'playing' && view.stageMode === 'crossword' && !transit && !hold;
  // Stage 2 기억의 도서관: 전용 퀴즈쇼 화면 (Option A)
  const library = view.phase === 'playing' && isLibraryStage(view.stage) && !transit && !hold;
  // Stage 3 Room 1 「가려진 하계수양회 단체사진」: 사진 추리 방이 있는 챕터의 조사·해결 단계
  const photoRoom = view.phase === 'playing' && !transit && !hold && !!view.escape?.photoRoom;
  // Stage 3 ROOM 2 「사계절의 봉인」: 장치 방 (조작 없는 보기 전용)
  const seasons = view.phase === 'playing' && !transit && !hold ? view.escape?.seasonsRoom ?? null : null;
  // Stage 3 ROOM 3 「마지막 약속」과 엔딩 광장 (광장에서만 참가자가 움직인다)
  const finalRoom = view.phase === 'playing' && !transit && !hold ? view.escape?.finalRoom ?? null : null;
  const plaza = view.phase === 'playing' && !transit ? view.escape?.plaza ?? null : null;
  const plazaBanner = plaza?.invitation ?? null;
  const plazaScene = useMemo(() => (plaza ? endingScene(plazaBanner) : null), [!!plaza, plazaBanner?.title, plazaBanner?.message, plazaBanner?.call]); // eslint-disable-line react-hooks/exhaustive-deps
  const photo = usePhotoPhase(plaza?.photo);
  // Stage 3 방·광장이 아닌 단계 (이동·장애물·해결): 공용 단계 화면 (버스 퀴즈 화면 대신)
  const s3Step = view.phase === 'playing' && !transit && !hold && !!view.escape && !photoRoom && !seasons && !finalRoom && !plaza;
  // 2026-11-14: 첫 단계는 Stage 3 도착(터널 도착 장면 + Stage 3 도착 브리핑), 나머지 사이 단계는 닫힌 문 (방 완료 → 문 닫힘 → 다음 방에서 문 열림)
  // 예전 공용 단계 화면(Stage3StepScreen)은 쓰지 않는다
  const s3Arrival = s3Step && view.escape?.step.index === 0;
  const s3Black = s3Step && !s3Arrival;
  // 2026-11-14: 사이 단계는 블랙아웃 대신 닫힌 문, 다음 방이 나타나면 그 위에서 문이 열린다 (ROOM 2 → 3은 기존 출구 문 시간)
  const s3Reveal = useBlackoutReveal(s3Black, finalRoom ? DOOR_OPEN_MS.room2 : DOOR_OPEN_MS.room1);
  // Stage 3 도착 바로 다음(문이 아직 열려 있던 장면)이면 문이 닫히는 움직임부터, 방 완료 뒤면 이미 닫혀 있다
  const s3DoorMode = view.escape?.step.index === 1 ? 'closing' : 'closed';
  const libraryClear = useLibraryClear(view);
  const clearing = useStageClear(view) ?? (libraryClear ? 'library' as const : null);
  // STAGE 1·2 도착·시작 전환 연출 단계 (보이는 모습만, 화면이 계속 켜져 있는 이 단계에서 따라가야 로비 → 브리핑 변화를 실시간으로 안다)
  const stageIntro = useStageIntro(view, handoff?.revealAt ?? null);

  return (
    <div className="projector-frame">
      <div className="projector">
        <div className="projector-canvas" ref={canvasHost} />
        {view.phase === 'lobby' && <ProjectorLobby view={view} feed={lobby} />}
        {transitLobby && <ProjectorLobby view={view} feed={lobby} scene={transitLobby} />}
        {plazaScene && <ProjectorLobby view={view} feed={lobby} scene={plazaScene} frozen={photo.kind === 'frozen'} />}
        <div className="overlay" hidden={!showOverlay}>
          {crossword && <Stage1Screen view={view} intro={stageIntro?.stage === 'stage1' ? stageIntro : null} />}
          {library && <Stage2Screen view={view} intro={stageIntro?.stage === 'stage2' ? stageIntro : null} />}
          {photoRoom && <PhotoRoomScreen view={view} />}
          {seasons && <SeasonsRoomScreen room={seasons} />}
          {finalRoom && <FinalStageScreen view={view} room={finalRoom} names={participantNames} />}
          {plazaScene && <PlazaEntryBanner view={view} />}
          {plazaScene && <EndingPlazaOverlay phase={photo} />}
          {/* 최종 순위: 엔딩 광장 위에 겹쳐 표시 (운영자 ON/OFF). 광장 장면은 뒤에서 그대로 */}
          {plazaScene && plaza?.rankingVisible && <FinalRankingOverlay ranking={view.ranking} />}
          {s3Arrival && <Stage3ArrivalScreen view={view} />}
          {s3Black && <StageDoor mode={s3DoorMode} />}
          {s3Reveal !== null && <StageDoor key={s3Reveal} mode="opening" openMs={finalRoom ? DOOR_OPEN_MS.room2 : DOOR_OPEN_MS.room1} />}
          {clearing === 'library' && <LibraryClearOverlay total={libraryClear?.total ?? 0} seated={trainPassengers(view.participants)} />}
          {clearing && clearing !== 'library' && <StageClearOverlay title={APPROVED_STAGE_TITLES[1]!} board={clearing === 'no-board' ? null : clearing} />}
          {view.phase !== 'lobby' && !transit && !hold && !crossword && !library && !photoRoom && !seasons && !finalRoom && !plaza && !s3Step && !clearing && <Hud view={view} />}
          {view.phase === 'lobby' && <LobbyHud view={view} qrVisible={qrVisible} />}
          {transit && !clearing && <LobbyHud view={view} qrVisible={qrVisible} transit={transit} />}
          {travel && !transit && !hold && !crossword && !library && !photoRoom && !seasons && !finalRoom && !plaza && !s3Step && !clearing && <TravelBanner info={travel} />}
          {view.phase === 'playing' && !transit && !hold && !crossword && !library && !photoRoom && !seasons && !finalRoom && !plaza && !s3Step && !clearing && arrived && <QuestionPanel view={view} />}
          {view.phase === 'playing' && !transit && !hold && !crossword && !library && !photoRoom && !seasons && !finalRoom && !plaza && !s3Step && !clearing && (view.boss ? <BossPanel boss={view.boss} /> : <TopPanel view={view} />)}
          {handoff && handoff.phase !== 'clear' && <div className={`stage-handoff-black ${handoff.phase}`} aria-hidden />}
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
        {view.phase === 'playing' && view.stage && stageHeading(view.stage.id, view.stage.title)}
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
        <span className="badge exp">+{q.points}점</span>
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
            <span className="lv">{p.points}점</span>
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
  // 시상 묶음(1·2·3위, 0점 제외, 동점은 같은 순위)과 같은 기준
  const { podium, rest } = rankingLayout(view.ranking);
  return (
    <div className="panel final">
      <h1 className="title">최종 순위</h1>
      <div className="podium">
        {podium.map((p) => (
          <div key={p.id} className={`podium-item rank-${p.rank}`} style={{ animationDelay: `${(3 - p.rank!) * 0.4 + 0.1}s` }}>
            <div className="podium-rank">{p.rank}등</div>
            <PixelAvatar spec={p.avatar} width="calc(var(--px) * 48)" />
            <div className="podium-name">{p.name}</div>
            <div className="muted">{p.points}점</div>
          </div>
        ))}
      </div>
      <ol className="rest-list">
        {rest.map((p) => (
          <li key={p.id}><b>{p.rank}</b> {p.name} <span className="muted">{p.points}점</span></li>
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
}

/**
 * 점수가 오른 참가자를 감지해 가장 최근 1명의 카드를 2.4초간 보여 준다.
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
    const gained = view.participants.filter((p) => p.boarded && p.points > (before.get(p.id)?.points ?? p.points));
    const last = gained.at(-1);
    if (!last) return;
    const b = before.get(last.id)!;
    setCard({ key: `${last.id}:${last.points}`, participant: last, delta: last.points - b.points });
    const timer = window.setTimeout(() => setCard(null), 2400);
    return () => window.clearTimeout(timer);
  }, [view, enabled]);
  return card;
}

function CloseupCard({ card }: { card: Closeup }) {
  const p = card.participant;
  return (
    <div key={card.key} className="panel closeup">
      <PixelAvatar spec={p.avatar} width="calc(var(--px) * 48)" />
      <div className="closeup-body">
        <div className="closeup-name">{p.name}</div>
        <div className="closeup-gain">+{card.delta}점</div>
        <div className="closeup-level"><span>총 {p.points}점</span></div>
      </div>
    </div>
  );
}
