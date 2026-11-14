/**
 * 참가자 페이지 (/join/, 휴대폰, 가로 화면 기준).
 * QR → 환영·가로 전환 안내 → 이름 입력 → 캐릭터 확인 → 공유 로비 → 소망호 객차 문 앞 "탑승하기" → 출발 대기.
 * 화면 틀은 승인 모바일 UI mobile-approved-v1 (2026-11-14, mobileUi.ts · styles.css 「휴대폰 승인 모바일 UI」): 글자는 Galmuri.
 * 판단은 모두 서버(participant-join)가 하고, 이 화면은 joinController의 상태를 그린다.
 * 운영자 조작·정답 데이터는 없다 (공개 상태 PublicView만 구독).
 */
import { stageLabel } from '../game/stageNames';
import { type FormEvent, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { type ParticipantLocation, participantLocation, type PublicView } from '../game/publicView';
import { endingScene, INITIAL_SCENE, transitScene } from '../lobby/geometry';
import { usePhotoPhase } from '../shared/photoPhase';
import { ENTER_FX_MS } from '../lobby/lobbyRenderer';
import type { LobbyPlayer } from '../lobby/lobbySync';
import { connectPhoneLobby } from '../lobby/supabaseLobby';
import { loadFonts } from '../shared/fonts';
import { createPublicSource, type PublicStateSource } from '../sync/publicChannel';
import { createRealtimePublicTransport } from '../sync/realtimePublicTransport';
import { getSupabase } from '../sync/supabaseClient';
import { createSupabasePublicApi } from '../sync/supabasePublicApi';
import { frameUrls, initialOnlyLobbyArt, loadInitialLobbyArt, loadLobbyArt } from '../lobby/assets/lobbyArt';
import { installFrameVars } from '../lobby/assets/useLobbyFrames';
import { createLobbyRenderer } from '../lobby/lobbyRenderer';
import { GameTitle } from '../shared/GameTitle';
import { CharacterPreview } from './CharacterPreview';
import { createJoinController, type JoinController, type JoinState } from './joinController';
import { keyboardOpen, type Orientation, resolveOrientation } from './orientation';
import { type LobbyConnector, PhoneLobby } from './PhoneLobby';
import { browserTokenStore, createSupabaseJoinInvoke } from './supabaseJoin';

export const WELCOME = '소망부 레크리에이션에 오신 걸 환영합니다!';
export const ROTATE = '휴대폰을 가로로 전환해주세요.';
export const ROTATE_SUB = '가로 화면에서 이름을 입력하고 캐릭터를 움직일 수 있어요.';

export type Boot =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; controller: JoinController; source: PublicStateSource; connect: LobbyConnector };

export function JoinApp() {
  const [boot, setBoot] = useState<Boot>({ kind: 'loading' });

  useEffect(() => {
    void loadFonts();
    void loadLobbyArt().then((art) => installFrameVars(frameUrls(art)), (err: unknown) => console.error('[join] UI 틀을 불러오지 못했습니다', err));
    const client = getSupabase();
    if (!client) {
      setBoot({ kind: 'error', message: '서버가 설정되지 않았습니다. 운영자에게 알려 주세요.' });
      return;
    }
    let cancelled = false;
    let source: PublicStateSource | null = null;
    const api = createSupabasePublicApi(client);
    api.resolveSessionId().then(
      (sessionId) => {
        if (cancelled) return;
        if (!sessionId) return setBoot({ kind: 'error', message: '아직 입장을 받지 않고 있어요. 잠시 후 다시 열어 주세요.' });
        source = createPublicSource({ transport: createRealtimePublicTransport(api) });
        const controller = createJoinController({ sessionId, invoke: createSupabaseJoinInvoke(client), tokens: browserTokenStore });
        const connect: LobbyConnector = (handlers) => connectPhoneLobby(client, sessionId, handlers);
        setBoot({ kind: 'ready', controller, source, connect });
        void controller.init();
      },
      () => { if (!cancelled) setBoot({ kind: 'error', message: '연결이 불안정해요. 페이지를 새로고침해 주세요.' }); },
    );
    return () => { cancelled = true; source?.close(); };
  }, []);

  return <JoinScreen boot={boot} />;
}

