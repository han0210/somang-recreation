/**
 * 참가자 페이지 (/join/, 휴대폰, 가로 화면 기준).
 * QR → 환영·가로 전환 안내 → 이름 입력 → 캐릭터 확인 → 공유 로비 → 포털 "입장하기" → 출발 대기.
 * 판단은 모두 서버(participant-join)가 하고, 이 화면은 joinController의 상태를 그린다.
 * 운영자 조작·정답 데이터는 없다 (공개 상태 PublicView만 구독).
 */
import { type FormEvent, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { PublicView } from '../game/publicView';
import { ENTER_FX_MS } from '../lobby/lobbyRenderer';
import { drawStationCanvas } from '../lobby/art/stationScene';
import { FONT } from '../shared/fonts';
import type { LobbyPlayer } from '../lobby/lobbySync';
import { connectPhoneLobby } from '../lobby/supabaseLobby';
import { loadFonts } from '../shared/fonts';
import { createPublicSource, type PublicStateSource } from '../sync/publicChannel';
import { createRealtimePublicTransport } from '../sync/realtimePublicTransport';
import { getSupabase } from '../sync/supabaseClient';
import { createSupabasePublicApi } from '../sync/supabasePublicApi';
import { artUrl, darkPanel, parchmentPanel, woodPanel } from '../lobby/art/uiArt';
import { GameTitle } from '../shared/GameTitle';
import { CharacterPreview } from './CharacterPreview';
import { createJoinController, type JoinController } from './joinController';
import { keyboardOpen, type Orientation, resolveOrientation } from './orientation';
import { type LobbyConnector, PhoneLobby } from './PhoneLobby';
import { browserTokenStore, createSupabaseJoinInvoke } from './supabaseJoin';

/** 픽셀 테두리 그림(9-slice)을 CSS 변수로 등록: 패널·버튼이 같은 나무 간판 디자인을 쓴다 */
function installPixelFrames() {
  const root = document.documentElement.style;
  root.setProperty('--px-wood', `url(${artUrl('wood', woodPanel)})`);
  root.setProperty('--px-dark', `url(${artUrl('dark', darkPanel)})`);
  root.setProperty('--px-parch', `url(${artUrl('parch', parchmentPanel)})`);
}

export const WELCOME = '소망부 레크리에이션에 오신 걸 환영합니다!';
export const ROTATE = '휴대폰을 가로로 전환해주세요.';
export const ROTATE_SUB = '가로 화면에서 이름을 입력하고 캐릭터를 움직일 수 있어요.';

type Boot =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; controller: JoinController; source: PublicStateSource; connect: LobbyConnector };

export function JoinApp() {
  const [boot, setBoot] = useState<Boot>({ kind: 'loading' });
  const orientation = useOrientation();
  const kb = useKeyboardOpen();

  useEffect(() => {
    void loadFonts();
    installPixelFrames();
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

function Panel({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  return <section className={`join-panel ${wide ? 'wide' : ''}`}>{children}</section>;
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
  useEffect(() => { if (justEntered) setEnteredAt(Date.now()); }, [justEntered]);

  const onEnter = useCallback((x: number) => { void controller.enter(x); }, [controller]);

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
      return (
        <Panel wide>
          <div className="welcome-col">
            <GameTitle variant="panel" as="div" />
            <p className="welcome">{WELCOME}</p>
            <p className="welcome-sub">{ROTATE_SUB}</p>
          </div>
          <form className="name-form" onSubmit={submit}>
            <label htmlFor="join-name">이름</label>
            <div className="name-row">
              <input id="join-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off"
                autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={30} enterKeyHint="go" placeholder="실명을 입력해 주세요" />
              <button className="join-primary" type="submit" disabled={!name.trim()}>확인</button>
            </div>
            {state.message && <p className="join-message" role="alert">{state.message}</p>}
          </form>
        </Panel>
      );
    case 'choose':
      return (
        <Panel wide>
          <p>같은 이름이 있어요. 본인을 골라 주세요.</p>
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
      return (
        <Panel wide>
          <div className="confirm-char"><CharacterPreview spec={state.candidate.avatar} scale={4} /></div>
          <div className="confirm-col">
            <p className="join-name">{state.candidate.name} 님이 맞나요?</p>
            <p className="join-muted">확인하면 로비에 들어가 캐릭터를 움직일 수 있어요.</p>
            {state.candidate.claimed && <p className="join-message">이미 다른 휴대폰으로 연결된 이름이에요. 본인이 맞다면 운영자에게 알려 주세요.</p>}
            <button className="join-primary" onClick={() => void controller.confirm()}>네, 맞아요</button>
            <button className="join-secondary" onClick={controller.back}>아니요, 다시 입력</button>
          </div>
        </Panel>
      );
    case 'lobby':
      return (
        <>
          <PhoneLobby participant={state.participant} view={received ? view : null} connect={connect} mode="play"
            playerRef={playerRef} busy={state.entering} onEnter={onEnter} />
          <LobbyHud view={view} name={state.participant.name} />
          {state.message && (
            <button className="lobby-toast" onClick={controller.clearMessage}>{state.message}</button>
          )}
        </>
      );
    case 'entered': {
      const started = view.phase !== 'lobby';
      return (
        <>
          <PhoneLobby participant={state.participant} view={received ? view : null} connect={connect} mode="watch"
            playerRef={playerRef} enteringSince={enteredAt} />
          <EnteredPanel name={state.participant.name} started={started} delayMs={state.justEntered ? ENTER_FX_MS : 0} />
        </>
      );
    }
    case 'error':
      return (
        <Panel>
          <p className="join-message" role="alert">{state.message}</p>
          {state.retry && <button className="join-primary" onClick={() => void controller.retry()}>다시 시도</button>}
        </Panel>
      );
  }
}

function LobbyHud({ view, name }: { view: PublicView; name: string }) {
  const entered = view.participants.filter((p) => p.boarded).length;
  return (
    <>
      <div className="lobby-hud">
        <span className="hud-chip px-frame">{name}</span>
        <span className="hud-chip px-frame">입장 {entered}/{view.participants.length}</span>
      </div>
      <div className="lobby-guide px-frame">포털로 걸어가 <b>입장하기</b>를 눌러 주세요</div>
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
      <p>{started ? '구원열차가 출발했어요! 앞 화면을 봐 주세요.' : '모험의 세계에 들어왔어요. 운영자가 구원열차를 출발시킬 때까지 기다려 주세요.'}</p>
    </section>
  );
}

/** 등록 화면 뒤 배경: 로비와 같은 기차역 그림 (정적, 폰트 로드 후 한 번 그림) */
function SceneBackdrop() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    void loadFonts().then(() => {
      if (cancelled || !ref.current) return;
      const canvas = drawStationCanvas(FONT.base);
      canvas.className = 'join-backdrop-canvas';
      ref.current.replaceChildren(canvas);
    });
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