/**
 * 휴대폰 화면 틀: 배경 · 세로 안내 · 단계별 화면. 서버 연결(boot)은 밖에서 받는다
 * (JoinApp = 실제 서버, 개발 미리보기 #/join-ui = 가상 서버).
 */
export function JoinScreen({ boot }: { boot: Boot }) {
  const orientation = useOrientation();
  const kb = useKeyboardOpen();
  return (
    <main className={`join join-${orientation} ${kb ? 'kb-open' : ''}`}>
      <SceneBackdrop />
      {/* 세로일 때 안내. 아래 화면은 그대로 두어(숨기기만) 입력한 이름·상태가 유지된다 */}
      {orientation === 'portrait' && <RotateGuide />}
      <div className="join-landscape" aria-hidden={orientation === 'portrait'}>
        {boot.kind === 'loading' && <Panel><GameTitle variant="panel" as="div" /><p className="join-muted">불러오는 중…</p></Panel>}
        {boot.kind === 'error' && <Panel><p className="join-message">{boot.message}</p></Panel>}
        {boot.kind === 'ready' && <JoinFlow controller={boot.controller} source={boot.source} connect={boot.connect} />}
      </div>
    </main>
  );
}

function RotateGuide() {
  return (
    <section className="rotate-guide" role="alert">
      <GameTitle variant="panel" as="div" />
      <p className="welcome">{WELCOME}</p>
      <div className="rotate-icon" aria-hidden="true"><span /></div>
      <p className="rotate-title">{ROTATE}</p>
      <p className="rotate-sub">{ROTATE_SUB}</p>
      <p className="rotate-hint">화면이 돌아가지 않으면 휴대폰의 ‘화면 방향 잠금(세로 고정)’을 꺼 주세요.</p>
    </section>
  );
}

function Panel({ children, wide, className = '' }: { children: React.ReactNode; wide?: boolean; className?: string }) {
  return <section className={`join-panel ${wide ? 'wide' : ''} ${className}`}>{children}</section>;
}

function JoinFlow({ controller, source, connect }: { controller: JoinController; source: PublicStateSource; connect: LobbyConnector }) {
  const state = useSyncExternalStore(controller.subscribe, controller.getState);
  const view = useSyncExternalStore(source.subscribe, source.getView) as PublicView;
  const received = useSyncExternalStore(source.subscribe, source.hasReceived);
  const [name, setName] = useState('');
  const playerRef = useRef<LobbyPlayer | null>(null);
  const [enteredAt, setEnteredAt] = useState<number | null>(null);

  const selfId = state.kind === 'lobby' || state.kind === 'entered' ? state.participant.id : null;
  const selfBoarded = selfId ? view.participants.find((p) => p.id === selfId)?.boarded : undefined;
  // 운영자가 입장을 취소하거나 대신 처리한 경우 화면을 맞춘다 (공개 상태를 받은 뒤에만)
  useEffect(() => {
    if (received && selfBoarded !== undefined) controller.syncEntered(selfBoarded);
  }, [received, selfBoarded, controller]);

  const justEntered = state.kind === 'entered' && state.justEntered;
  const enteredKey = state.kind === 'entered' ? state.enteredKey : undefined;
  // 입장마다(처음 포털·단계 사이 입구) 연출 시작 시각을 새로 잡는다
  useEffect(() => { if (justEntered) setEnteredAt(Date.now()); }, [justEntered, enteredKey]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur(); // 키보드 닫기
    if (name.trim()) void controller.submitName(name);
  };

  switch (state.kind) {
    case 'loading':
    case 'busy':
      return <Panel><p className="join-muted">확인 중…</p></Panel>;
    case 'enterName':
      // 승인 시안: 패널 위 제목 · 환영 문구, 아래 「이름」 입력칸 + 확인 (한 칸)
      return (
        <Panel className="join-entry">
          <div className="welcome-col">
            <GameTitle variant="panel" as="div" subtitle={false} />
            <p className="welcome">{WELCOME}</p>
          </div>
          <form className="name-form" onSubmit={submit}>
            <label htmlFor="join-name">이름</label>
            <div className="name-row">
              <input id="join-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off"
                autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={30} enterKeyHint="go" placeholder="실명을 입력해 주세요"
                aria-invalid={state.message ? true : undefined} aria-describedby={state.message ? 'join-name-message' : undefined} />
              <button className="join-primary" type="submit" disabled={!name.trim()}>확인</button>
            </div>
            {state.message && <p id="join-name-message" className="join-message" role="alert">{state.message}</p>}
          </form>
        </Panel>
      );
    case 'choose':
      return (
        <Panel wide className="join-choose">
          <p className="join-name">같은 이름이 있어요. 본인을 골라 주세요.</p>
          <div className="choose-row">
            {state.candidates.map((c) => (
              <button key={c.participantId} className="join-candidate" onClick={() => controller.choose(c.participantId)}>
                <CharacterPreview spec={c.avatar} scale={2} />
                <span>{c.name}</span>
              </button>
            ))}
          </div>
          <button className="join-secondary" onClick={controller.back}>다시 입력</button>
        </Panel>
      );
    case 'confirm':
      // 승인 시안: 왼쪽 캐릭터 액자, 오른쪽 질문 · 안내 · [다시 입력] [네, 맞아요]
      return (
        <Panel wide className="join-confirm">
          <div className="confirm-char"><CharacterPreview spec={state.candidate.avatar} scale={3} /></div>
          <div className="confirm-col">
            <p className="join-name">{state.candidate.name} 님이 맞나요?</p>
            <p className="join-muted">확인하면 로비에 들어가 캐릭터를 움직일 수 있어요.</p>
            {state.candidate.claimed && <p className="join-message">이미 다른 휴대폰으로 연결된 이름이에요. 본인이 맞다면 운영자에게 알려 주세요.</p>}
            <div className="confirm-actions">
              <button className="join-secondary" onClick={controller.back}>아니요, 다시 입력</button>
              <button className="join-primary" onClick={() => void controller.confirm()}>네, 맞아요</button>
            </div>
          </div>
        </Panel>
      );
    case 'lobby':
    case 'entered':
      return <ParticipantScreen state={state} view={view} received={received} connect={connect} playerRef={playerRef}
        enteredAt={enteredAt} controller={controller} />;
    case 'error':
      return (
        <Panel>
          <p className="join-message" role="alert">{state.message}</p>
          {state.retry && <button className="join-primary" onClick={() => void controller.retry()}>다시 시도</button>}
        </Panel>
      );
  }
}

/**
 * 참가자가 된 뒤(또는 본인 확인 뒤)의 화면: 공개 상태의 위치(participantLocation)로 고른다 (2026-11-06).
 * - 처음 로비: 가운데 포털로 걸어가 입장 (기존)          - 처음 입장 후: 대기 패널 (기존)
 * - 단계 사이 로비(2026-11-14 전 예전 세션만): 오른쪽 다음 스테이지 입구로 걸어가 입장  - 입구 입장 후: 다음 미션 대기 패널
 * - 스테이지 진행 중: 「앞 화면을 봐 주세요」            - 진행 중 처음 접속: 지금 스테이지에 참가하기
 * 공개 상태를 아직 못 받았으면 휴대폰 상태(참가 여부)로 처음 로비를 기준으로 보여 준다.
 */
function ParticipantScreen({ state, view, received, connect, playerRef, enteredAt, controller }: {
  state: Extract<JoinState, { kind: 'lobby' | 'entered' }>;
  view: PublicView;
  received: boolean;
  connect: LobbyConnector;
  playerRef: React.MutableRefObject<LobbyPlayer | null>;
  enteredAt: number | null;
  controller: JoinController;
}) {
  const participant = state.participant;
  const transit = received && view.stagePhase === 'transit' && view.transit ? view.transit : null;
  const scene = transit ? transitScene(transit.toStageId, transit.toTitle) : INITIAL_SCENE;
  let location: ParticipantLocation = received ? participantLocation(view, participant.id)
    : state.kind === 'entered' ? 'initialEntered' : 'initialLobby';
  // 방금 이 휴대폰에서 입구로 들어갔는데 공개 상태가 아직이면 대기 화면을 먼저 보여 준다
  if (location === 'transitLobby' && state.kind === 'entered' && state.enteredKey === scene.key) location = 'transitEntered';
  if (location === 'initialLobby' && state.kind === 'entered') location = 'initialEntered';
  if (location === 'stageJoin' && state.kind === 'entered') location = 'stage'; // 진행 중 참가 직후 (공개 상태 도착 전)
  const busy = !!state.entering;
  const onEnter = (x: number) => { void controller.enter(x, scene.key); };
  const message = state.message && (
    <button className="lobby-toast" onClick={controller.clearMessage}>{state.message}</button>
  );
  const sinceHere = state.kind === 'entered' && state.justEntered && state.enteredKey === scene.key ? enteredAt : null;

  switch (location) {
    case 'initialLobby':
    case 'transitLobby':
      return (
        <>
          <PhoneLobby participant={participant} view={received ? view : null} connect={connect} mode="play"
            playerRef={playerRef} busy={busy} onEnter={onEnter} scene={scene} />
          {transit ? <TransitHud view={view} name={participant.name} transit={transit} /> : <LobbyHud view={view} name={participant.name} />}
          {message}
        </>
      );
    case 'initialEntered':
    case 'transitEntered':
      return (
        <>
          <PhoneLobby participant={participant} view={received ? view : null} connect={connect} mode="watch"
            playerRef={playerRef} enteringSince={sinceHere} scene={scene} />
          {transit
            ? <WaitingPanel delayMs={sinceHere ? ENTER_FX_MS : 0} title={`${participant.name} 님, ${stageLabel(transit.toStageId)} 입장 완료!`}
                text="다음 미션을 기다리는 중이에요. 운영자가 미션을 시작하면 앞 화면에 브리핑이 나와요." />
            : <EnteredPanel name={participant.name} started={false} delayMs={sinceHere ? ENTER_FX_MS : 0} />}
        </>
      );
    case 'stageJoin':
      return (
        <Panel wide>
          <div className="confirm-col">
            <p className="join-name">{view.stage ? `${stageLabel(view.stage.id)} 진행 중이에요` : '모험이 진행 중이에요'}</p>
            <p className="join-muted">지금 참가하면 이 스테이지부터 함께해요.</p>
            <button className="join-primary" disabled={busy} onClick={() => void controller.enter(null, 'stage')}>{busy ? '참가 중…' : '지금 참가하기'}</button>
            {state.message && <p className="join-message">{state.message}</p>}
          </div>
        </Panel>
      );
    case 'ending':
      return <EndingPlaza view={view} participant={participant} connect={connect} playerRef={playerRef} />;
    case 'finished':
      return <WaitingPanel delayMs={0} title={`${participant.name} 님, 함께해 주셔서 고마워요!`} text="모험이 끝났어요. 앞 화면에서 결과를 확인해 주세요." />;
    case 'stage':
    default:
      return (
        <>
          <PhoneLobby participant={participant} view={received ? view : null} connect={connect} mode="watch" playerRef={playerRef} />
          <EnteredPanel name={participant.name} started delayMs={0} />
        </>
      );
  }
}

/**
 * Stage 3 엔딩 광장 (2026-11-09): 방탈출이 끝난 뒤에만 각자 캐릭터를 좌우로 움직인다 (기존 로비 이동 그대로).
 * 단체 사진 카운트다운이 끝나면 멈춤 → 운영자가 재개할 때까지 이동 버튼이 잠긴다.
 */
function EndingPlaza({ view, participant, connect, playerRef }: {
  view: PublicView; participant: Extract<JoinState, { kind: 'lobby' | 'entered' }>['participant'];
  connect: LobbyConnector; playerRef: React.MutableRefObject<LobbyPlayer | null>;
}) {
  const plaza = view.escape?.plaza ?? null;
  const banner = plaza?.invitation ?? null;
  const scene = useMemo(() => endingScene(banner), [banner?.title, banner?.message, banner?.call]); // eslint-disable-line react-hooks/exhaustive-deps
  const phase = usePhotoPhase(plaza?.photo);
  return (
    <>
      <PhoneLobby participant={participant} view={view} connect={connect} mode="play" playerRef={playerRef} scene={scene} frozen={phase.kind === 'frozen'} />
      <div className="lobby-hud">
        <span className="hud-chip hud-name">{participant.name}</span>
        <span className="hud-chip hud-count">엔딩 광장</span>
      </div>
      <div className="lobby-guide px-frame">
        {phase.kind === 'countdown' ? <>단체 사진 <b>{phase.secondsLeft}</b>초 전! 자리를 잡아 주세요</>
          : phase.kind === 'frozen' ? <><b>찰칵!</b> 단체 사진 중이에요. 잠시 그대로 있어 주세요</>
          : <>◀ ▶ 로 친구들 곁으로 걸어가 보세요</>}
      </div>
    </>
  );
}

function TransitHud({ view, name, transit }: { view: PublicView; name: string; transit: NonNullable<PublicView['transit']> }) {
  const entered = view.participants.filter((p) => p.enteredNext).length;
  const total = view.participants.filter((p) => p.boarded).length;
  return (
    <>
      <div className="lobby-hud">
        <span className="hud-chip hud-name">{name}</span>
        <span className="hud-chip hud-count">{stageLabel(transit.toStageId)} 입장 {entered} / {total}</span>
      </div>
      <div className="lobby-guide px-frame">오른쪽 <b>{transit.toTitle}</b> 입구로 걸어가 <b>입장하기</b>를 눌러 주세요</div>
    </>
  );
}

function WaitingPanel({ title, text, delayMs }: { title: string; text: string; delayMs: number }) {
  const [show, setShow] = useState(delayMs === 0);
  useEffect(() => {
    if (show) return;
    const t = setTimeout(() => setShow(true), delayMs);
    return () => clearTimeout(t);
  }, [show, delayMs]);
  if (!show) return null;
  return (
    <section className="entered-panel" role="status">
      <p className="join-name">{title}</p>
      <p>{text}</p>
    </section>
  );
}

function LobbyHud({ view, name }: { view: PublicView; name: string }) {
  const entered = view.participants.filter((p) => p.boarded).length;
  return (
    <>
      <div className="lobby-hud">
        <span className="hud-chip hud-name">{name}</span>
        <span className="hud-chip hud-count">입장 {entered} / {view.participants.length}</span>
      </div>
      {/* 승인 모바일 UI (2026-11-14): 아래 안내 줄 대신 탑승 문 위 「소망호 탑승」 표시(로비 캔버스)와 탑승 버튼 색으로 안내한다 */}
    </>
  );
}

function EnteredPanel({ name, started, delayMs }: { name: string; started: boolean; delayMs: number }) {
  const [show, setShow] = useState(delayMs === 0);
  useEffect(() => {
    if (show) return;
    const t = setTimeout(() => setShow(true), delayMs);
    return () => clearTimeout(t);
  }, [show, delayMs]);
  if (!show) return null;
  return (
    <section className="entered-panel" role="status">
      <p className="join-name">{name} 님, 입장 완료!</p>
      <p>{started ? '모험이 진행 중이에요! 앞 화면을 봐 주세요.' : '모험의 세계에 들어왔어요. 운영자가 소망호를 출발시킬 때까지 기다려 주세요.'}</p>
    </section>
  );
}

/** 등록 화면 뒤 배경: 처음 로비 그림만으로(전체 로비 그림을 기다리지 않음, 2026-11-13) 캐릭터 없이 한 번 그림 */
function SceneBackdrop() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadFonts(), loadInitialLobbyArt()]).then(([, initial]) => {
      if (cancelled || !ref.current) return;
      const canvas = document.createElement('canvas');
      canvas.className = 'join-backdrop-canvas';
      createLobbyRenderer(canvas, initialOnlyLobbyArt(initial)).draw({ now: 0, actors: [] }, { left: 0, top: 0, viewW: 960, viewH: 540 });
      ref.current.replaceChildren(canvas);
    }, () => { /* 배경 없이도 등록은 가능 */ });
    return () => { cancelled = true; };
  }, []);
  return <div ref={ref} className="join-backdrop" aria-hidden="true" />;
}

/** 화면 방향 (입력 중에는 직전 판단 유지) */
function useOrientation(): Orientation {
  const prev = useRef<Orientation | null>(null);
  const compute = () => {
    const el = document.activeElement;
    const next = resolveOrientation({
      width: window.innerWidth, height: window.innerHeight,
      inputFocused: !!el && el.tagName === 'INPUT', previous: prev.current,
    });
    prev.current = next;
    return next;
  };
  const [o, setO] = useState<Orientation>(compute);
  useEffect(() => {
    const update = () => setO(compute());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    document.addEventListener('focusout', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      document.removeEventListener('focusout', update);
    };
  }, []);
  return o;
}

/** 키보드가 화면을 크게 가리는지 (visualViewport 지원 브라우저) */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setOpen(keyboardOpen(window.innerHeight, vv.height));
    vv.addEventListener('resize', update);
    return () => vv.removeEventListener('resize', update);
  }, []);
  return open;
}
